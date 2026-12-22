import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

// La pillola «Sfida» in Home (22/12/2026): lo stesso workout può essere una sfida
// lunedì e un allenamento qualunque giovedì, quindi conta anche il giorno.

const acceso = vi.hoisted(() => ({ si: true }))
vi.mock('../../useFunzione', () => ({ useFunzione: () => acceso.si }))
vi.mock('../teamDb', () => ({
  leggiTeamAtleta: vi.fn(async () => ({ team: [
    { id: 't1', nome: 'Doppia', stato: 'dentro', chiuso_il: null },
    { id: 't2', nome: 'Invito', stato: 'invitato', chiuso_il: null },
    { id: 't3', nome: 'Archiviato', stato: 'invitato', chiuso_il: '2026-12-01' },
  ] })),
  leggiSfide: vi.fn(async () => ({ sfide: [
    { id: 's1', workout_id: 'w1', data: '2026-12-22', chiusa_il: null },
    { id: 's2', workout_id: 'w1', data: '2026-12-15', chiusa_il: '2026-12-16' },
  ] })),
}))
const { leggiTeamAtleta } = await import('../teamDb')
const { sfidaDi, useSfideAtleta } = await import('../../useSfideAtleta')

beforeEach(() => { vi.clearAllMocks(); acceso.si = true })

describe('useSfideAtleta', () => {
  it('inviti dei team aperti e sfide in corso, col loro team', async () => {
    const { result } = renderHook(() => useSfideAtleta('u1'))
    await waitFor(() => expect(result.current.pronto).toBe(true))
    expect(result.current.inviti.map(t => t.id)).toEqual(['t2'])
    expect(result.current.aperte.map(s => [s.id, s.gruppo.nome])).toEqual([['s1', 'Doppia']])
    expect(sfidaDi(result.current.aperte, 'w1', '2026-12-22')?.id).toBe('s1')
    expect(sfidaDi(result.current.aperte, 'w1', '2026-12-24')).toBeUndefined()
  })

  it('con l\'interruttore spento, o senza utente, non legge niente', async () => {
    acceso.si = false
    renderHook(() => useSfideAtleta('u1'))
    acceso.si = true
    renderHook(() => useSfideAtleta(null))
    await new Promise(r => setTimeout(r, 20))
    expect(leggiTeamAtleta).not.toHaveBeenCalled()
  })
})
