import { describe, it, expect, vi } from 'vitest'

// La lettura dei dati delle medaglie: se la tabella non c'è o la rete cade,
// le medaglie devono restare calcolabili (lista vuota), mai un errore.

let erroreSu = []
let codice = '42P01'
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    come_stai: [{ giorno: '2026-12-01' }, { giorno: '2026-12-02' }],
    athlete_workouts: [{ status: 'completed', completed_date: '2026-12-01', notes: null, lezione_id: null, workouts: { sections: {} } }],
  }), { erroreSu: () => erroreSu, codiceErrore: () => codice })
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const { leggiGiorniComeStai } = await import('../comeStai')
const { leggiDatiMedaglie } = await import('../medaglieDati')

describe('leggiGiorniComeStai', () => {
  it('torna i giorni', async () => {
    erroreSu = []
    expect(await leggiGiorniComeStai('a1')).toEqual(['2026-12-01', '2026-12-02'])
  })
  it('tabella assente: []', async () => {
    erroreSu = ['come_stai']
    expect(await leggiGiorniComeStai('a1')).toEqual([])
  })
})

describe('leggiDatiMedaglie', () => {
  it('workout e giorni insieme', async () => {
    erroreSu = []
    const d = await leggiDatiMedaglie('a1')
    expect(d.workouts).toHaveLength(1)
    expect(d.giorniComeStai).toHaveLength(2)
  })
  it('lettura fallita dei workout: null (non si sa), non zero medaglie', async () => {
    erroreSu = ['athlete_workouts']
    expect(await leggiDatiMedaglie('a1')).toBeNull()
  })
})

describe('lettura dei giorni fallita per la rete', () => {
  it('leggiGiorniComeStai: null (non si sa), non []', async () => {
    erroreSu = ['come_stai']; codice = 'NETWORK'
    expect(await leggiGiorniComeStai('a1')).toBeNull()
    codice = '42P01'
  })
  it('leggiDatiMedaglie: null, così un Check-in già preso non torna «nuovo» dopo', async () => {
    erroreSu = ['come_stai']; codice = 'NETWORK'
    expect(await leggiDatiMedaglie('a1')).toBeNull()
    codice = '42P01'
  })
})
