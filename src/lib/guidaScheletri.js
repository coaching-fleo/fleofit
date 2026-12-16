/**
 * La guida degli scheletri («Il tuo primo scheletro», 16/12/2026):
 * QUANDO si apre da sola. Spec: docs/superpowers/specs/2026-12-16-scheletri-design.md §2.1
 * e decisione 10 (anche ai coach che ci sono già, una volta).
 *
 * La memoria sta sul dispositivo, una chiave per account, come «Collega il tuo
 * orologio». Si segna appena la guida si apre: un'uscita a metà non la fa
 * ripartire da sola (la bozza resta, e `/scheletri/nuovo` la riprende).
 * Questo file è piccolo apposta: App.jsx lo importa nel chunk d'ingresso per
 * decidere se caricare il resto.
 */
import { leggiJson, scriviJson } from './offlineQueue'

export const CHIAVE_GUIDA = 'pushfit_scheletro_guida_'

/** Già vista su questo dispositivo? Senza uid: sì, non si apre niente. */
export function guidaVista(uid, storage = globalThis.localStorage) {
  if (!uid) return true
  return leggiJson(CHIAVE_GUIDA + uid, false, storage) === true
}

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
