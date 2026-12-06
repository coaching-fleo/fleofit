import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'

const st = vi.hoisted(() => ({ nativo: true, versione: '1.2.5', infoRifiuta: false, ascoltatore: null }))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => st.nativo, getPlatform: () => 'ios' },
  registerPlugin: () => new Proxy({}, { get: () => vi.fn(() => Promise.resolve({ value: null })) }),
}))
vi.mock('@capacitor/app', () => ({
  App: {
    getInfo: vi.fn(() => (st.infoRifiuta ? Promise.reject(new Error('no')) : Promise.resolve({ version: st.versione }))),
    addListener: vi.fn((nome, cb) => { st.ascoltatore = cb; return Promise.resolve({ remove: vi.fn() }) }),
  },
}))

import { useAggiornamento } from '../useAggiornamento'

const risposta = (corpo) => Promise.resolve({ ok: true, json: () => Promise.resolve(corpo) })

beforeEach(() => {
  st.nativo = true; st.versione = '1.2.5'; st.infoRifiuta = false; st.ascoltatore = null
  localStorage.clear()
})
afterEach(() => { vi.restoreAllMocks() })

describe('useAggiornamento', () => {
  it('web: non chiama fetch e resta niente', async () => {
    st.nativo = false
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(() => risposta({ minima: '9.0.0' }))
    const { result } = renderHook(() => useAggiornamento())
    await new Promise((r) => setTimeout(r, 20))
    expect(f).not.toHaveBeenCalled()
    expect(result.current.stato).toBe('niente')
  })

  it('nativo, 1.2.5 con minima 1.2.6 → blocco, file salvato', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => risposta({ minima: '1.2.6', consigliata: '1.2.6', messaggio: '' }))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(result.current.stato).toBe('blocco'))
    expect(JSON.parse(localStorage.getItem('pushfit_aggiornamento')).minima).toBe('1.2.6')
    expect(result.current.url).toBe('https://apps.apple.com/app/id6769451686')
  })

  it('rete giù usa l’ultimo file salvato', async () => {
    localStorage.setItem('pushfit_aggiornamento', JSON.stringify({ minima: '1.2.6', consigliata: '1.2.6', messaggio: 'vecchio' }))
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.reject(new Error('rete')))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(result.current.stato).toBe('blocco'))
    expect(result.current.messaggio).toBe('vecchio')
  })

  it('rete giù senza cache → niente', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.reject(new Error('rete')))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(f).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 20))
    expect(result.current.stato).toBe('niente')
  })

  it('risposta HTML con un file salvato che blocca → niente, file salvato tolto', async () => {
    localStorage.setItem('pushfit_aggiornamento', JSON.stringify({ minima: '9.0.0', consigliata: '9.0.0', messaggio: '' }))
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve({ ok: true, json: () => Promise.reject(new SyntaxError('html')) }))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(localStorage.getItem('pushfit_aggiornamento')).toBe(null))
    await waitFor(() => expect(result.current.stato).toBe('niente'))
  })

  it('file vuoto con un file salvato che blocca → niente (il blocco si spegne)', async () => {
    localStorage.setItem('pushfit_aggiornamento', JSON.stringify({ minima: '9.0.0', consigliata: '9.0.0', messaggio: '' }))
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => risposta({}))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(localStorage.getItem('pushfit_aggiornamento')).toBe(null))
    await waitFor(() => expect(result.current.stato).toBe('niente'))
  })

  it('404 con un file salvato che blocca → niente', async () => {
    localStorage.setItem('pushfit_aggiornamento', JSON.stringify({ minima: '9.0.0', consigliata: '9.0.0', messaggio: '' }))
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) }))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(localStorage.getItem('pushfit_aggiornamento')).toBe(null))
    await waitFor(() => expect(result.current.stato).toBe('niente'))
  })

  it('il file salvato decide subito, senza aspettare la rete', async () => {
    localStorage.setItem('pushfit_aggiornamento', JSON.stringify({ minima: '1.2.6', consigliata: '1.2.6', messaggio: '' }))
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise(() => {}))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(result.current.stato).toBe('blocco'))
  })

  it('un controllo vecchio che finisce dopo non copre quello nuovo', async () => {
    let finisciPrimo
    const f = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => new Promise((r) => { finisciPrimo = r }))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(st.ascoltatore).toBeTruthy())
    f.mockImplementation(() => risposta({ minima: '1.2.5' }))
    await act(async () => { st.ascoltatore({ isActive: true }) })
    await waitFor(() => expect(f).toHaveBeenCalledTimes(2))
    await act(async () => { finisciPrimo({ ok: true, json: () => Promise.resolve({ minima: '1.2.6' }) }) })
    await new Promise((r) => setTimeout(r, 20))
    expect(result.current.stato).toBe('niente')
  })

  it('getInfo che rifiuta → niente', async () => {
    st.infoRifiuta = true
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => risposta({ minima: '9.0.0' }))
    const { result } = renderHook(() => useAggiornamento())
    await new Promise((r) => setTimeout(r, 30))
    expect(result.current.stato).toBe('niente')
  })

  it('rientro in primo piano ricontrolla', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(() => risposta({ minima: '1.2.5' }))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(st.ascoltatore).toBeTruthy())
    expect(result.current.stato).toBe('niente')
    f.mockImplementation(() => risposta({ minima: '1.2.6' }))
    await act(async () => { st.ascoltatore({ isActive: true }) })
    await waitFor(() => expect(result.current.stato).toBe('blocco'))
  })

  it('chiudiBanner salva la consigliata e porta a niente', async () => {
    st.versione = '1.2.6'
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => risposta({ minima: '1.2.6', consigliata: '1.3.0', messaggio: '' }))
    const { result } = renderHook(() => useAggiornamento())
    await waitFor(() => expect(result.current.stato).toBe('banner'))
    act(() => result.current.chiudiBanner())
    expect(result.current.stato).toBe('niente')
    expect(JSON.parse(localStorage.getItem('pushfit_aggiornamento_visto'))).toBe('1.3.0')
  })
})
