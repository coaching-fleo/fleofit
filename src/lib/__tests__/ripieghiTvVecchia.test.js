// /tv-vecchia: i pezzi che i browser vecchi non hanno, e che Supabase e la TV usano.
import { describe, it, expect } from 'vitest'

describe('ripieghiTvVecchia', () => {
  it('rimette quello che manca', async () => {
    for (const k of ['AbortController', 'AbortSignal', 'TextEncoder', 'TextDecoder', 'ResizeObserver']) {
      delete window[k]
      delete globalThis[k]
    }
    await import('../ripieghiTvVecchia.js')
    expect(typeof window.AbortController).toBe('function')
    expect(typeof window.TextEncoder).toBe('function')
    expect(typeof window.TextDecoder).toBe('function')
    expect(typeof window.ResizeObserver).toBe('function')
    expect(typeof window.fetch).toBe('function')
  })
})
