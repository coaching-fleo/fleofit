import { format, parseISO, isValid } from 'date-fns'
import { it } from 'date-fns/locale'

// Le date del foglio «Assegna Workout» (14/12/2026): lo stesso workout si
// assegna alla stessa persona su più giorni. Ogni giorno è una riga sua di
// `athlete_workouts`, con stato, RPE e note propri. Nessuna migrazione.
// Spec: docs/superpowers/specs/2026-12-14-assegna-piu-date-design.md

/** Aggiunge una data (`yyyy-MM-dd`): in ordine, senza doppioni, ignora i vuoti. */
export function aggiungiData(date = [], nuova) {
  if (!nuova) return [...date]
  return [...new Set([...date, nuova])].sort()
}

/** Toglie una data, ma ne lascia sempre almeno una: il foglio non resta senza giorno. */
export function togliData(date = [], data) {
  const resto = date.filter(d => d !== data)
  return resto.length > 0 ? resto : [...date]
}

/** Le righe da inserire: una per atleta e per data. */
export function righeAssegnazione(atletiIds = [], workoutId, date = []) {
  return atletiIds.flatMap(athlete_id => date.map(completed_date => ({
    athlete_id, workout_id: workoutId, completed_date, status: 'pending',
  })))
}

/** Dalla scheda atleta: una persona, più workout, più date. Una riga per workout e per data. */
export function righePerAtleta(atletaId, workoutIds = [], date = []) {
  return workoutIds.flatMap(workout_id => date.map(completed_date => ({
    athlete_id: atletaId, workout_id, completed_date, status: 'pending',
  })))
}

/**
 * Le righe da notificare: una per atleta e per workout, la sua prima data.
 * Tre date non sono tre notifiche: la prima basta a dire «hai un workout
 * nuovo». Due workout diversi restano due notifiche, come prima.
 */
export function daNotificare(righe) {
  const prima = new Map()
  for (const r of righe || []) {
    const chiave = `${r.athlete_id}|${r.workout_id ?? ''}`
    const attuale = prima.get(chiave)
    if (!attuale || r.completed_date < attuale.completed_date) prima.set(chiave, r)
  }
  return [...prima.values()].map(r => r.id)
}

/**
 * Una notifica per atleta (16/12/2026, Scheletri): l'id della riga con la data più
 * vecchia di ciascuno. Più workout nuovi nello stesso giro non sono più push.
 */
export function primaPerAtleta(righe) {
  const prima = new Map()
  for (const r of righe || []) {
    const attuale = prima.get(r.athlete_id)
    if (!attuale || r.completed_date < attuale.completed_date) prima.set(r.athlete_id, r)
  }
  return [...prima.values()].map(r => r.id)
}

/**
 * Il corpo delle chiamate `immediate` (21/12/2026): UNA per atleta, con tutte le
 * sue righe in `record_ids`, la data più vecchia davanti. `record_id` (la prima)
 * resta: un server di prima lo legge e manda almeno la notifica di sempre.
 * Con una riga sola, il corpo di sempre.
 */
export function notifichePerAtleta(righe) {
  const gruppi = new Map()
  for (const r of righe || []) {
    if (!gruppi.has(r.athlete_id)) gruppi.set(r.athlete_id, [])
    gruppi.get(r.athlete_id).push(r)
  }
  return [...gruppi.values()].map(g => {
    const ordinate = [...g].sort((a, b) => String(a.completed_date).localeCompare(String(b.completed_date)))
    const ids = ordinate.map(r => r.id)
    return ids.length > 1
      ? { mode: 'immediate', record_id: ids[0], record_ids: ids }
      : { mode: 'immediate', record_id: ids[0] }
  })
}

/** «ven 4 set»: il giorno nelle pillole e davanti agli avvisi quando le date sono più d'una. */
export function etichettaGiorno(d) {
  return isValid(parseISO(d)) ? format(parseISO(d), 'EEE d MMM', { locale: it }) : d
}
