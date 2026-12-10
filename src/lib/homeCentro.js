// La Home del centro per titolare e coach: i conti, senza React.
// Spec: docs/superpowers/specs/2026-12-09-home-centro-design.md.
//
// I giorni sono stringhe 'yyyy-MM-dd' contate in UTC, come in centroSettimana.js.

import { assegnabile } from './centroSettimana'

const GIORNO_MS = 86400000
const GIORNI_SCADENZA = 7 // giorni: un abbonamento che scade entro una settimana è «da fare»

/** Il giorno `n` giorni dopo `giorno`. */
export const piuGiorni = (giorno, n) =>
  new Date(Date.parse(`${giorno}T12:00:00Z`) + n * GIORNO_MS).toISOString().slice(0, 10)

const perOra = (x, y) => (x.ora < y.ora ? -1 : x.ora > y.ora ? 1 : 0)

/**
 * Il carosello di oggi: prima le lezioni ancora da fare (la prossima in testa),
 * poi quelle passate, cominciate o annullate. Ognuno dei due gruppi per ora.
 */
export function ordinaCarosello(lezioni, adesso = new Date()) {
  const avanti = lezioni.filter(l => assegnabile(l, adesso)).sort(perOra)
  const dietro = lezioni.filter(l => !assegnabile(l, adesso)).sort(perOra)
  return [...avanti, ...dietro]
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
