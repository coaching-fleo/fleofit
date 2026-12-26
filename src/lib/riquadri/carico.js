// «Carico» nel report di un atleta: calcolo puro, nessuna lettura.
// Punti, rapporto e scarto vengono da `reportSettimanale.js`: qui si decide solo
// quali sedute contano. La settimana in corso si mostra e non si giudica mai.
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { CORSIA, categoriaDi } from '../categorie'
import { parseNotePausa } from '../pausa'
import { rpeDichiarato } from '../rpe'
import { rpeAtteso } from '../statistiche'
import {
  GIORNI_CRONICO, SETTIMANE_CRONICO, MINIMO_SESSIONI_SCARTO,
  caricoDi, parteTrascorsa, rapportoCarico, scartoRpeDi, storicoCronico,
} from '../reportSettimanale'

/** Da qui in su una seduta è dura; fino a RPE_FACILE è facile. */
export const RPE_DURO = 8
export const RPE_FACILE = 4

const iso = (d) => format(d, 'yyyy-MM-dd')
const sezioniDi = (r) => r?.workouts?.sections
const eGara = (r) => categoriaDi(sezioniDi(r)) === 'Event' || !!sezioniDi(r)?.isEvent
const decimo = (n) => Math.round(n * 10) / 10
const media = (valori) => decimo(valori.reduce((s, v) => s + v, 0) / valori.length)

/** Gli allenamenti: senza gare e senza righe prive di data. */
const allenamenti = (righe = []) => righe.filter(r => r?.completed_date && !eGara(r))

/** Le sedute chiuse di una settimana, fino a oggi se è in corso. */
const chiuseIn = (righe, s) =>
  parteTrascorsa(righe.filter(r => r.completed_date >= s.da && r.completed_date <= s.a), s)
    .filter(r => r.status === 'completed')

const inPausaNella = (atleta, s) => {
  const { inPausa, dal } = parseNotePausa(atleta?.notes)
  return inPausa && (!dal || s.a >= dal)
}

/** Il primo giorno letto da `AnalisiPeriodo`: prima, le righe mancano e basta. */
const primoGiornoLetto = (precedenti, intera) =>
  [precedenti?.[0]?.da, intera && iso(addDays(intera.inizio, -GIORNI_CRONICO))].filter(Boolean).sort()[0] || null

/** Perché il rapporto non si può calcolare, o `null` se si può tentare. */
function impedimento({ s, pausa, carico, letto }) {
  if (s.corrente || s.futura) return 'inCorso'
  if (pausa) return 'pausa'
  if (carico.sessioni > 0 && carico.misurate === 0) return 'senzaRpe'
  const inizioStorico = iso(addDays(s.inizio, -(SETTIMANE_CRONICO - 1) * 7))
  return letto && inizioStorico < letto ? 'storia' : null
}

/**
 * Una voce per settimana. ⚠️ Con le date libere la prima e l'ultima arrivano
 * tagliate: qui si contano INTERE, o due giorni sembrerebbero uno scarico.
 */
export function caricoSettimane({ atleta, righe = [], settimane = [], precedenti = [], intera = null }) {
  const valide = allenamenti(righe)
  const letto = primoGiornoLetto(precedenti, intera)
  return settimane.map(tagliata => {
    const s = tagliata.intera || tagliata
    const carico = caricoDi(chiuseIn(valide, s))
    const pausa = inPausaNella(atleta, s)
    const blocco = impedimento({ s, pausa, carico, letto })
    const rapporto = blocco ? null : rapportoCarico(carico.punti, storicoCronico(valide, s.inizio))
    return {
      da: s.da, a: s.a, inCorso: !!s.corrente, pausa,
      punti: carico.sessioni > 0 && carico.misurate === 0 ? null : carico.punti,
      sedute: carico.sessioni, senzaRpe: carico.senzaRpe,
      rapporto, perche: rapporto == null ? blocco || 'storia' : null,
    }
  })
}

