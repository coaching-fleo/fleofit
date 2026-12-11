// La Home del centro per titolare e coach: i conti, senza React.
// Spec: docs/superpowers/specs/2026-12-09-home-centro-design.md.
//
// I giorni sono stringhe 'yyyy-MM-dd' contate in UTC, come in centroSettimana.js.

import { assegnabile } from './centroSettimana'
import { lezioneIniziata } from './centro'

const GIORNO_MS = 86400000
const GIORNI_SCADENZA = 7 // giorni: un abbonamento che scade entro una settimana è «da fare»

/** Il giorno `n` giorni dopo `giorno`. */
export const piuGiorni = (giorno, n) =>
  new Date(Date.parse(`${giorno}T12:00:00Z`) + n * GIORNO_MS).toISOString().slice(0, 10)

const perOra = (x, y) => (x.ora < y.ora ? -1 : x.ora > y.ora ? 1 : 0)

/** L'ora 'hh:mm' a `minuti` dall'inizio (per sapere quando una lezione finisce). */
export const oraMinuti = (ora, minuti) => {
  const [h, m] = String(ora).split(':').map(Number)
  const t = h * 60 + m + minuti
  return t >= 24 * 60 ? '23:59' : `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** Cominciata e non ancora finita (né annullata). */
export const lezioneInCorso = (l, adesso = new Date()) =>
  !l.annullata && !assegnabile(l, adesso)
  && !lezioneIniziata({ data: l.data, ora: oraMinuti(l.ora, l.durata_min || 60) }, adesso)

/**
 * Il carosello di oggi: in testa la lezione IN CORSO (lì il coach segna le
 * presenze, 11/12/2026), poi le lezioni ancora da fare (la prossima prima),
 * poi quelle finite o annullate. Ogni gruppo per ora.
 */
export function ordinaCarosello(lezioni, adesso = new Date()) {
  const inCorso = lezioni.filter(l => lezioneInCorso(l, adesso)).sort(perOra)
  const avanti = lezioni.filter(l => assegnabile(l, adesso)).sort(perOra)
  const dietro = lezioni.filter(l => !assegnabile(l, adesso) && !lezioneInCorso(l, adesso)).sort(perOra)
  return [...inCorso, ...avanti, ...dietro]
}

/**
 * «Da fare»: le lezioni da oggi a oggi+6 ancora senza workout (e ancora
 * assegnabili) e, solo per il titolare, gli abbonamenti scaduti, sospesi o in
 * scadenza entro 7 giorni.
 */
export function daFare({ lezioni, atleti, oggi, adesso = new Date(), titolare }) {
  const fine = piuGiorni(oggi, 6)
  const senzaWorkout = lezioni.filter(l =>
    l.data >= oggi && l.data <= fine && !l.workout && assegnabile(l, adesso)).length
  const limite = piuGiorni(oggi, GIORNI_SCADENZA)
  const abbonamenti = titolare
    ? atleti.filter(a => a.stato === 'scaduto' || a.stato === 'sospeso' || (a.scadenza && a.scadenza <= limite)).length
    : 0
  return { senzaWorkout, abbonamenti }
}
