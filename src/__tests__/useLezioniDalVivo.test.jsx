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
    expect(finto.supabase.channel).toHaveBeenCalledWith(expect.stringMatching(/^centro_lezioni_c1_/))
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

  // Come realtime-js: lo stesso nome ridà lo stesso canale, e `.on` dopo `subscribe` lancia.
  // Su desktop HomeCentro e SettimanaCentro stanno insieme sullo stesso centro.
  it('due schermate sullo stesso centro non si pestano i piedi', () => {
    const registro = new Map()
    finto.supabase.channel.mockImplementation((nome) => {
      if (!registro.has(nome)) {
        const c = { sottoscritto: false }
        c.on = vi.fn(() => { if (c.sottoscritto) throw new Error('cannot add postgres_changes callbacks after subscribe()'); return c })
        c.subscribe = vi.fn(() => { c.sottoscritto = true; return c })
        registro.set(nome, c)
      }
      return registro.get(nome)
    })
    const a = vi.fn(); const b = vi.fn()
    expect(() => {
      renderHook(() => useLezioniDalVivo('c1', a))
      renderHook(() => useLezioniDalVivo('c1', b))
    }).not.toThrow()
    expect(registro.size).toBe(2)
  })

  it('se il canale non si apre la schermata non si rompe', () => {
    finto.supabase.channel.mockImplementation(() => { throw new Error('realtime giù') })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => renderHook(() => useLezioniDalVivo('c1', vi.fn()))).not.toThrow()
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('removeChannel che rifiuta non lascia errori non gestiti', async () => {
    finto.supabase.channel.mockImplementation(() => finto.supabase.__canale ?? { on() { return this }, subscribe() { return this } })
    finto.supabase.removeChannel.mockImplementation(() => Promise.reject(new Error('no')))
    const { unmount } = renderHook(() => useLezioniDalVivo('c1', vi.fn()))
    expect(() => unmount()).not.toThrow()
    await Promise.resolve()
  })
})
