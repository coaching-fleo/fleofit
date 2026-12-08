import { leggiJson, scriviJson } from './offlineQueue'

// «Prepara workout con IA»: la bozza dei workout preparati da una frase, tenuta
// sul dispositivo finché il coach non li assegna o la annulla (08/12/2026).
// Sta sotto una chiave sua: non si mescola con la bozza di «Duplica settimana».
//
// bozza = { frase, creata (ISO), voci: Voce[], avvisi: string[], scartate: [{ frase, motivo }] }
// Voce  = { data 'yyyy-MM-dd', nome, sections, coachNotes, frase, aggiunte: string[],
//           giornoDaIA: boolean } — compatibile con le voci di Duplica.
// «Non ritrovo nel workout» non si salva: il foglio lo ricalcola a ogni disegno
// (le bozze di prima possono avere ancora un `mancanti`, che nessuno legge più).

const chiave = (athleteId) => `pushfit_bozza_workout_${athleteId}`

/** La bozza salvata per quell'atleta, o `null`. */
export const leggiBozzaWorkout = (athleteId) => leggiJson(chiave(athleteId), null)

export const salvaBozzaWorkout = (athleteId, bozza) => scriviJson(chiave(athleteId), bozza)

export function cancellaBozzaWorkout(athleteId) {
  try { globalThis.localStorage?.removeItem(chiave(athleteId)) } catch { /* niente da fare */ }
}

/** Il «deposito» che `assegnaSettimana` usa a fine giro. */
export const DEPOSITO_WORKOUT = {
  leggi: leggiBozzaWorkout,
  salva: salvaBozzaWorkout,
  cancella: cancellaBozzaWorkout,
}
