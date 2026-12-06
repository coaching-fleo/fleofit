import { describe, it, expect, vi, beforeEach } from 'vitest'
import { leggiBozza, salvaBozza, cancellaBozza, assegnaSettimana } from '../bozzaSettimana'

const sections = { category: 'Hyrox', intensity: '7', blocks: [{ id: 1, type: 'WarmUp', params: { duration: '3:00' }, exercises: [] }] }
const voce = (giorno, nome = 'Forza') => ({ giorno, data: `2026-12-${14 + giorno}`, nome, sections, coachNotes: '' })

// Finto client: ogni insert su `workouts` può fallire per indice.
function finto({ falliscePerWorkout = [] } = {}) {
  const inserimenti = { workouts: [], athlete_workouts: [] }
  let nW = 0
  const supabase = {
    from: vi.fn((tabella) => ({
      insert: vi.fn((riga) => {
        inserimenti[tabella]?.push(riga)
        const i = tabella === 'workouts' ? nW++ : 0
        const errore = tabella === 'workouts' && falliscePerWorkout.includes(i)
        return { select: () => ({ single: () => Promise.resolve(
          errore ? { data: null, error: { message: 'boom' } } : { data: { id: `${tabella}-${inserimenti[tabella].length}` }, error: null }) }) }
      }),
      select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
    })),
    functions: { invoke: vi.fn(() => Promise.resolve({ data: null, error: null })) },
  }
  return { supabase, inserimenti }
}

describe('bozza', () => {
  beforeEach(() => localStorage.clear())
  it('salva, legge e cancella', () => {
    expect(leggiBozza('a1')).toBeNull()
    const b = { daLunedi: '2026-12-07', voci: [voce(0)], fatte: [], scartate: [], troncate: 2 }
    salvaBozza('a1', b)
    expect(leggiBozza('a1')).toEqual(b)
    expect(leggiBozza('a2')).toBeNull()
    cancellaBozza('a1')
    expect(leggiBozza('a1')).toBeNull()
  })
})

describe('assegnaSettimana', () => {
  beforeEach(() => localStorage.clear())
  it('tre voci: tre workouts, tre assegnazioni, tre notifiche', async () => {
    const { supabase, inserimenti } = finto()
    const r = await assegnaSettimana(supabase, 'a1', [voce(0), voce(2), voce(4)])
    expect(r).toEqual({ creati: 3, errori: [] })
    expect(inserimenti.workouts).toHaveLength(3)
    expect(inserimenti.athlete_workouts).toHaveLength(3)
    expect(inserimenti.athlete_workouts[0]).toMatchObject({ athlete_id: 'a1', status: 'pending', completed_date: '2026-12-14' })
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(3)
    expect(supabase.functions.invoke).toHaveBeenCalledWith('send-reminders', { body: { mode: 'immediate', record_id: expect.any(String) } })
    expect(inserimenti.workouts[0].title).toMatch(/^Forza/)
    expect(inserimenti.workouts[0].sections.durataStimata).toBeDefined()
  })
  it('un insert che fallisce non ferma gli altri', async () => {
    const { supabase, inserimenti } = finto({ falliscePerWorkout: [1] })
    const r = await assegnaSettimana(supabase, 'a1', [voce(0), voce(1), voce(2)])
    expect(r.creati).toBe(2)
    expect(r.errori).toHaveLength(1)
    expect(inserimenti.athlete_workouts).toHaveLength(2)
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(2)
  })
  it('la bozza si cancella solo se non ci sono errori', async () => {
    salvaBozza('a1', { daLunedi: 'x', voci: [voce(0)], fatte: [], scartate: [] })
    await assegnaSettimana(finto({ falliscePerWorkout: [0] }).supabase, 'a1', [voce(0)])
    expect(leggiBozza('a1')).not.toBeNull()
    await assegnaSettimana(finto().supabase, 'a1', [voce(0)])
    expect(leggiBozza('a1')).toBeNull()
  })
  it('nome vuoto: titolo generato dalla data', async () => {
    const { supabase, inserimenti } = finto()
    await assegnaSettimana(supabase, 'a1', [voce(0, '')])
    expect(inserimenti.workouts[0].title).toMatch(/^Allenamento libero · /)
  })
})
