// La coda dei tempi della PUSHFIT CHALLENGE non ancora salvati sul server
// (`pushfit_challenge_attesa`, docs/memoria/challenge.md). Logica pura, senza
// Supabase: la legge anche l'avvio dell'app e la scheda del workout, che non
// devono caricare challengeDb per sapere se c'è qualcosa da rimandare.
//
// Una voce = `{ chiave, uid, athleteWorkoutId, workoutId, tempoMs, parziali }`.
// `chiave` = `athleteWorkoutId` per «Fai la challenge», `'w:' + workoutId` per
// una prova condotta (che non ha assegnazione, e si rimanda con
// `challenge_salva_per`). Le voci vecchie, senza `chiave`, usano `athleteWorkoutId`. La coda è del
// TELEFONO: `uid` dice di chi è il tempo, e si rimandano solo quelli di chi è
// entrato (il server rifiuterebbe gli altri, e la voce cadrebbe).

import { leggiJson, scriviJson } from './offlineQueue'

export const CHIAVE_ATTESA = 'pushfit_challenge_attesa'

/** La chiave di una voce: quella scritta, o (voce vecchia) l'assegnazione. */
export const chiaveDi = (voce) => voce?.chiave ?? voce?.athleteWorkoutId

export function leggiCoda() {
  const lista = leggiJson(CHIAVE_ATTESA, [])
  return Array.isArray(lista) ? lista : []
}

export const scriviCoda = (lista) => scriviJson(CHIAVE_ATTESA, lista)

/**
 * Mette in coda il tempo di un tentativo. Se il tentativo c'è già resta la voce
 * di prima: il server tiene il PRIMO tempo arrivato (challenge_salva è
 * idempotente), e la coda fa lo stesso.
 */
export function mettiInCoda(voce) {
  const lista = leggiCoda()
  const k = chiaveDi(voce)
  if (lista.some(v => chiaveDi(v) === k)) return
  scriviCoda([...lista, voce])
}

export function togliDallaCoda(chiave) {
  scriviCoda(leggiCoda().filter(v => chiaveDi(v) !== chiave))
}

/** Il tempo di questo tentativo è sul telefono, in attesa di rete: il tentativo è fatto. */
export const tentativoInCoda = (chiave) =>
  !!chiave && leggiCoda().some(v => chiaveDi(v) === chiave)

/** Le voci di questo utente. */
export const vociDi = (uid) => (uid ? leggiCoda().filter(v => v.uid === uid) : [])
