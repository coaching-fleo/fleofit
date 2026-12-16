import { addDays, addWeeks, format, parseISO, startOfWeek, isValid } from 'date-fns'
import { leggiJson, scriviJson } from './offlineQueue'
import { conIdNuovi } from './scheletri'
import { etichettaGiorno } from './dateAssegnazione'

// Scheletri: il mese della riproposta. Uno scheletro (7 giorni) diventa una lista di voci con
// la data vera, per 1-12 settimane; il coach la corregge e poi «Assegna». Qui solo logica pura.

export const SETTIMANE_MAX = 12
export const SETTIMANE_PROPOSTE = 4

const FMT = 'yyyy-MM-dd'
const lunediDi = (d) => startOfWeek(d, { weekStartsOn: 1 })

/** Le voci del mese: una per seduta per settimana, con la data locale e id nuovi. */
export function meseDaScheletro(scheletro, lunedi, settimane) {
  const inizio = parseISO(lunedi)
  const voci = []
  for (let s = 0; s < settimane; s++) {
    ;(scheletro?.giorni || []).forEach((g, giorno) => {
      ;(g?.sedute || []).forEach((seduta, n) => {
        voci.push({
          data: format(addDays(inizio, s * 7 + giorno), FMT),
          settimana: s,
          giorno,
          seduta: n,
          nome: seduta.nome,
          sections: conIdNuovi(seduta.sections),
          coachNotes: seduta.coachNotes ?? '',
        })
      })
    })
  }
  return voci
}

export const chiaveVoce = (v) => `${v.data}|${v.seduta}`

/** Il lunedì della settimana in corso: prima di lì non si assegna. */
export const primoLunediPossibile = (oggi) => format(lunediDi(oggi), FMT)

export function lunediValido(lunedi, oggi) {
  const d = parseISO(lunedi || '')
  if (!isValid(d) || d.getDay() !== 1) return false
  const primo = lunediDi(oggi)
  return d >= primo && d < addWeeks(primo, SETTIMANE_MAX)
}

export function nuovaBozza({ scheletro, perChi, lunedi, settimane, oggi }) {
  return {
    scheletroId: scheletro.id,
    nomeScheletro: scheletro.nome,
    perChi,
    lunedi,
    settimane,
    creata: (oggi || new Date()).toISOString(),
    voci: meseDaScheletro(scheletro, lunedi, settimane),
    fatte: [],
  }
}

/** La prima settimana è già finita: la bozza è vecchia. */
export const bozzaScaduta = (bozza, oggi) =>
  format(addDays(parseISO(bozza.lunedi), 6), FMT) < format(oggi, FMT)

const chiave = (scheletroId) => `pushfit_bozza_scheletro_${scheletroId}`

export const DEPOSITO_RIPROPOSTA = {
  leggi: (scheletroId) => leggiJson(chiave(scheletroId), null),
  salva: (scheletroId, bozza) => scriviJson(chiave(scheletroId), bozza),
  cancella: (scheletroId) => {
    try { globalThis.localStorage?.removeItem(chiave(scheletroId)) } catch { /* niente da fare */ }
  },
}

const maiuscola = (t) => t.charAt(0).toUpperCase() + t.slice(1)

/** Un avviso per ogni (giorno, persona) in cui c'è già un workout. */
export function avvisiOccupati(voci, assegnazioni, nomi) {
  const date = [...new Set((voci || []).map(v => v.data))].sort()
  const avvisi = []
  for (const data of date) {
    const gia = new Set(
      (assegnazioni || []).filter(a => a.completed_date === data).map(a => a.athlete_id),
    )
    for (const id of gia) {
      const nome = nomi?.get(id)
      if (!nome) continue
      avvisi.push(`${maiuscola(etichettaGiorno(data))}: ${nome} ha già un workout, si aggiunge.`)
    }
  }
  return avvisi
}

export function contoAssegna(voci, persone) {
  const w = `${voci.length} workout`
  if (persone.length === 1) return `${w} a ${persone[0].nome}`
  return `${w} a ${persone.length} persone`
}

export const segno = ({ invio, data, seduta, gruppo }) => ({ invio, giorno: data, seduta, gruppo })
