// Il Centro (box, palestre, studi): le regole che non dipendono dal database.
// Spec: docs/superpowers/specs/2026-12-05-centro-design.md (§9 per le scadenze).
//
// ⚠️ Le stesse regole stanno in SQL (supabase/schema/centro_2026-12-05.sql:
// `atleta_attivo` e lo `stato` di `centro_atleti`): se una cambia, cambiano
// tutte e due, o l'app dice «attivo» a chi il database tratta da sospeso.
//
// I giorni sono stringhe 'yyyy-MM-dd' contate in Italia: un `Date` locale
// del telefono di un atleta all'estero sposterebbe la scadenza di un giorno.

import { NOME_APP } from './marchio'

/** Giorni dopo la scadenza in cui l'atleta può ancora tutto; dal 4° è sospeso. */
export const TOLLERANZA_GIORNI = 3

const FUSO = 'Europe/Rome'

// Un giorno 'yyyy-MM-dd' come numero di giorni, senza fusi di mezzo.
const giorno = (s) => {
  const [a, m, g] = s.split('-').map(Number)
  return Date.UTC(a, m - 1, g) / 86400000
}

/**
 * 'attivo' fino al giorno della scadenza compreso, 'scaduto' nei 3 giorni
 * dopo, 'sospeso' dal 4°. Senza scadenza non scade mai.
 */
export function statoAbbonamento(scadenza, oggi) {
  if (!scadenza) return 'attivo'
  const dopo = giorno(oggi) - giorno(scadenza)
  if (dopo <= 0) return 'attivo'
  if (dopo <= TOLLERANZA_GIORNI) return 'scaduto'
  return 'sospeso'
}

/** Il giorno di oggi in Italia, 'yyyy-MM-dd'. */
export function oggiRoma(adesso = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(adesso)
}

/** Chi apre l'app: decide quali sezioni vede (spec §3). */
export function tipoAtleta({ haCoach, centri }) {
  if (centri > 0) return haCoach ? 'entrambi' : 'solo-centro'
  return haCoach ? 'personal' : 'nessuno'
}

export const postiLiberi = ({ posti, prenotati }) => Math.max(0, posti - prenotati)

// I minuti fra l'ora di Roma e UTC in quell'istante (60 d'inverno, 120 d'estate).
function scartoRoma(istante) {
  const parti = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: FUSO, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(istante).map(p => [p.type, p.value]))
  const comeUtc = Date.UTC(+parti.year, +parti.month - 1, +parti.day, +parti.hour, +parti.minute)
  return Math.round((comeUtc - istante.getTime()) / 60000)
}

/** La lezione (data e ora di Roma) è già cominciata? Da lì non si prenota né si cancella. */
export function lezioneIniziata({ data, ora }, adesso = new Date()) {
  const [a, m, g] = data.split('-').map(Number)
  const [h, min] = ora.split(':').map(Number)
  const comeUtc = Date.UTC(a, m - 1, g, h, min)
  const inizio = comeUtc - scartoRoma(new Date(comeUtc)) * 60000
  return adesso.getTime() >= inizio
}

/**
 * Le presenze si segnano da 30 minuti prima dell'inizio (11/12/2026): il coach
 * le prende mentre la gente arriva. Lo stesso anticipo sta in centro_presenza
 * (supabase/schema/centro_presenza_2026-12-11.sql): cambiarli insieme.
 */
export const ANTICIPO_PRESENZE_MIN = 30

/** Si possono già segnare le presenze di questa lezione? */
export const presenzeAperte = ({ data, ora }, adesso = new Date()) =>
  lezioneIniziata({ data, ora }, new Date(adesso.getTime() + ANTICIPO_PRESENZE_MIN * 60000))

/** Da che ora si segnano: «18:00» per una lezione delle 18:30. */
export const oraPresenze = (ora) => {
  const [h, m] = String(ora).split(':').map(Number)
  const tot = (h * 60 + m - ANTICIPO_PRESENZE_MIN + 1440) % 1440
  return `${String(Math.floor(tot / 60)).padStart(2, '0')}:${String(tot % 60).padStart(2, '0')}`
}

const PESO = { sospeso: 0, scaduto: 1 }

/** Per «Scadenze»: prima i sospesi, poi gli scaduti dal più vecchio, poi gli altri per cognome. */
export function ordinaScadenze(atleti) {
  return [...atleti].sort((x, y) => {
    const px = PESO[x.stato] ?? 2
    const py = PESO[y.stato] ?? 2
    if (px !== py) return px - py
    if (px < 2 && x.scadenza !== y.scadenza) return (x.scadenza || '') < (y.scadenza || '') ? -1 : 1
    return (x.cognome || '').localeCompare(y.cognome || '', 'it')
  })
}

/** «Ha rinnovato»: la nuova scadenza deve essere da oggi in avanti (piano 4). `null` = va bene. */
export function validaRinnovo(data, oggi) {
  return /^\d{4}-\d{2}-\d{2}$/.test(data || '') && data >= oggi ? null : 'Scegli una data da oggi in avanti.'
}

/** Il testo per un errore di `creaCentro` (FoglioCentri e la riga «Vista» di Impostazioni). */
export function testoErroreCentro(e) {
  const m = String(e?.message || '')
  if (m.includes('account non trovato')) return `Nessun account con questa email: il titolare deve prima registrarsi a ${NOME_APP}.`
  if (m.includes('non autorizzato')) return 'Solo un admin può creare un centro.'
  return 'Non sono riuscito a creare il centro. Controlla la connessione e riprova.'
}
