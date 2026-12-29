// Il quadro del report di un atleta: le STESSE tessere per una settimana e per
// ventisei. Cambia solo il passo del grafico (giorni o settimane).
import { addDays, format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { caricoDi, decimale } from '../reportSettimanale'
import { nomeFonti, valoriPer, metrica } from '../recuperoGarmin'
import { rpeDichiarato } from '../rpe'
import { categoriaDi } from '../categorie'
import { riepilogoCarico, sforzoPrevisto, giorniDuri } from './carico'
import { metricheOrologio, risposteComeStai } from './recupero'
import { eserciziConChili, stazioniDi } from './forza'
import { abitudiniDi, sedutePeriodo } from './abitudini'
import { seduteDi, tempoEChilometri } from './tempo'

const SETTE = ['L', 'M', 'M', 'G', 'V', 'S', 'D']
const MINIMO_GIUDIZIO = 3
const iso = (d) => format(d, 'yyyy-MM-dd')
export const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)
const uno = (n) => (n == null ? null : decimale(Math.round(n * 10) / 10))
const intero = (n) => String(Math.round(n))

/** Le colonne del grafico: sette giorni per una settimana sola, se no una per settimana. */
export function passiDi(settimane, oggi) {
  const g = iso(oggi)
  if (settimane.length > 1) {
    return settimane.map(s => ({ da: s.da, a: s.a, breve: format(parseISO(s.da), 'd MMM', { locale: it }), nome: `Settimana del ${format(parseISO(s.da), 'd MMMM', { locale: it })}`, futuro: false }))
  }
  const lunedi = parseISO(settimane[0].da)
  return SETTE.map((breve, i) => {
    const d = addDays(lunedi, i)
    return { da: iso(d), a: iso(d), breve, nome: format(d, 'EEEE d MMMM', { locale: it }), futuro: iso(d) > g }
  })
}

export const nel = (giorno, p) => giorno >= p.da && giorno <= p.a
export const punti = (passi, valore) => passi.map(p => ({ breve: p.breve, nome: p.nome, valore: p.futuro ? null : valore(p) }))

function allenamenti({ atleta, righe, settimane, passi, regole }) {
  const { contate } = sedutePeriodo({ atleta, righe, settimane })
  const fatte = contate.filter(r => r.status === 'completed').length
  const quota = contate.length ? Math.round(fatte / contate.length * 100) : null
  const di = (p, stato) => contate.filter(r => nel(r.completed_date, p) && (r.status === 'completed') === stato).length
  const saltate = contate.length - fatte
  return {
    chiave: 'allenamenti', titolo: 'Allenamenti', valore: contate.length ? String(fatte) : null, unita: `su ${contate.length}`,
    frase: contate.length ? (saltate ? `${saltate} ${saltate === 1 ? 'saltato' : 'saltati'}` : 'Nessuno saltato') : 'Nessun allenamento in programma',
    guarda: contate.length >= MINIMO_GIUDIZIO && quota < regole.aderenzaBassa,
    grafico: 'barre', punti: punti(passi, p => di(p, true)).map((x, i) => ({ ...x, resto: di(passi[i], false) })),
    spiega: 'La parte piena sono gli allenamenti fatti, quella vuota i saltati.',
  }
}

const PAROLA_CARICO = { norma: 'Giusto', sopra: 'Alto', sotto: 'Basso' }
function carico({ chiuse, passi, ultima, contesto }) {
  const scorsa = contesto.at(-1).corrente ? ', settimana scorsa' : ''
  const p = punti(passi, x => { const c = caricoDi(chiuse.filter(r => nel(r.completed_date, x))); return c.sessioni && !c.misurate ? null : c.punti })
  return {
    chiave: 'carico', titolo: 'Carico', valore: PAROLA_CARICO[ultima?.stato] ?? null,
    frase: ultima?.rapporto == null ? 'Servono almeno due settimane con l’RPE' : `${decimale(ultima.rapporto)}× la sua media${scorsa}`,
    guarda: ultima?.stato === 'sopra', grafico: 'barre', punti: p,
    spiega: 'Minuti per RPE. Il giudizio riguarda l’ultima settimana finita, contro la media di quattro settimane.',
  }
}

function sforzo({ chiuse, passi, regole }) {
  const s = sforzoPrevisto(chiuse)
  return {
    chiave: 'sforzo', titolo: 'Sforzo', valore: s.dichiarato == null ? null : decimale(s.dichiarato), unita: 'su 10',
    frase: s.previsto == null ? 'Servono due sedute con l’RPE' : `Previsto ${decimale(s.previsto)}`,
    guarda: s.valore != null && Math.abs(s.valore) >= regole.scartoRpe, grafico: 'linea', min: 0, max: 10,
    punti: punti(passi, p => media(chiuse.filter(r => nel(r.completed_date, p)).map(r => rpeDichiarato(r.notes)).filter(v => v != null))),
    scrivi: uno, spiega: 'Quanto ha dichiarato di faticare (RPE), in media.',
  }
}

