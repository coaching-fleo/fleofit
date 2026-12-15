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

  it('elimina: il proprio tempo e la prova; quello condotto; mai quello di un atleta', () => {
    const d = db()
    const [a] = rpcChallenge(d, 'challenge_inizia', { p_sesso: 'uomo' }, UTENTE)
    const [ra] = rpcChallenge(d, 'challenge_salva', { p_athlete_workout: a.athlete_workout_id, p_tempo_ms: 60000 }, UTENTE)
    const [w] = rpcChallenge(d, 'challenge_inizia_per', { p_sesso: 'uomo', p_utente: null, p_nome: 'Prova', p_ospite: false }, UTENTE)
    const [rc] = rpcChallenge(d, 'challenge_salva_per', { p_workout: w.workout_id, p_tempo_ms: 60000, p_parziali: [] }, UTENTE)
    d.challenge_risultati.push({ id: 'r-atleta', utente_id: 'altro', fonte: 'app', tempo_ms: 70000 })
    const ids = rpcChallenge(d, 'challenge_eliminabili', {}, UTENTE).map((x) => x.risultato_id)
    expect(ids).toEqual(expect.arrayContaining([ra.risultato_id, rc.risultato_id]))
    expect(ids).not.toContain('r-atleta')
    rpcChallenge(d, 'challenge_elimina', { p_risultato: ra.risultato_id }, UTENTE)
    rpcChallenge(d, 'challenge_elimina', { p_risultato: rc.risultato_id }, UTENTE)
    expect(d.challenge_risultati.map((x) => x.id)).toEqual(['r-atleta'])
    expect(d.workouts).toEqual([])
    expect(d.athlete_workouts).toEqual([])
    expect(() => rpcChallenge(d, 'challenge_elimina', { p_risultato: 'r-atleta' }, UTENTE)).toThrow('non_eliminabile')
  })

  it('prova condotta: nome nuovo, salva_per, collega', () => {
    const d = { ...db(), athletes: [{ id: 'a1', name: 'Anna', surname: 'Bianchi' }] }
    const [w] = rpcChallenge(d, 'challenge_inizia_per', { p_sesso: 'uomo', p_utente: null, p_nome: ' Mario ', p_ospite: true }, UTENTE)
    expect(d.workouts[0].title).toBe('PUSHFIT CHALLENGE')
    expect(d.workouts[0].sections.blocks[0]).toMatchObject({ type: 'For Time', params: { timecap: '30:00' } })
    expect(d.workouts[0].sections.per).toEqual({ nome: 'Mario', utente: null, ospite: true, fatta: false })
    expect(d.athlete_workouts).toEqual([])
    expect(rpcChallenge(d, 'challenge_inizia_per', { p_sesso: 'uomo', p_utente: null, p_nome: 'Mario', p_ospite: true }, UTENTE)[0]).toEqual(w)
    const [r] = rpcChallenge(d, 'challenge_salva_per', { p_workout: w.workout_id, p_tempo_ms: 250000, p_parziali: [] }, UTENTE)
    expect(r).toMatchObject({ sospetto: true, nuovo: true })
    expect(d.challenge_risultati[0]).toMatchObject({ utente_id: null, nome_libero: 'Mario', fonte: 'condotta', workout_id: w.workout_id, ospite_manuale: true })
    expect(d.workouts[0].sections.per.fatta).toBe(true)
    expect(rpcChallenge(d, 'challenge_salva_per', { p_workout: w.workout_id, p_tempo_ms: 1, p_parziali: [] }, UTENTE)[0]).toMatchObject({ risultato_id: r.risultato_id, nuovo: false })
    rpcChallenge(d, 'challenge_collega', { p_risultato: r.risultato_id, p_utente: 'a1' }, UTENTE)
    // Il nome scritto resta e diventa il nome in classifica (challenge_nome_2026-12-15.sql).
    expect(d.challenge_risultati[0]).toMatchObject({ utente_id: 'a1', nome_libero: 'Mario' })
    expect(d.challenge_persone.find((p) => p.utente_id === 'a1')).toMatchObject({ nome_classifica: 'Mario' })
    expect(rpcChallenge(d, 'challenge_classifica', { p_sesso: 'uomo' }, UTENTE)[0]).toMatchObject({ nome: 'Mario' })
    expect(d.athlete_workouts[0]).toMatchObject({ athlete_id: 'a1', status: 'completed' })
    expect(() => rpcChallenge(d, 'challenge_collega', { p_risultato: r.risultato_id, p_utente: 'a1' }, UTENTE)).toThrow('già collegato')
  })

  it('prova condotta per un atleta: assegnazione già fatta, nome non valido, atleta inesistente', () => {
    const d = { ...db(), athletes: [{ id: 'a1', name: 'Anna', surname: 'Bianchi' }] }
    expect(() => rpcChallenge(d, 'challenge_inizia_per', { p_sesso: 'donna', p_utente: null, p_nome: '  ', p_ospite: true }, UTENTE)).toThrow('nome non valido')
    expect(() => rpcChallenge(d, 'challenge_inizia_per', { p_sesso: 'donna', p_utente: 'zz', p_nome: null, p_ospite: false }, UTENTE)).toThrow('senza_profilo_atleta')
    const [w] = rpcChallenge(d, 'challenge_inizia_per', { p_sesso: 'donna', p_utente: 'a1', p_nome: null, p_ospite: false }, UTENTE)
    rpcChallenge(d, 'challenge_salva_per', { p_workout: w.workout_id, p_tempo_ms: 700000, p_parziali: [] }, UTENTE)
    expect(d.challenge_risultati[0]).toMatchObject({ utente_id: 'a1', nome_libero: null })
    expect(d.athlete_workouts[0]).toMatchObject({ athlete_id: 'a1', status: 'completed' })
    expect(d.challenge_persone.find((p) => p.utente_id === 'a1')).toMatchObject({ mostra: 'iniziali' })
  })
})