/** 'sopra' | 'sotto' | 'norma', con le soglie del coach; `null` senza rapporto. */
export function statoCarico(rapporto, regole) {
  if (rapporto == null) return null
  if (rapporto > regole.acwrAlto) return 'sopra'
  return rapporto < regole.acwrBasso ? 'sotto' : 'norma'
}

function ultimaFinita(voci, regole) {
  const ultima = voci.filter(v => v.perche !== 'inCorso').at(-1)
  if (!ultima) return null
  const { rapporto } = ultima
  return {
    ...ultima,
    percento: rapporto == null ? null : Math.round((rapporto - 1) * 100),
    stato: statoCarico(rapporto, regole),
  }
}

/** RPE previsto e dichiarato, sulle sole sedute che hanno tutti e due. */
export function sforzoPrevisto(sedute = []) {
  const coppie = sedute.filter(r => rpeAtteso(sezioniDi(r)) != null && rpeDichiarato(r.notes) != null)
  const { valore, sessioni } = scartoRpeDi(coppie)
  const basta = sessioni >= MINIMO_SESSIONI_SCARTO
  const categorie = Object.keys(CORSIA).map(categoria => {
    const s = scartoRpeDi(coppie.filter(r => categoriaDi(sezioniDi(r)) === categoria))
    return { categoria, etichetta: categoria === 'Running' ? 'Corsa' : CORSIA[categoria].etichetta, valore: s.valore, sedute: s.sessioni }
  }).filter(c => c.valore != null)
  return {
    valore, sedute: sessioni,
    previsto: basta ? media(coppie.map(r => rpeAtteso(sezioniDi(r)))) : null,
    dichiarato: basta ? media(coppie.map(r => rpeDichiarato(r.notes))) : null,
    categorie,
  }
}

/** I tratti di giorni di calendario consecutivi, da due giorni in su. */
function trattiDiFila(giorni) {
  return [...new Set(giorni)].sort().reduce((tratti, g) => {
    const ultimo = tratti.at(-1)
    if (ultimo && differenceInCalendarDays(parseISO(g), parseISO(ultimo.al)) === 1) {
      return [...tratti.slice(0, -1), { ...ultimo, al: g, giorni: ultimo.giorni + 1 }]
    }
    return [...tratti, { dal: g, al: g, giorni: 1 }]
  }, []).filter(t => t.giorni > 1)
}

/** Le sedute dure, i giorni duri di fila e quante sono facili, medie, dure. */
export function giorniDuri(sedute = []) {
  const conRpe = sedute.map(r => ({ data: r.completed_date, rpe: rpeDichiarato(r.notes) })).filter(r => r.rpe != null)
  const base = { sedute: sedute.length, conRpe: conRpe.length }
  if (conRpe.length === 0) return { ...base, duri: null, difila: [], distribuzione: null }
  const dure = conRpe.filter(r => r.rpe >= RPE_DURO)
  const facile = conRpe.filter(r => r.rpe <= RPE_FACILE).length
  return {
    ...base, duri: dure.length,
    difila: trattiDiFila(dure.map(r => r.data)),
    distribuzione: { facile, media: conRpe.length - facile - dure.length, dura: dure.length },
  }
}

/** Tutto il carico in una volta. `sforzo` e `duri` contano solo le settimane finite. */
export function riepilogoCarico({ atleta, righe = [], settimane = [], precedenti = [], intera = null, regole }) {
  const voci = caricoSettimane({ atleta, righe, settimane, precedenti, intera })
  const valide = allenamenti(righe)
  const finite = settimane.filter(s => !s.corrente && !s.futura).flatMap(s => chiuseIn(valide, s))
  return {
    settimane: voci,
    ultima: ultimaFinita(voci, regole),
    tagliate: settimane.some(s => s.intera && (s.intera.da !== s.da || s.intera.a !== s.a)),
    sforzo: sforzoPrevisto(finite),
    duri: giorniDuri(finite),
  }
}
