/**
 * Il motore del tutorial del coach: regole pure di apertura e di avanzamento.
 * Lo stato sta in `pushfit_tutorial_<uid>` (tutorialVisto.js). I passi veri
 * (tipo Passo) li dichiarano i capitoli come dati.
 */
import { scriviJson } from './offlineQueue'
import { CHIAVE_TUTORIAL } from './tutorialVisto'

export { iscrittoComeCentro } from './guidaScheletri'

const TAPPE = ['A', 'B', 'C', 'D', 'E']
const chiuso = s => s === 'fatto' || s === 'saltato'

/** Quale capitolo si apre da solo qui? Solo per i coach, mai per gli admin. */
export function capitoloDaAprire({ ruolo, iscrittoComeCentro: centro, stato, rotta }) {
  if (ruolo !== 'coach' || !stato) return null
  const percorso = rotta || ''
  if (percorso === '/' && !centro && stato.capitolo1 === null) return 'capitolo1'
  if (percorso.startsWith('/modelli') && !chiuso(stato.capitolo2?.stato)) return 'capitolo2'
  return null
}

/** La card che invita al capitolo 2: coach, non finito né saltato, non chiusa. */
export function mostraCard(stato, ruolo) {
  if (ruolo !== 'coach' || !stato) return false
  return !chiuso(stato.capitolo2?.stato) && !stato.cardChiusa
}

/** Mette il capitolo nello stato dato, senza toccare l'altro. */
function con(stato, capitolo, valore) {
  if (capitolo === 'capitolo1') return { ...stato, capitolo1: valore }
  return { ...stato, capitolo2: { ...stato.capitolo2, ...valore } }
}

/** Ricorda la tappa raggiunta (solo il capitolo 2 ha le tappe). */
export function avanza(stato, capitolo, tappa) {
  if (capitolo === 'capitolo1') return stato
  return con(stato, capitolo, { tappa, stato: 'in_corso' })
}

export function salta(stato, capitolo) {
  return con(stato, capitolo, capitolo === 'capitolo1' ? 'saltato' : { stato: 'saltato' })
}

export function segnaFatto(stato, capitolo) {
  return con(stato, capitolo, capitolo === 'capitolo1' ? 'fatto' : { stato: 'fatto' })
}

/** Da capo: il capitolo 1 si riapre, il 2 riparte dalla tappa A. */
export function ricomincia(stato, capitolo) {
  return con(stato, capitolo, capitolo === 'capitolo1' ? null : { tappa: 'A', stato: 'in_corso' })
}

/** La tappa salvata del capitolo 2, o la prima. */
export function tappaDiPartenza(stato) {
  const t = stato?.capitolo2?.tappa
  return TAPPE.includes(t) ? t : 'A'
}

export function salvaStato(uid, stato) {
  if (!uid) return false
  return scriviJson(CHIAVE_TUTORIAL + uid, stato)
}
