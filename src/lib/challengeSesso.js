// PUSHFIT CHALLENGE — il sesso dell'ultima challenge partita su QUESTO telefono
// (`pushfit_challenge_sesso`). Serve solo a proporlo: la classifica apre lì e il
// foglio «Fai la challenge» lo ha già scelto. Il sesso vero sta su ogni
// risultato, nel database. Assente = la prima volta su questo telefono.
import { leggiJson, scriviJson } from './offlineQueue'

const CHIAVE = 'pushfit_challenge_sesso'
const VALIDO = (s) => s === 'uomo' || s === 'donna'

/** 'uomo' | 'donna', o null se non c'è (o non si legge). */
export function sessoRicordato() {
  const s = leggiJson(CHIAVE, null)
  return VALIDO(s) ? s : null
}

export function ricordaSesso(sesso) {
  if (VALIDO(sesso)) scriviJson(CHIAVE, sesso)
}
