// primoDelTentativo.js — i parziali del primo in classifica (il fucsia) e del
// mio record (verde e giallo) con cui il cronometro ha confrontato un
// tentativo, ricordati sul telefono.
//
// Serve allo sticker della storia (15/12/2026): dopo lo STOP chi ha appena
// fatto il record È il primo, e confrontarlo con la classifica di adesso
// vorrebbe dire confrontarlo con sé stesso — niente fucsia sullo sticker, tutto
// fucsia nella schermata di fine. Il riferimento giusto è il primo di PRIMA
// della prova, quello che il cronometro aveva in mano.
//
// Memoria del dispositivo (`pushfit_challenge_primo`, CLAUDE.md §8): su un
// altro telefono non c'è, e lo sticker ripiega sul primo di adesso.
// Al massimo MASSIMO tentativi, gli ultimi.

import { leggiJson, scriviJson } from './offlineQueue'

const CHIAVE = 'pushfit_challenge_primo'
export const MASSIMO = 20

const valido = (p) => Array.isArray(p) && p.length > 0 && p.every(x => Number.isFinite(Number(x)))
const pulito = (p) => (valido(p) ? p.map(Number) : null)

/** Ricorda i parziali del primo e del mio record usati per il tentativo `athleteWorkoutId`. */
export function ricordaPrimo(athleteWorkoutId, primo, record = null, storage = globalThis.localStorage) {
  if (!athleteWorkoutId || (!valido(primo) && !valido(record))) return
  const voci = leggiJson(CHIAVE, [], storage)
  const altre = (Array.isArray(voci) ? voci : []).filter(v => v?.aw !== athleteWorkoutId)
  scriviJson(CHIAVE, [...altre, { aw: athleteWorkoutId, primo: pulito(primo), record: pulito(record) }].slice(-MASSIMO), storage)
}

/** `{ primo, record }` ricordati per quel tentativo (ognuno può essere `null`), o `null`. */
export function primoDelTentativo(athleteWorkoutId, storage = globalThis.localStorage) {
  if (!athleteWorkoutId) return null
  const voci = leggiJson(CHIAVE, [], storage)
  const v = (Array.isArray(voci) ? voci : []).find(x => x?.aw === athleteWorkoutId)
  if (!v || (!valido(v.primo) && !valido(v.record))) return null
  return { primo: pulito(v.primo), record: pulito(v.record) }
}
