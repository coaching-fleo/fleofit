import { describe, it, expect, vi, beforeEach } from 'vitest'

// Le letture dell'atleta del centro (piano 3, Task 2): chi è (solo centro,
// centro + personal) e il workout vero delle sue righe di lezione.

const ctrl = await vi.hoisted(async () => ({ tabelle: {}, guasti: [], codice: undefined }))
const finti = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const crea = (codiceErrore) => fintoSupabase(() => ctrl.tabelle, { erroreSu: () => ctrl.guasti, codiceErrore })
  return { generico: crea(undefined), assente: crea('PGRST205'), vietato: crea('42501') }
})
const attivo = () => finti[ctrl.codice || 'generico']
vi.mock('../../supabaseClient', () => ({ supabase: {
  from: (t) => attivo().supabase.from(t),
  rpc: (...a) => attivo().supabase.rpc(...a),
  auth: { getUser: () => attivo().supabase.auth.getUser() },
} }))

const db = await import('../centroDb')

beforeEach(() => {
  ctrl.tabelle = {}
  ctrl.guasti = []
  ctrl.codice = undefined
  for (const f of Object.values(finti)) {
    f.chiamate.length = 0
    f.supabase.rpc.mockClear()
  }
})

describe('leggiCentroAtleta', () => {
  it('iscritto a un centro senza coach: solo centro, con lo stato dell\'abbonamento', async () => {
    ctrl.tabelle = { centro_membri: [
      { scadenza: null, centri: { id: 'c1', nome: 'CrossFit Torino' } },
      { scadenza: '2020-01-01', centri: { id: 'c2', nome: 'Box Vecchio' } },
    ], coach_atleti: [] }
    const r = await db.leggiCentroAtleta()
    expect(r.tipo).toBe('solo-centro')
    expect(r.centri).toEqual([
      { id: 'c1', nome: 'CrossFit Torino', scadenza: null, stato: 'attivo' },
      { id: 'c2', nome: 'Box Vecchio', scadenza: '2020-01-01', stato: 'sospeso' },
    ])
    expect(finti.generico.chiamateA('centro_membri', 'eq').map(c => c.args)).toEqual([['utente_id', 'u1'], ['ruolo', 'atleta']])
  })
  it('con un coach personal: entrambi', async () => {
    ctrl.tabelle = { centro_membri: [{ scadenza: null, centri: { id: 'c1', nome: 'X' } }], coach_atleti: [{ coach_id: 'k' }] }
    expect((await db.leggiCentroAtleta()).tipo).toBe('entrambi')
  })
  it('tabelle del centro assenti: si decide solo dal coach', async () => {
    ctrl.codice = 'assente'
    ctrl.guasti = ['centro_membri']
    ctrl.tabelle = { coach_atleti: [{ coach_id: 'k' }] }
    await expect(db.leggiCentroAtleta()).resolves.toEqual({ tipo: 'personal', centri: [] })
    ctrl.tabelle = { coach_atleti: [] }
    await expect(db.leggiCentroAtleta()).resolves.toEqual({ tipo: 'nessuno', centri: [] })
  })
})

describe('workoutLezioni', () => {
  it('senza id non chiama', async () => {
    const m = await db.workoutLezioni([])
    expect(m.size).toBe(0)
    expect(finti.generico.chiamateA('workouts')).toHaveLength(0)
  })
  it('una lettura sola, per id', async () => {
    ctrl.tabelle = { workouts: [{ id: 'w1', title: 'WOD' }, { id: 'w2', title: 'Hyrox' }] }
    const m = await db.workoutLezioni(['w1', 'w2', 'w1', null])
    expect(m.get('w2').title).toBe('Hyrox')
    expect(finti.generico.chiamateA('workouts', 'in')[0].args).toEqual(['id', ['w1', 'w2']])
  })
})
