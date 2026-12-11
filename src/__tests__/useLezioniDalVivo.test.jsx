import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// Le lezioni del centro si aggiornano da sole (Realtime): gli eventi ravvicinati
// diventano UNA rilettura, dopo 400 ms di silenzio.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  return fintoSupabase(() => ({}))
})
vi.mock('../supabaseClient', () => ({ supabase: finto.supabase }))

import { useLezioniDalVivo } from '../useLezioniDalVivo'

const gestoreEventi = () => finto.supabase.channel.mock.results[0].value.on.mock.calls[0][2]

describe('useLezioniDalVivo', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks() })
  afterEach(() => { vi.useRealTimers() })

  it('tre eventi in 100 ms: una sola rilettura dopo 400 ms', () => {
    const onCambio = vi.fn()
    renderHook(() => useLezioniDalVivo('c1', onCambio))
    expect(finto.supabase.channel).toHaveBeenCalledWith('centro_lezioni_c1')
    const { filter, table } = finto.supabase.channel.mock.results[0].value.on.mock.calls[0][1]
    expect(table).toBe('centro_lezioni')
    expect(filter).toBe('centro_id=eq.c1')
    const evento = gestoreEventi()
    act(() => { evento(); vi.advanceTimersByTime(50); evento(); vi.advanceTimersByTime(50); evento() })
    act(() => { vi.advanceTimersByTime(399) })
    expect(onCambio).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(1) })
    expect(onCambio).toHaveBeenCalledTimes(1)
  })

  it('allo smontaggio toglie il canale e annulla la rilettura in attesa', () => {
    const onCambio = vi.fn()
    const { unmount } = renderHook(() => useLezioniDalVivo('c1', onCambio))
    act(() => { gestoreEventi()() })
    unmount()
    expect(finto.supabase.removeChannel).toHaveBeenCalledTimes(1)
    act(() => { vi.advanceTimersByTime(1000) })
    expect(onCambio).not.toHaveBeenCalled()
  })

  it('senza centro non apre nessun canale', () => {
    renderHook(() => useLezioniDalVivo(null, vi.fn()))
    expect(finto.supabase.channel).not.toHaveBeenCalled()
  })
})
