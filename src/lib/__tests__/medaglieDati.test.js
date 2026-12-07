import { describe, it, expect, vi } from 'vitest'

// La lettura dei dati delle medaglie: se la tabella non c'è o la rete cade,
// le medaglie devono restare calcolabili (lista vuota), mai un errore.

let erroreSu = []
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    come_stai: [{ giorno: '2026-12-01' }, { giorno: '2026-12-02' }],
    athlete_workouts: [{ status: 'completed', completed_date: '2026-12-01', notes: null, lezione_id: null, workouts: { sections: {} } }],
  }), { erroreSu: () => erroreSu, codiceErrore: '42P01' })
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
