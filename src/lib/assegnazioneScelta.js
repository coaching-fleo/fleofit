import { format } from 'date-fns'

// Quale assegnazione apre la scheda del workout (14/12/2026). Lo stesso
// workout può essere assegnato alla stessa persona su più giorni: il link
// porta `&aw=<id>` e la scheda apre proprio quella riga. I link senza `aw`
// (notifiche già inviate, punti non aggiornati) prima prendevano sempre la
// data più avanti — chi apriva lunedì segnava giovedì. Ora: oggi, se no la
// prossima da fare, se no la più recente.
// Spec: docs/superpowers/specs/2026-12-14-assegna-piu-date-design.md

const fatta = (r) => r.status === 'completed'

/**
 * @param {{id: string, completed_date: string, status?: string}[]} righe
 * @param {{ awId?: string|null, oggi?: string }} opzioni  `oggi` in `yyyy-MM-dd`
 */
export function scegliAssegnazione(righe, { awId = null, oggi = format(new Date(), 'yyyy-MM-dd') } = {}) {
  const tutte = (righe || []).filter(Boolean)
  if (tutte.length === 0) return null
  if (awId) {
    const precisa = tutte.find(r => r.id === awId)
    if (precisa) return precisa
  }
  const giorno = (r) => String(r.completed_date || '').slice(0, 10)
  const diOggi = tutte.filter(r => giorno(r) === oggi)
  if (diOggi.length > 0) return diOggi.find(r => !fatta(r)) || diOggi[0]
  const prossime = tutte.filter(r => giorno(r) > oggi && !fatta(r))
    .sort((a, b) => giorno(a).localeCompare(giorno(b)))
  if (prossime.length > 0) return prossime[0]
  return [...tutte].sort((a, b) => giorno(b).localeCompare(giorno(a)))[0]
}

/** Il link alla scheda: `/workout/<id>?athlete_id=…&aw=…&<extra>`. */
export function percorsoSeduta(workoutId, { atletaId = null, awId = null, extra = '' } = {}) {
  const parti = []
  if (atletaId) parti.push(`athlete_id=${atletaId}`)
  if (awId) parti.push(`aw=${awId}`)
  if (extra) parti.push(extra)
  return `/workout/${workoutId}${parti.length ? `?${parti.join('&')}` : ''}`
}
