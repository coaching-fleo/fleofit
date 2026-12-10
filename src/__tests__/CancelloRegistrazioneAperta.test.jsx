import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

// Il cancello con l'interruttore `registrazione_aperta` (spec 2026-12-09, §3):
// senza un codice buono non si esce più, si va all\'iscrizione. Spento, il
// cancello è quello di sempre (signOut + /login?serve=invito).

const stato = vi.hoisted(() => ({ riga: null, rpc: {} }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({
    athletes: stato.riga ? [stato.riga] : [],
    invitation_codes: [],
    athlete_workouts: [],
    notifications: [],
    ...stato.rpc,
  }))
  const utente = {
    id: 'u9', email: 'nuovo@fleofit.it',
    user_metadata: { role: 'athlete', consenso: { versione: 1, il: '2026-11-02T10:00:00.000Z' } },
  }
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: { user: utente } } }))
  f.supabase.auth.onAuthStateChange = v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } }))
  return f
})

vi.mock('../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))
// Una spia dentro il contesto: la Navbar sta sotto AuthContext.Provider.
vi.mock('../components/Navbar', async () => {
  const { useContext, useState, useEffect } = await import('react')
  // ⚠️ L'import di App va fatto dentro il componente: farlo qui sopra
  // aspetterebbe App, che a sua volta aspetta questo mock.
  const Dentro = ({ Contesto }) => {
    const ctx = useContext(Contesto)
    return <nav data-testid="sonda">{String(ctx?.codiceCoachInAttesa ?? null)}</nav>
  }
  return { default: () => {
    const [app, setApp] = useState(null)
    useEffect(() => { import('../App').then(setApp) }, [])
    return app ? <Dentro Contesto={app.AuthContext} /> : <nav data-testid="sonda">…</nav>
  } }
})

const App = (await import('../App')).default

beforeEach(() => {
  window.history.pushState({}, '', '/')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  localStorage.clear()
  stato.riga = null
  stato.rpc = {}
  finto.supabase.auth.signOut.mockClear()
})

describe('Il cancello con la registrazione aperta', () => {
  it('senza codice e senza profilo: niente signOut, si va all\'onboarding', async () => {
    render(<App />)
    expect(await screen.findByRole('progressbar', { name: /quanto manca/i })).toBeInTheDocument()
    expect(finto.supabase.auth.signOut).not.toHaveBeenCalled()
  })

  it('codice rifiutato: onboarding e avviso con il codice dentro', async () => {
    localStorage.setItem('pushfit_invite_code', 'SBAGLIATO1')
    stato.rpc = { 'rpc:codice_invito_coach': { valido: false }, 'rpc:riscatta_invito_centro': null }
    render(<App />)
    expect(await screen.findByRole('progressbar', { name: /quanto manca/i })).toBeInTheDocument()
    expect(await screen.findByText(/Il codice SBAGLIATO1 non è valido: puoi inserirlo più tardi dal profilo/)).toBeInTheDocument()
    expect(finto.supabase.auth.signOut).not.toHaveBeenCalled()
    expect(localStorage.getItem('pushfit_invite_code')).toBeNull()
  })

  it('con il profilo e un codice di un coach in attesa: lo tiene nel contesto', async () => {
    stato.riga = { id: 'u9', name: 'Luca', surname: 'Bianchi' }
    localStorage.setItem('pushfit_invite_code', 'COACH123')
    stato.rpc = { 'rpc:riscatta_invito_centro': null, 'rpc:codice_invito_coach': { valido: true, coach: 'Federico', coach_id: 'c1', attuali: [] } }
    render(<App />)
    await waitFor(() => expect(screen.getByTestId('sonda')).toHaveTextContent('COACH123'))
  })

  it('🔴 il codice tenuto per A non passa a B: sta in una chiave per utente, e B non lo riscatta', async () => {
    stato.riga = { id: 'u9', name: 'Luca', surname: 'Bianchi' }
    localStorage.setItem('pushfit_invite_code', 'COACH123')
    stato.rpc = { 'rpc:riscatta_invito_centro': null, 'rpc:codice_invito_coach': { valido: true, coach: 'Federico', coach_id: 'c1', attuali: [] } }
    const { unmount } = render(<App />)
    await waitFor(() => expect(screen.getByTestId('sonda')).toHaveTextContent('COACH123'))
    expect(localStorage.getItem('pushfit_invite_code')).toBeNull()
    expect(JSON.parse(localStorage.getItem('pushfit_codice_coach_u9'))).toBe('COACH123')
    unmount()
    // Arriva B, senza profilo, sullo stesso telefono (il localStorage resta).
    stato.riga = null
    finto.supabase.rpc.mockClear()
    render(<App />)
    expect(await screen.findByRole('progressbar', { name: /quanto manca/i })).toBeInTheDocument()
    expect(finto.supabase.rpc.mock.calls.filter(([n]) => n === 'riscatta_codice_invito')).toHaveLength(0)
  })

  it('con il profilo, un codice che dà errore di rete non si perde', async () => {
    stato.riga = { id: 'u9', name: 'Luca', surname: 'Bianchi' }
    localStorage.setItem('pushfit_invite_code', 'COACH123')
    stato.rpc = { 'rpc:riscatta_invito_centro': null, 'rpc:codice_invito_coach': { error: { code: '500' } } }
    render(<App />)
    await waitFor(() => expect(screen.getByTestId('sonda')).toHaveTextContent('COACH123'))
  })

  it('con il profilo, un codice di un centro appena usato non diventa un codice coach', async () => {
    stato.riga = { id: 'u9', name: 'Luca', surname: 'Bianchi' }
    localStorage.setItem('pushfit_invite_code', 'CENTRO12')
    stato.rpc = { 'rpc:riscatta_invito_centro': 'c1', 'rpc:codice_invito_coach': { error: { code: '500' } } }
    render(<App />)
    await waitFor(() => expect(screen.getByTestId('sonda')).toHaveTextContent('null'))
    expect(localStorage.getItem('pushfit_codice_coach_u9')).toBeNull()
  })

  describe('il testo del consenso (10/12/2026)', () => {
    // Questo utente ha già il consenso: qui glielo si toglie, e poi si rimette.
    const senzaConsenso = async (prova) => {
      const { data } = await finto.supabase.auth.getSession()
      const meta = data.session.user.user_metadata
      data.session.user.user_metadata = { role: 'athlete' }
      try { await prova() } finally { data.session.user.user_metadata = meta }
    }
    const paragrafo = async () => {
      await screen.findByRole('button', { name: 'Accetto ed entra' })
      return screen.getByText(/^Per seguirti,/).textContent
    }

    it('senza profilo e senza codice (sceglie lui): «PUSHFIT usa…»', () => senzaConsenso(async () => {
      const { NOME_APP } = await import('../lib/marchio')
      render(<App />)
      expect(await paragrafo()).toMatch(`Per seguirti, ${NOME_APP} usa`)
    }))

    it('senza profilo, con il codice di un coach in attesa: «il tuo coach usa…»', () => senzaConsenso(async () => {
      localStorage.setItem('pushfit_invite_code', 'COACH123')
      stato.rpc = { 'rpc:riscatta_invito_centro': null, 'rpc:codice_invito_coach': { valido: true, coach: 'Federico', coach_id: 'c1', attuali: [] } }
      render(<App />)
      expect(await paragrafo()).toMatch('Per seguirti, il tuo coach usa')
    }))
  })

  it('senza profilo, un codice non verificabile (errore) si tiene', async () => {
    localStorage.setItem('pushfit_invite_code', 'COACH123')
    stato.rpc = { 'rpc:riscatta_invito_centro': null, 'rpc:codice_invito_coach': { error: { code: '500' } } }
    render(<App />)
    expect(await screen.findByRole('progressbar', { name: /quanto manca/i })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('pushfit_codice_coach_u9'))).toBe('COACH123')
    expect(screen.queryByText(/non è valido/)).not.toBeInTheDocument()
  })

  it('🔴 atleta di tutti i giorni (profilo, ruolo, nessun codice): non aspetta l\'interruttore prima della Home (M1)', async () => {
    // L'interruttore risponde dopo 5 s: se il cancello lo aspettasse, la Navbar
    // (la sonda) non arriverebbe entro il secondo di waitFor.
    globalThis.funzioniLente = 5000
    stato.riga = { id: 'u9', name: 'Luca', surname: 'Bianchi' }
    render(<App />)
    await waitFor(() => expect(screen.getByTestId('sonda')).toHaveTextContent('null'), { timeout: 1500 })
  })

  it('con il profilo e nessun codice: il contesto non ha niente in attesa', async () => {
    stato.riga = { id: 'u9', name: 'Luca', surname: 'Bianchi' }
    render(<App />)
    await waitFor(() => expect(screen.getByTestId('sonda')).toHaveTextContent('null'))
  })
})

