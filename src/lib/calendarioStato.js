// Calendario del telefono: lo stato su QUESTO dispositivo, per utente.
// { acceso, calendarioId, eventi: { [athleteWorkoutId]: { eventoId, firma } } }
import { leggiJson, scriviJson } from './offlineQueue'

export const chiaveCalendario = (uid) => `pushfit_calendario_${uid}`
export const STATO_SPENTO = Object.freeze({ acceso: false, calendarioId: null, eventi: {} })

export function leggiStato(uid) {
  const s = leggiJson(chiaveCalendario(uid), null)
  if (!s || typeof s !== 'object') return { ...STATO_SPENTO, eventi: {} }
  return { acceso: !!s.acceso, calendarioId: s.calendarioId ?? null, eventi: s.eventi && typeof s.eventi === 'object' ? s.eventi : {} }
}

export function scriviStato(uid, stato) {
  return scriviJson(chiaveCalendario(uid), stato)
}