function duri({ chiuse, passi }) {
  const d = giorniDuri(chiuse)
  return {
    chiave: 'duri', titolo: 'Sedute dure', valore: d.duri == null ? null : String(d.duri), unita: `su ${d.conRpe}`,
    frase: d.duri == null ? 'Manca l’RPE' : d.difila.length ? `Fino a ${Math.max(...d.difila.map(t => t.giorni))} giorni di fila` : 'Mai due giorni di fila',
    grafico: 'barre', punti: punti(passi, p => giorniDuri(chiuse.filter(r => nel(r.completed_date, p))).duri ?? 0),
    spiega: 'Le sedute con RPE da 8 in su.',
  }
}

const OROLOGIO = [
  { chiave: 'sonno', tipo: 'sonno', titolo: 'Sonno', unita: 'ore', scrivi: uno, fuori: (v, s) => v < s },
  { chiave: 'battito', tipo: 'fc', titolo: 'Battito a riposo', unita: 'bpm', scrivi: intero, fuori: (v, s) => v > s },
  { chiave: 'variabilita', tipo: 'hrv', titolo: 'Variabilità', unita: 'ms', scrivi: intero, fuori: (v, s) => v < s },
]
/** Sotto tre giorni una settimana non fa media: allora il numero è della scorsa, e si dice. */
function fraseOrologio({ o, m, v, nelPeriodo, guasto }) {
  if (v == null) return guasto ? 'L’orologio non si legge' : nelPeriodo != null ? 'Servono almeno tre giorni' : 'Serve l’orologio'
  const paragone = m.abituale == null ? `in media ${o.scrivi(nelPeriodo)}` : `di solito ${o.scrivi(m.abituale)}`
  const dellaScorsa = m.punti.at(-1).valore == null && m.punti.at(-2)?.valore != null
  return dellaScorsa ? `Settimana scorsa, ${paragone}` : paragone[0].toUpperCase() + paragone.slice(1)
}
function orologio({ giornate, settimane, passi, guasto }) {
  const metriche = metricheOrologio(giornate, settimane)
  const nelleDate = giornate.filter(g => g.giorno >= settimane[0].da && g.giorno <= settimane.at(-1).a)
  const fonte = nelleDate.length ? nomeFonti(nelleDate) : ''
  return OROLOGIO.map(o => {
    const m = metriche.find(x => x.chiave === o.tipo)
    const mappa = valoriPer(giornate, metrica(o.tipo))
    // Su un periodo lungo i 28 giorni prima possono mancare: si dice la media del periodo.
    const nelPeriodo = media([...mappa].filter(([g]) => g >= settimane[0].da && g <= settimane.at(-1).a).map(([, x]) => x))
    const v = [...(m?.punti ?? [])].reverse().find(p => p.valore != null)?.valore ?? null
    return {
      chiave: o.chiave, titolo: o.titolo, valore: v == null ? null : o.scrivi(v), unita: o.unita,
      frase: fraseOrologio({ o, m, v, nelPeriodo, guasto }),
      guarda: v != null && m.soglia != null && o.fuori(v, m.soglia), soglia: m?.soglia ?? null, grafico: 'linea',
      punti: punti(passi, p => media([...mappa].filter(([g]) => nel(g, p)).map(([, x]) => x))), scrivi: o.scrivi, fonte,
      spiega: 'Il numero grande è la media dell’ultima settimana con almeno tre giorni di orologio. La riga tratteggiata è il limite della sua zona normale; «di solito» sono i 28 giorni prima del periodo, «in media» è il periodo intero.',
    }
  })
}

const NOMI = { sonno: 'Sonno', energia: 'Energia', dolori: 'Dolori', stress: 'Stress' }
export function comeSta({ comeStai, settimane, passi }) {
  const righe = risposteComeStai(comeStai, settimane).map(d => {
    const ultima = [...d.celle].reverse().find(c => c.livello != null)
    return {
      nome: NOMI[d.chiave], parola: ultima?.parola ?? null, livello: ultima?.livello ?? null, guarda: ultima?.livello <= 2 && ultima?.livello != null,
      punti: punti(passi, p => media(comeStai.filter(r => nel(r.giorno, p) && typeof r[d.chiave] === 'number').map(r => r[d.chiave]))),
    }
  })
  const male = righe.filter(r => r.guarda)
  const risposto = righe.some(r => r.parola)
  return {
    chiave: 'comesta', titolo: 'Come sta', larga: true, valore: !risposto ? null : male.length ? 'Non al meglio' : 'Bene',
    frase: !risposto ? 'Non ha risposto a «Come stai oggi»' : male.length ? male.map(r => `${r.nome}: ${r.parola.toLowerCase()}`).join(', ') : 'Nessuna risposta preoccupante',
    guarda: male.length > 0, grafico: 'risposte', righe, spiega: 'Le sue risposte prima di allenarsi. Più la barra è alta, meglio sta.',
  }
}

