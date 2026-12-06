import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// `pronto` di useDispositivi (06/12/2026): «Collega il tuo orologio» decide
// una volta sola, quindi non deve mai vedere pronto=true con uno stato ancora
// da leggere — sarebbe una schermata che compare e sparisce, o che manca.

const ctrl = await vi.hoisted(async () => ({
  stato: { valore: [] }, atleti: { valore: [] },
  salute: { fn: () => Promise.resolve(false) },
  funzione: { valore: null },
  lento: { attivo: false },
}))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  return fintoSupabase(() => ({ 'rpc:stato_garmin': ctrl.stato.valore, athletes: ctrl.atleti.valore }))
})
// La riga in `athletes` dello staff può arrivare DOPO tutto il resto: è il caso
// che una lettura istantanea nasconderebbe.
const lenta = () => {
  const c = { select: () => c, eq: () => c, is: () => c, maybeSingle: () => c,
    then: (ok, ko) => new Promise(r => setTimeout(() => r({ data: { id: 'u1' }, error: null }), 30)).then(ok, ko) }
  return c
}
vi.mock('../supabaseClient', () => ({
  supabase: new Proxy(finto.supabase, {
    get: (t, k) => (k === 'from' ? (tab) => (tab === 'athletes' && ctrl.lento.attivo ? lenta() : t.from(tab)) : t[k]),
  }),
}))
vi.mock('../useFunzione', () => ({ useFunzione: () => ctrl.funzione.valore }))
vi.mock('../lib/saluteAllenamenti', () => ({
  saluteDisponibile: () => ctrl.salute.fn(),
  chiediPermessoSalute: vi.fn(),
}))
vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn() } }))

const { useDispositivi } = await import('../useDispositivi')

const avvia = ({ role = 'athlete' } = {}) => {
  const storia = []
  const r = renderHook(() => {
    const d = useDispositivi({ user: { id: 'u1' }, role, percorso: '/', riceviEsito: false, setAlertInfo: () => {}, setConfirmInfo: () => {} })
    storia.push({ pronto: d.pronto, garmin: d.garmin.disponibile })
    return d
  }, { wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter> })
  return { ...r, storia }
}

beforeEach(() => {
  localStorage.clear()
  ctrl.stato.valore = []
  ctrl.atleti.valore = []
  ctrl.salute.fn = () => Promise.resolve(false)
  ctrl.funzione.valore = null
  ctrl.lento.attivo = false
})

describe('useDispositivi · pronto', () => {
  it('atleta: pronto solo dopo aver letto Garmin, mai prima', async () => {
    const { result, storia } = avvia()
    expect(result.current.pronto).toBe(false)
    await waitFor(() => expect(result.current.pronto).toBe(true))
    expect(result.current.garmin.disponibile).toBe(true)
    expect(storia.some(s => s.pronto && !s.garmin)).toBe(false)
  })

  it('staff con profilo atleta: aspetta il profilo e poi stato_garmin', async () => {
    ctrl.lento.attivo = true
    const { result, storia } = avvia({ role: 'coach' })
    await waitFor(() => expect(result.current.pronto).toBe(true))
    expect(result.current.garmin.disponibile).toBe(true)
    expect(storia.some(s => s.pronto && !s.garmin)).toBe(false)
  })

  it('staff senza profilo: pronto, senza Garmin', async () => {
    const { result } = avvia({ role: 'coach' })
    await waitFor(() => expect(result.current.pronto).toBe(true))
    expect(result.current.garmin.disponibile).toBe(false)
  })

  it('con Salute aspetta l\'interruttore Apple Watch', async () => {
    ctrl.salute.fn = () => Promise.resolve(true)
    const { result, rerender } = avvia()
    await act(async () => { await new Promise(r => setTimeout(r, 20)) })
    expect(result.current.pronto).toBe(false)
    ctrl.funzione.valore = true
    rerender()
    await waitFor(() => expect(result.current.pronto).toBe(true))
    expect(result.current.apple.visibile).toBe(true)
  })

  it('Salute che fallisce non blocca', async () => {
    ctrl.salute.fn = () => Promise.reject(new Error('plugin'))
    const { result } = avvia()
    await waitFor(() => expect(result.current.pronto).toBe(true))
  })

  it('chiudiFogli chiude il foglio aperto', async () => {
    const { result } = avvia()
    await waitFor(() => expect(result.current.pronto).toBe(true))
    act(() => { result.current.apriGarmin() })
    expect(result.current.fogli.props.children[0]).toBeTruthy()
    expect(result.current.foglioAperto).toBe(true)
    act(() => { result.current.chiudiFogli() })
    expect(result.current.fogli.props.children[0]).toBeFalsy()
    expect(result.current.foglioAperto).toBe(false)
  })
})