describe('Il cancello con la registrazione chiusa (come oggi)', () => {
  beforeEach(() => { globalThis.funzioniSpente = ['registrazione_aperta'] })

  it('senza codice e senza profilo: signOut e /login?serve=invito', async () => {
    const posizione = { href: '' }
    const originale = window.location
    Object.defineProperty(window, 'location', { configurable: true, value: { ...originale, search: '', pathname: '/', hash: '', get href() { return posizione.href }, set href(v) { posizione.href = v } } })
    try {
      render(<App />)
      await waitFor(() => expect(posizione.href).toBe('/login?serve=invito'))
      expect(finto.supabase.auth.signOut).toHaveBeenCalled()
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: originale })
    }
  })

  it('con il profilo e un codice di un coach: lo butta come prima', async () => {
    stato.riga = { id: 'u9', name: 'Luca', surname: 'Bianchi' }
    localStorage.setItem('pushfit_invite_code', 'COACH123')
    stato.rpc = { 'rpc:riscatta_invito_centro': null, 'rpc:codice_invito_coach': { valido: true, coach: 'Federico', coach_id: 'c1', attuali: [] } }
    render(<App />)
    await waitFor(() => expect(screen.getByTestId('sonda')).toHaveTextContent('null'))
    expect(localStorage.getItem('pushfit_invite_code')).toBeNull()
  })
})
