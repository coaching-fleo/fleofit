// La coda dei tempi della PUSHFIT CHALLENGE non ancora salvati sul server
// (`pushfit_challenge_attesa`, docs/memoria/challenge.md). Logica pura, senza
// Supabase: la legge anche l'avvio dell'app e la scheda del workout, che non
// devono caricare challengeDb per sapere se c'è qualcosa da rimandare.
//
// Una voce = `{ uid, athleteWorkoutId, tempoMs, parziali }`. La coda è del
// TELEFONO: `uid` dice di chi è il tempo, e si rimandano solo quelli di chi è
// entrato (il server rifiuterebbe gli altri, e la voce cadrebbe).

import { leggiJson, scriviJson } from './offlineQueue'

export const CHIAVE_ATTESA = 'pushfit_challenge_attesa'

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
  if (lista.some(v => v.athleteWorkoutId === voce.athleteWorkoutId)) return
  scriviCoda([...lista, voce])
}

export function togliDallaCoda(athleteWorkoutId) {
  scriviCoda(leggiCoda().filter(v => v.athleteWorkoutId !== athleteWorkoutId))
}

/** Il tempo di questo tentativo è sul telefono, in attesa di rete: il tentativo è fatto. */
export const tentativoInCoda = (athleteWorkoutId) =>
  !!athleteWorkoutId && leggiCoda().some(v => v.athleteWorkoutId === athleteWorkoutId)

/** Le voci di questo utente. */
export const vociDi = (uid) => (uid ? leggiCoda().filter(v => v.uid === uid) : [])
