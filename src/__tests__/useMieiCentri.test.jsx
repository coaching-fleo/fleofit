import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

// useMieiCentri: la lista salvata serve SOLO alla Home (niente lampeggio);
// Centro.jsx e gli altri aspettano la risposta del database, se no un coach
// appena aggiunto a un centro verrebbe rimandato in Libreria (revisione
// finale della Home del centro, 09/12/2026).

const stato = await vi.hoisted(async () => ({ accesa: true, letture: 0, risposta: [], role: 'coach' }))
vi.mock('../App', () => ({ useAuth: () => ({ user: { id: 'u1' }, role: stato.role }) }))
vi.mock('../useFunzione', () => ({ useFunzione: () => stato.accesa }))
vi.mock('../lib/centroDb', () => ({
  leggiMieiCentri: vi.fn(async () => { stato.letture++; return { centri: stato.risposta } }),
}))

const { useMieiCentri } = await import('../useMieiCentri')
const FIT = { id: 'c1', nome: 'FitCross', ruolo: 'titolare' }

beforeEach(() => {
  window.localStorage.clear()
  stato.accesa = true
  stato.letture = 0
  stato.risposta = [FIT]
})

describe('useMieiCentri', () => {
  it('di norma aspetta il database anche se c\'è una lista salvata', async () => {
    window.localStorage.setItem('pushfit_miei_centri_u1', JSON.stringify([]))
    const { result } = renderHook(() => useMieiCentri())
    expect(result.current).toBeNull()
    await waitFor(() => expect(result.current).toEqual([FIT]))
  })

  it('con daMemoria parte dalla lista salvata', () => {
    window.localStorage.setItem('pushfit_miei_centri_u1', JSON.stringify([FIT]))
    const { result } = renderHook(() => useMieiCentri({ daMemoria: true }))
    expect(result.current).toEqual([FIT])
  })

  it('salva la lista letta', async () => {
    renderHook(() => useMieiCentri())
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem('pushfit_miei_centri_u1'))).toEqual([FIT]))
  })

  it('con attivo: false non legge niente (gli atleti in Home)', async () => {
    const { result } = renderHook(() => useMieiCentri({ attivo: false }))
    await new Promise(r => setTimeout(r, 20))
    expect(stato.letture).toBe(0)
    expect(result.current).toEqual([])
  })

  it('con l\'interruttore spento svuota la lista salvata', async () => {
    stato.accesa = false
    window.localStorage.setItem('pushfit_miei_centri_u1', JSON.stringify([FIT]))
    renderHook(() => useMieiCentri({ daMemoria: true }))
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem('pushfit_miei_centri_u1'))).toEqual([]))
  })
})
