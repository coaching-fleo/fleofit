// L'accenno dello scorrimento sulla card di oggi (20/12/2026).
//
// Scorrere a destra la card completa l'allenamento, ma niente lo diceva: chi non
// lo provava per caso non lo scopriva. La prima volta che la card si può
// scorrere, si sposta da sola di qualche pixel e mostra il verde sotto. Una
// volta per utente su questo dispositivo: la seconda il gesto è noto, e una
// card che si muove da sola distrae. Il bottone «Completa» resta la via principale.
import { leggiJson, scriviJson } from './offlineQueue'

export const chiaveAccennoSwipe = (uid) => `pushfit_accenno_swipe_${uid}`

/** `true` una sola volta per utente e dispositivo, e da lì in poi `false`. */
export function prendiAccennoSwipe(uid) {
  if (!uid) return false
  if (leggiJson(chiaveAccennoSwipe(uid), false) === true) return false
  scriviJson(chiaveAccennoSwipe(uid), true)
  return true
}