function stazioni({ righe, contesto, oggi, regole }) {
  const s = stazioniDi(righe, { settimane: contesto, oggi, soglia: regole.giorniTrascurato })
  const mancano = s.daRiprendere.map(x => x.nome)
  return {
    chiave: 'stazioni', titolo: 'Stazioni Hyrox', larga: true, valore: s.seduteHyrox ? String(8 - mancano.length) : null, unita: 'su 8 allenate',
    frase: !s.seduteHyrox ? 'Nessuna seduta Hyrox' : mancano.length ? `Da riprendere: ${mancano.slice(0, 3).join(', ')}${mancano.length > 3 ? ` e altre ${mancano.length - 3}` : ''}` : 'Tutte allenate di recente',
    guarda: s.seduteHyrox >= MINIMO_GIUDIZIO && mancano.length > 0, grafico: 'stazioni',
    stazioni: s.stazioni.map(x => ({ nome: x.nome, ok: x.stato === 'ok', giorni: x.giorniDa })),
    spiega: `Conta i giorni dall’ultima volta: da ${s.soglia} in su è da riprendere.`,
  }
}

function altre({ righe, contesto, oggi, passi, abitudini, chiuse, estratti }) {
  const corse = chiuse.filter(r => categoriaDi(r.workouts?.sections) === 'Running')
  const corsa = abitudini.categorie.find(c => c.categoria === 'Running')
  const esercizi = eserciziConChili(righe, { settimane: contesto, oggi })
  const chili = esercizi[0]
  const g = abitudini.gradimento
  const pesi = chili?.punti ?? []
  return [
    { chiave: 'corsa', titolo: 'Corse', valore: corsa ? String(corsa.fatte) : null, unita: corsa ? `su ${corsa.totale}` : '', frase: corsa ? (corsa.saltate ? `${corsa.saltate} ${corsa.saltate === 1 ? 'saltata' : 'saltate'}` : 'Nessuna saltata') : 'Nessuna corsa in programma', grafico: 'barre', punti: punti(passi, p => corse.filter(r => nel(r.completed_date, p)).length), spiega: 'Le corse fatte.' },
    { chiave: 'chili', titolo: 'Chili', valore: pesi.length ? decimale(pesi.at(-1).kg) : null, unita: 'kg', frase: chili ? chili.nome : 'Servono due sedute con i chili', grafico: 'linea', punti: pesi.map(p => ({ breve: format(parseISO(p.data), 'd MMM', { locale: it }), nome: format(parseISO(p.data), 'd MMMM', { locale: it }), valore: p.kg })), scrivi: (v) => `${decimale(v)} kg`, spiega: 'I chili che hai scritto tu, sull’esercizio che torna più spesso.', altri: esercizi.slice(1).map(e => ({ nome: e.nome, valore: `${decimale(e.punti.at(-1).kg)} kg` })), storico: { righe: righe.filter(r => r.completed_date >= contesto[0].da), estratti } },
    { chiave: 'piace', titolo: 'Gradimento', valore: g ? String(g.si) : null, unita: g ? `su ${g.risposte}` : '', frase: g ? 'Allenamenti piaciuti' : 'Nessuna risposta', guarda: !!g && g.risposte >= MINIMO_GIUDIZIO && g.si / g.risposte < 0.5, grafico: 'quota', quota: g ? g.si / g.risposte : null, spiega: 'Le risposte a «Ti è piaciuto?» dopo gli allenamenti.' },
  ]
}

/**
 * Tutte le tessere. `settimane` è il periodo scelto (una o più), `contesto` le
 * settimane che servono a carico, stazioni e chili: con una settimana sola
 * non basterebbero, e sono le otto che finiscono lì.
 */
export function quadroDi({ atleta, righe = [], settimane, contesto, precedenti, intera = null, comeStai = [], giornate = [], estratti = [], attivita = [], guasto = false, regole, oggi }) {
  const passi = passiDi(settimane, oggi)
  const oggiIso = iso(oggi)
  const { tutte, contate } = sedutePeriodo({ atleta, righe, settimane })
  const chiuse = tutte.filter(r => r.status === 'completed')
  const sedute = seduteDi({ righe, settimane, contate, oggiIso })
  const { ultima } = riepilogoCarico({ atleta, righe, settimane: contesto, precedenti, intera, regole })
  const abitudini = abitudiniDi({ atleta, righe, settimane })
  const d = { atleta, righe, settimane, contesto, passi, chiuse, ultima, regole, oggi, giornate, comeStai, abitudini, estratti, guasto }
  const [corsa, chili, piace] = altre(d)
  const [sonno, battito, variabilita] = orologio(d)
  const [tempo, km] = tempoEChilometri({ sedute, attivita, settimane, passi, oggiIso, guasto, punti })
  const diario = { chiave: 'sedute', titolo: 'Seduta per seduta', larga: true, grafico: 'sedute', valore: sedute.length ? String(sedute.length) : null, frase: 'Nessuna seduta', sedute }
  // L'ordine non cambia mai, qualunque sia il periodo: ogni dato si ritrova dov'era.
  return [allenamenti(d), tempo, carico(d), sforzo(d), sonno, battito, variabilita, duri(d), corsa, km, chili, piace, comeSta(d), stazioni(d), diario]
}
