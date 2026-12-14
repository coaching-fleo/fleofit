import { describe, it, expect } from 'vitest'
import { rpcChallenge } from '../demoChallenge'

// La demo della challenge è lo specchio di challenge_inizia / challenge_salva
// (supabase/schema/challenge_2026-12-14.sql): deve seguirne le regole, o la
// prova in demo mostra un comportamento che il database vero non ha.

const UTENTE = { utente: { id: 'u1' } }
const db = () => ({ workouts: [], athlete_workouts: [], challenge_risultati: [], challenge_persone: [] })

describe('rpcChallenge (demo)', () => {
  it('«Fai la challenge» due volte oggi: lo stesso tentativo finché è da fare', () => {
    const d = db()
    const [a] = rpcChallenge(d, 'challenge_inizia', { p_sesso: 'uomo' }, UTENTE)
    const [b] = rpcChallenge(d, 'challenge_inizia', { p_sesso: 'uomo' }, UTENTE)
    expect(b).toEqual(a)
    expect(d.workouts).toHaveLength(1)
    const [c] = rpcChallenge(d, 'challenge_inizia', { p_sesso: 'donna' }, UTENTE)
    expect(c.athlete_workout_id).not.toBe(a.athlete_workout_id)
    rpcChallenge(d, 'challenge_salva', { p_athlete_workout: a.athlete_workout_id, p_tempo_ms: 400000 }, UTENTE)
    const [e] = rpcChallenge(d, 'challenge_inizia', { p_sesso: 'uomo' }, UTENTE)
    expect(e.athlete_workout_id).not.toBe(a.athlete_workout_id)
  })

  it('non si salva su una challenge assegnata o duplicata da un altro', () => {
    const d = db()
    d.workouts.push({ id: 'w-coach', creato_da: 'coach1', sections: { challenge: 'ch-demo', sesso: 'uomo' } })
    d.athlete_workouts.push({ id: 'aw-coach', athlete_id: 'u1', workout_id: 'w-coach', status: 'pending' })
    expect(() => rpcChallenge(d, 'challenge_salva', { p_athlete_workout: 'aw-coach', p_tempo_ms: 400000 }, UTENTE))
      .toThrow('non autorizzato')
    expect(d.challenge_risultati).toEqual([])
  })
})
