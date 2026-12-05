import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { montaPagina } from '../../test/montaPagina'
import Login from '../Login'

// Il link d'invito del centro (piano 4, Task 3): è lo stesso `/invito/<codice>`
// dei coach. Il login non lo trova fra i codici dei coach, chiede al centro
// (`info_invito_centro`) e mostra di chi è l'invito.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({
    invitation_codes: [],
    'rpc:info_invito_centro': globalThis.__infoCentro ?? [],
  }))
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: null } }))
  f.supabase.auth.onAuthStateChange = v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } }))
  return f
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn(), close: vi.fn(() => Promise.resolve()) } }))
vi.mock('@capacitor-community/apple-sign-in', () => ({ SignInWithApple: { authorize: vi.fn() } }))

beforeEach(() => {
  globalThis.__infoCentro = []
  localStorage.clear()
  vi.clearAllMocks()
})

const apri = () => montaPagina(<Login />, { percorso: '/login?invite=ABCD2345', rotta: '/login' })

describe('Il link del centro', () => {
  it('un invito valido del centro: la card dice il centro, il codice va al cancello', async () => {
    globalThis.__infoCentro = [{ centro: 'CrossFit Demo', valido: true }]
    apri()
    expect(await screen.findByText(/CrossFit Demo ti ha/)).toBeInTheDocument()
    expect(localStorage.getItem('pushfit_invite_code')).toBe('ABCD2345')
  })

  it('un invito del centro già usato: lo dice, col nome del centro', async () => {
    globalThis.__infoCentro = [{ centro: 'CrossFit Demo', valido: false }]
    apri()
    expect(await screen.findByText('Questo invito è già stato usato.')).toBeInTheDocument()
    expect(screen.getByText(/Chiedi a CrossFit Demo un link nuovo/)).toBeInTheDocument()
    expect(localStorage.getItem('pushfit_invite_code')).toBeNull()
  })

  it('senza rete il link del centro non sembra un codice sbagliato', async () => {
    globalThis.__infoCentro = { error: { message: 'Failed to fetch' } }
    apri()
    expect(await screen.findByText('Non riusciamo a verificare il codice.')).toBeInTheDocument()
    expect(screen.queryByText(/non è valido, o è già stato usato/i)).toBeNull()
  })

  it('né del coach né del centro: l\'avviso di sempre', async () => {
    apri()
    expect(await screen.findByText(/non è valido, o è già stato usato/i)).toBeInTheDocument()
  })
})

describe('Il link del centro con l\'app già dentro', () => {
  it('con una sessione e ?invite= va a «Vuoi entrare in …?», non alla Home', async () => {
    const { Routes, Route, useLocation } = await import('react-router-dom')
    function Dove() { const l = useLocation(); return <p>{`qui ${l.pathname}`}</p> }
    finto.supabase.auth.getSession.mockImplementation(() => Promise.resolve({ data: { session: { user: { id: 'u1' } } } }))
    montaPagina(<Routes><Route path="/login" element={<Login />} /><Route path="*" element={<Dove />} /></Routes>,
      { percorso: '/login?invite=ABCD2345', rotta: '*' })
    expect(await screen.findByText('qui /entra-centro/ABCD2345')).toBeInTheDocument()
    finto.supabase.auth.getSession.mockImplementation(() => Promise.resolve({ data: { session: null } }))
  })

  it('con una sessione il codice NON va al cancello: «Non ora» deve valere', async () => {
    const { Routes, Route, useLocation } = await import('react-router-dom')
    function Dove() { const l = useLocation(); return <p>{`qui ${l.pathname}`}</p> }
    globalThis.__infoCentro = [{ centro: 'CrossFit Demo', valido: true }]
    finto.supabase.auth.getSession.mockImplementation(() => Promise.resolve({ data: { session: { user: { id: 'u1' } } } }))
    montaPagina(<Routes><Route path="/login" element={<Login />} /><Route path="*" element={<Dove />} /></Routes>,
      { percorso: '/login?invite=ABCD2345', rotta: '*' })
    expect(await screen.findByText('qui /entra-centro/ABCD2345')).toBeInTheDocument()
    await new Promise(r => setTimeout(r, 50))
    expect(localStorage.getItem('pushfit_invite_code')).toBeNull()
    finto.supabase.auth.getSession.mockImplementation(() => Promise.resolve({ data: { session: null } }))
  })

  it('sessione annunciata due volte: si entra una volta, e «indietro» non ripropone la domanda', async () => {
    const { MemoryRouter, Routes, Route, useLocation, useNavigate } = await import('react-router-dom')
    const { render } = await import('@testing-library/react')
    function Dove() {
      const l = useLocation(); const nav = useNavigate()
      return <><p>{`qui ${l.pathname}`}</p><button onClick={() => nav(-1)}>indietro</button></>
    }
    const sessione = { user: { id: 'u1' } }
    finto.supabase.auth.getSession.mockImplementation(() => Promise.resolve({ data: { session: sessione } }))
    finto.supabase.auth.onAuthStateChange.mockImplementation((cb) => {
      Promise.resolve().then(() => cb('INITIAL_SESSION', sessione))
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    render(<MemoryRouter initialEntries={['/prima', '/login?invite=ABCD2345']} initialIndex={1}>
      <Routes><Route path="/login" element={<Login />} /><Route path="*" element={<Dove />} /></Routes>
    </MemoryRouter>)
    expect(await screen.findByText('qui /entra-centro/ABCD2345')).toBeInTheDocument()
    await new Promise(r => setTimeout(r, 50))
    const userEvent = (await import('@testing-library/user-event')).default
    await userEvent.click(screen.getByRole('button', { name: 'indietro' }))
    expect(await screen.findByText('qui /prima')).toBeInTheDocument()
    finto.supabase.auth.getSession.mockImplementation(() => Promise.resolve({ data: { session: null } }))
    finto.supabase.auth.onAuthStateChange.mockImplementation(() => ({ data: { subscription: { unsubscribe: vi.fn() } } }))
  })
})
