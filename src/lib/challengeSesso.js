// PUSHFIT CHALLENGE — il sesso dell'ultima challenge partita da una persona su
// QUESTO telefono (`pushfit_challenge_sesso_<uid>`). Serve solo a proporlo: la
// classifica apre lì e il foglio «Fai la challenge» lo ha già scelto. Il sesso
// vero sta su ogni risultato, nel database.
// Assente = la prima volta di QUELLA persona su questo telefono: il foglio
// mostra l'avviso che nome e tempo sono pubblici. Per persona apposta: con una
// chiave sola, un secondo account sullo stesso telefono non lo vedrebbe mai.
import { leggiJson, scriviJson } from './offlineQueue'

const chiave = (uid) => `pushfit_challenge_sesso_${uid}`
const VALIDO = (s) => s === 'uomo' || s === 'donna'

/** 'uomo' | 'donna', o null se non c'è (o non si legge, o manca l'utente). */
export function sessoRicordato(uid) {
  if (!uid) return null
  const s = leggiJson(chiave(uid), null)
  return VALIDO(s) ? s : null
}

export function ricordaSesso(uid, sesso) {
  if (uid && VALIDO(sesso)) scriviJson(chiave(uid), sesso)
}
