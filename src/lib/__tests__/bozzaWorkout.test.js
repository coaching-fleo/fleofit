import { describe, it, expect, beforeEach } from 'vitest'
import { leggiBozzaWorkout, salvaBozzaWorkout, cancellaBozzaWorkout, DEPOSITO_WORKOUT } from '../bozzaWorkout'
import { salvaBozza, leggiBozza, assegnaSettimana } from '../bozzaSettimana'
import { fintoSupabase } from '../../test/fintoSupabase'

const sections = { category: 'Hyrox', intensity: '7', blocks: [{ id: 1, type: 'WarmUp', params: { duration: '3:00' }, exercises: [] }] }
const voce = { data: '2026-12-14', nome: 'Forza', sections, coachNotes: '', frase: 'forza lunedì', aggiunte: [], mancanti: [], giornoDaIA: false }
const bozza = { frase: 'forza lunedì', creata: '2026-12-08T10:00:00.000Z', voci: [voce], avvisi: [], scartate: [] }

describe('bozza di «Prepara workout»', () => {
  beforeEach(() => localStorage.clear())

  it('salva e rilegge sotto la sua chiave, senza toccare quella della settimana', () => {
    expect(leggiBozzaWorkout('a1')).toBeNull()
    salvaBozza('a1', { daLunedi: 'x', voci: [], fatte: [], scartate: [] })
    salvaBozzaWorkout('a1', bozza)
    expect(JSON.parse(localStorage.getItem('pushfit_bozza_workout_a1'))).toEqual(bozza)
    expect(leggiBozzaWorkout('a1')).toEqual(bozza)
    expect(leggiBozzaWorkout('a2')).toBeNull()
    cancellaBozzaWorkout('a1')
    expect(leggiBozzaWorkout('a1')).toBeNull()
    expect(leggiBozza('a1')).not.toBeNull()
  })

  it('assegnaSettimana col deposito workout cancella la bozza workout e non quella settimana', async () => {
    salvaBozza('a1', { daLunedi: 'x', voci: [], fatte: [], scartate: [] })
    salvaBozzaWorkout('a1', bozza)
    const { supabase } = fintoSupabase({ workouts: [{ id: 'w1' }], athlete_workouts: [{ id: 'aw1' }] })
    const r = await assegnaSettimana(supabase, 'a1', bozza.voci, DEPOSITO_WORKOUT)
    expect(r.errori).toEqual([])
    expect(r.creati).toBe(1)
    expect(leggiBozzaWorkout('a1')).toBeNull()
    expect(leggiBozza('a1')).not.toBeNull()
  })
})
