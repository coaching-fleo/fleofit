// Quanto dura una scheda Gym, e il poco che serve a calcolarlo (22/12/2026).
//
// 🔴 Entra nel codice d'AVVIO: la Home stima la durata di ogni allenamento
// (`statistiche.js`). Qui solo la stima; tutto il resto della scheda sta in
// `gym.js`, che riesporta queste funzioni: le pagine importano da lì.

import { voceGym } from './eserciziGym'

/**
 * I secondi di un tempo scritto in uno dei modi in cui lo scrive un coach (o
 * un'IA): «1:30», «90"», «90 sec», «90s», «2 min», «2'». Un numero nudo sotto
 * i 10 sono minuti, da 10 in su secondi: nessuno programma 90 minuti di
 * recupero, né un recupero di 3 secondi. `null` se non si capisce.
 */
export const secondiGym = (v) => {
  const s = String(v ?? '').trim().toLowerCase().replace(',', '.')
  if (!s || s === '-') return null
  let m = s.match(/^(\d{1,3}):(\d{1,2})$/)
  if (m) return parseInt(m[1], 10) * 60 + parseInt(m[2], 10)
  m = s.match(/^(\d+(?:\.\d+)?)\s*(?:min|minuti|minuto|m|'|′)$/)
  if (m) return Math.round(parseFloat(m[1]) * 60)
  m = s.match(/^(\d+)\s*(?:sec|secondi|secondo|s|"|″)$/)
  if (m) return parseInt(m[1], 10)
  m = s.match(/^(\d+(?:\.\d+)?)$/)
  if (m) {
    const n = parseFloat(m[1])
    return n < 10 ? Math.round(n * 60) : Math.round(n)
  }
  return null
}

export const esercizioATempo = (ex) => voceGym(ex?.name).misura === 'tempo'

/** Che cos'è un gruppo, dal numero dei suoi esercizi. */
export const tipoGruppo = (gruppo) => {
  const n = gruppo?.esercizi?.length || 0
  if (n <= 1) return 'singolo'
  if (n === 2) return 'superserie'
  if (n === 3) return 'triserie'
  return 'circuito'
}

/** Vero se il gruppo è un esercizio singolo con le serie scritte una per una. */
export const conDettaglio = (gruppo) =>
  tipoGruppo(gruppo) === 'singolo' && Array.isArray(gruppo?.esercizi?.[0]?.dettaglio) && gruppo.esercizi[0].dettaglio.length > 0

/** Quante serie (o giri) fa un gruppo. */
export const serieDi = (gruppo) => {
  if (conDettaglio(gruppo)) return gruppo.esercizi[0].dettaglio.length
  const n = parseInt(gruppo?.serie, 10)
  return Number.isFinite(n) && n > 0 ? n : 1
}

/** Secondi per ripetizione: una serie da 10 dura una quarantina di secondi. */
export const SECONDI_PER_REP_GYM = 4
/** Le ripetizioni di una serie «Max» o senza numero. */
export const REPS_IGNOTE = 10
/** Il cambio di esercizio: carichi, posizione, macchina libera. */
export const SECONDI_CAMBIO = 60

const repsMedie = (r) => {
  const s = String(r ?? '').trim()
  const m = s.match(/^(\d+)\s*-\s*(\d+)$/)
  if (m) return (parseInt(m[1], 10) + parseInt(m[2], 10)) / 2
  const n = parseInt(s, 10)
  return Number.isFinite(n) && n > 0 ? n : REPS_IGNOTE
}

const lavoroEsercizio = (ex, reps = ex?.reps) => {
  if (esercizioATempo(ex)) return secondiGym(ex?.durata) || 30
  return repsMedie(reps) * SECONDI_PER_REP_GYM
}

/**
 * Quanto dura un gruppo, in secondi. È una STIMA, come quella dei blocchi
 * Hyrox: il tempo sotto carico lo fa l'atleta. Le serie sommano il lavoro,
 * i recuperi fra una serie e l'altra (non dopo l'ultima) e un cambio
 * d'esercizio.
 */
export const durataGruppoGym = (gruppo) => {
  const esercizi = gruppo?.esercizi || []
  if (!esercizi.length) return 0
  const recupero = secondiGym(gruppo?.recupero) || 0
  if (conDettaglio(gruppo)) {
    const ex = esercizi[0]
    const lavoro = ex.dettaglio.reduce((t, r) => t + lavoroEsercizio(ex, r.reps), 0)
    return Math.round(lavoro + (ex.dettaglio.length - 1) * recupero + SECONDI_CAMBIO)
  }
  const serie = serieDi(gruppo)
  const giro = esercizi.reduce((t, ex) => t + lavoroEsercizio(ex), 0)
  return Math.round(serie * giro + (serie - 1) * recupero + SECONDI_CAMBIO)
}

/** I tre numeri in cima: durata stimata, esercizi e serie totali. */
export const riepilogoGym = (gruppi = []) => {
  let secondi = 0
  let esercizi = 0
  let serie = 0
  for (const g of gruppi || []) {
    secondi += durataGruppoGym(g)
    esercizi += g.esercizi?.length || 0
    serie += serieDi(g) * (g.esercizi?.length || 0)
  }
  return { secondi, esercizi, serie }
}

/** I minuti stimati di una scheda, come li vuole `durataWorkout`. */
export const minutiGym = (gruppi = []) => Math.round(riepilogoGym(gruppi).secondi / 60)
