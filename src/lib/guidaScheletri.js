/**
 * La guida degli scheletri («La tua prima settimana», 16/12/2026):
 * QUANDO si apre da sola. Spec: docs/superpowers/specs/2026-12-16-scheletri-design.md §2.1
 * e decisione 10 (anche ai coach che ci sono già, una volta).
 *
 * La memoria sta sul dispositivo, una chiave per account, come «Collega il tuo
 * orologio». Si segna appena la guida si apre: un'uscita a metà non la fa
 * ripartire da sola (la bozza resta, e `/scheletri/nuovo` la riprende).
 * ⚠️ App.jsx NON importa questo file: all'avvio serve solo `guidaVista`, che
 * sta in guidaVista.js (il chunk d'ingresso è a pochi KB dal limite dei 700).
 */
import { scriviJson } from './offlineQueue'
import { CHIAVE_GUIDA, guidaVista } from './guidaVista'

export { CHIAVE_GUIDA, guidaVista }

export function segnaGuidaVista(uid, storage = globalThis.localStorage) {
  if (!uid) return
  scriviJson(CHIAVE_GUIDA + uid, true, storage)
}

/**
 * Si è iscritto come Centro? La richiesta rimasta sul dispositivo
 * (`pushfit_richiesta_staff_<uid>`, `{ tipo: 'centro' }`) o un centro di cui è
 * titolare (la lista di `useMieiCentri`). Il coach di un centro non conta:
 * segue anche atleti suoi.
 */
export function iscrittoComeCentro({ richiesta, centri }) {
  if (richiesta?.tipo === 'centro') return true
  return (centri || []).some(c => c?.ruolo === 'titolare')
}

/**
 * Si apre da sola? Solo per coach e admin, con la funzione `scheletri` accesa
 * (`null` = non ancora nota: no), mai per chi lavora da centro (lo trova in
 * Libreria), se non ha nessuno scheletro e non l'ha già vista.
 */
export function deveAprirsi({ ruolo, accesa, iscrittoComeCentro: centro, haScheletri, vista }) {
  if (ruolo !== 'coach' && ruolo !== 'admin') return false
  return accesa === true && !centro && !haScheletri && !vista
}
