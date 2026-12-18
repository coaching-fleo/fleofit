/**
 * La sola parte della guida degli scheletri che serve all'avvio: se l'ha già
 * vista (`pushfit_scheletro_guida_<uid>`). App.jsx la importa nel chunk
 * d'ingresso, quindi qui non entra altro: il resto (segnare, decidere) sta in
 * guidaScheletri.js, che si carica con la guida (16/12/2026).
 */
import { leggiJson } from './offlineQueue'

export const CHIAVE_GUIDA = 'pushfit_scheletro_guida_'

/** Già vista su questo dispositivo? Senza uid: sì, non si apre niente. */
export function guidaVista(uid, storage = globalThis.localStorage) {
  if (!uid) return true
  return leggiJson(CHIAVE_GUIDA + uid, false, storage) === true
}
