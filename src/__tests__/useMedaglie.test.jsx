import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

// useMedaglie: non deve mostrare le medaglie di un atleta sulla pagina di un
// altro, e non deve riscaricare tutta la storia a ogni ritorno in Home.

vi.mock('../useFunzione', () => ({ useFunzione: () => true }))
const leggi = vi.fn()
vi.mock('../lib/medaglieDati', () => ({ leggiDatiMedaglie: (...a) => leggi(...a) }))
vi.mock('../lib/medaglie', () => ({ calcolaMedaglie: ({ workouts }) => workouts }))

const { useMedaglie, _azzeraMemoriaMedaglie } = await import('../useMedaglie')

beforeEach(() => { leggi.mockReset(); _azzeraMemoriaMedaglie() })

describe('useMedaglie', () => {
  it('cambiando atleta non mostra mai le medaglie del precedente', async () => {
    let sblocca
    leggi.mockImplementation((id) => id === 'A'
      ? Promise.resolve({ workouts: ['di A'], giorniComeStai: [] })
      : new Promise(r => { sblocca = () => r({ workouts: ['di B'], giorniComeStai: [] }) }))
    const { result, rerender } = renderHook(({ id }) => useMedaglie(id), { initialProps: { id: 'A' } })
    await waitFor(() => expect(result.current).toEqual(['di A']))
    rerender({ id: 'B' })
    expect(result.current).toBeNull()
    await waitFor(() => expect(typeof sblocca).toBe("function"))
    expect(result.current).toBeNull()
    sblocca()
    await waitFor(() => expect(result.current).toEqual(['di B']))
  })
  it('lettura di B fallita: resta null, non A', async () => {
    leggi.mockImplementation((id) => Promise.resolve(id === 'A' ? { workouts: ['di A'], giorniComeStai: [] } : null))
    const { result, rerender } = renderHook(({ id }) => useMedaglie(id), { initialProps: { id: 'A' } })
    await waitFor(() => expect(result.current).toEqual(['di A']))
    rerender({ id: 'B' })
    await new Promise(r => setTimeout(r, 20))
    expect(result.current).toBeNull()
  })
  it('un secondo montaggio subito dopo non riscarica la storia', async () => {
    leggi.mockResolvedValue({ workouts: ['x'], giorniComeStai: [] })
    const primo = renderHook(() => useMedaglie('A'))
    await waitFor(() => expect(primo.result.current).toEqual(['x']))
    primo.unmount()
    const secondo = renderHook(() => useMedaglie('A'))
    expect(secondo.result.current).toEqual(['x'])
    await new Promise(r => setTimeout(r, 20))
    expect(leggi).toHaveBeenCalledTimes(1)
  })
})
