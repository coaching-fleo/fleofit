import { describe, it, expect, vi, beforeEach } from 'vitest'
import { leggiBozza, salvaBozza, cancellaBozza, assegnaSettimana } from '../bozzaSettimana'

const sections = { category: 'Hyrox', intensity: '7', blocks: [{ id: 1, type: 'WarmUp', params: { duration: '3:00' }, exercises: [] }] }
const voce = (giorno, nome = 'Forza') => ({ giorno, data: `2026-12-${14 + giorno}`, nome, sections, coachNotes: '' })

// Finto client: ogni insert su `workouts` può fallire per indice.
function finto({ falliscePerWorkout = [], fallisceAssegnazione = [] } = {}) {
  const inserimenti = { workouts: [], athlete_workouts: [] }
  const cancellati = []
  let nW = 0, nA = 0
  const supabase = {
    from: vi.fn((tabella) => ({
      insert: vi.fn((riga) => {
        inserimenti[tabella]?.push(riga)
        const i = tabella === 'workouts' ? nW++ : 0
        const j = tabella === 'athlete_workouts' ? nA++ : 0
        const errore = (tabella === 'workouts' && falliscePerWorkout.includes(i)) || (tabella === 'athlete_workouts' && fallisceAssegnazione.includes(j))
        return { select: () => ({ single: () => Promise.resolve(
          errore ? { data: null, error: { message: 'boom' } } : { data: { id: `${tabella}-${inserimenti[tabella].length}` }, error: null }) }) }
      }),
      delete: () => ({ eq: (c, id) => { cancellati.push({ tabella, id }); return Promise.resolve({ error: null }) } }),
      select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
    })),
    functions: { invoke: vi.fn(() => Promise.resolve({ data: null, error: null })) },
  }
  return { supabase, inserimenti, cancellati }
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
  it('tre voci: tre workouts, tre assegnazioni, UNA notifica (la prima data, con tutte le righe)', async () => {
    const { supabase, inserimenti } = finto()
    const r = await assegnaSettimana(supabase, 'a1', [voce(0), voce(2), voce(4)])
    expect(r).toEqual({ creati: 3, errori: [], rimaste: [] })
    expect(inserimenti.workouts).toHaveLength(3)
    expect(inserimenti.athlete_workouts).toHaveLength(3)
    expect(inserimenti.athlete_workouts[0]).toMatchObject({ athlete_id: 'a1', status: 'pending', completed_date: '2026-12-14' })
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(1)
    expect(supabase.functions.invoke).toHaveBeenCalledWith('send-reminders', { body: {
      mode: 'immediate', record_id: 'athlete_workouts-1',
      record_ids: ['athlete_workouts-1', 'athlete_workouts-2', 'athlete_workouts-3'],
    } })
    expect(inserimenti.workouts[0].title).toMatch(/^Forza/)
    expect(inserimenti.workouts[0].sections.durataStimata).toBeDefined()
  })
  it('un insert che fallisce non ferma gli altri', async () => {
    const { supabase, inserimenti } = finto({ falliscePerWorkout: [1] })
    const r = await assegnaSettimana(supabase, 'a1', [voce(0), voce(1), voce(2)])
    expect(r.creati).toBe(2)
    expect(r.errori).toHaveLength(1)
    expect(inserimenti.athlete_workouts).toHaveLength(2)
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(1)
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
  it('assegnazione fallita: il workout orfano si cancella', async () => {
    const { supabase, cancellati } = finto({ fallisceAssegnazione: [0] })
    const r = await assegnaSettimana(supabase, 'a1', [voce(0)])
    expect(r.errori).toHaveLength(1)
    expect(cancellati).toEqual([{ tabella: 'workouts', id: 'workouts-1' }])
    expect(supabase.functions.invoke).not.toHaveBeenCalled()
  })
  it('workout orfano che non si cancella: l\'errore lo dice', async () => {
    const { supabase } = finto({ fallisceAssegnazione: [0] })
    const da = supabase.from.getMockImplementation()
    supabase.from.mockImplementation((t) => ({ ...da(t), delete: () => ({ eq: () => Promise.resolve({ error: { message: 'rete' } }) }) }))
    const r = await assegnaSettimana(supabase, 'a1', [voce(0)])
    expect(r.errori[0]).toMatch(/senza assegnazione non si è potuto togliere/)
  })
  it('l\'insert dell\'assegnazione che lancia: il workout creato si cancella lo stesso', async () => {
    const { supabase, cancellati } = finto()
    const da = supabase.from.getMockImplementation()
    supabase.from.mockImplementation((t) => (t === 'athlete_workouts'
      ? { insert: () => { throw new Error('rete') } } : da(t)))
    const r = await assegnaSettimana(supabase, 'a1', [voce(0)])
    expect(r.errori).toHaveLength(1)
    expect(cancellati).toEqual([{ tabella: 'workouts', id: 'workouts-1' }])
  })
  it('ritentare dopo un fallimento parziale rimanda solo la voce fallita', async () => {
    const v = [voce(0), voce(1), voce(2)]
    salvaBozza('a1', { daLunedi: '2026-12-14', voci: v, fatte: ['x'], scartate: [], troncate: 1 })
    const a = finto({ falliscePerWorkout: [1] })
    const r1 = await assegnaSettimana(a.supabase, 'a1', v)
    expect(r1.rimaste).toEqual([v[1]])
    expect(leggiBozza('a1')).toEqual({ daLunedi: '2026-12-14', voci: [v[1]], fatte: ['x'], scartate: [], troncate: 1 })
    const b = finto()
    const r2 = await assegnaSettimana(b.supabase, 'a1', leggiBozza('a1').voci)
    expect(r2).toEqual({ creati: 1, errori: [], rimaste: [] })
    expect(b.inserimenti.workouts).toHaveLength(1)
    expect(b.supabase.functions.invoke).toHaveBeenCalledTimes(1)
    expect(leggiBozza('a1')).toBeNull()
  })
})
