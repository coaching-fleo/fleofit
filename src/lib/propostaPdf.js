// La proposta di personalizzare il PDF, una volta sola, dopo il primo workout
// che il coach crea da solo (22/12/2026; spec in
// docs/superpowers/specs/2026-12-22-pdf-del-coach-design.md).
//
// Il builder dice QUALE workout è appena nato (`segnaPropostaPdf`), la sua
// scheda apre la schermata (PropostaPdf.jsx). In mezzo sta nel modulo e non
// nella rotta: `?assegna=1` riscrive l'indirizzo e perderebbe uno `state`.
import { leggiJson, scriviJson } from './offlineQueue'
import { COACH_RISERVA, eStaff } from './ruoli'

export const CHIAVE_PROPOSTA_PDF = 'pushfit_proposta_pdf_'

let attesa = null

/**
 * Va proposta a questo coach, dopo questo salvataggio? No durante la guida, per
 * un workout del centro, e a `demo@fleofit.it` (COACH_RISERVA), che la RLS non
 * lascia scrivere su `pdf_coach`.
 */
export function puoProporrePdf({ uid, email, role, centro = false, tutorial = false } = {}, storage = globalThis.localStorage) {
  if (!uid || !eStaff(role) || centro || tutorial) return false
  if (COACH_RISERVA.includes((email || '').trim().toLowerCase())) return false
  return leggiJson(CHIAVE_PROPOSTA_PDF + uid, false, storage) !== true
}

export function segnaPropostaPdf(workoutId) { attesa = workoutId ?? null }
export const haPropostaPdf = (workoutId) => attesa !== null && attesa === workoutId

/** Fatta o rifiutata: su questo dispositivo non torna. */
export function chiudiPropostaPdf(uid, storage = globalThis.localStorage) {
  attesa = null
  if (uid) scriviJson(CHIAVE_PROPOSTA_PDF + uid, true, storage)
}

/**
 * Il coach ci ha già messo mano? Il nome da solo non conta: a chi c'era già
 * l'ha scritto la migrazione dell'11/11/2026.
 */
export const giaPersonalizzato = (letto) => !!(letto?.note || letto?.contatti || letto?.glossario === false)
