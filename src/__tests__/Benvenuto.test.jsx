import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Capacitor } from '@capacitor/core'
// La landing vera vuole IntersectionObserver, che jsdom non ha; del login e della
// pagina ponte qui basta sapere dove si arriva.
vi.mock('../pages/Landing', () => ({ default: () => <p>LANDING</p> }))
vi.mock('../pages/Login', () => ({ default: () => <p>LOGIN</p> }))
vi.mock('../pages/Invito', () => ({ default: () => <p>INVITO</p> }))

// Il benvenuto della prima apertura (10/12/2026, src/lib/benvenuto.js): prima
// del login, solo nell'app nativa, una volta per dispositivo, mai da un deep link.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({ athletes: [], staff: [], invitation_codes: [], athlete_workouts: [], notifications: [] }))
  f.sessione = null
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: f.sessione } }))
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

const { CHIAVE_BENVENUTO } = await import('../lib/benvenuto')
const App = (await import('../App')).default

let nativo
beforeEach(() => {
  window.history.pushState({}, '', '/')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  localStorage.clear()
  finto.sessione = null
  nativo = vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
})
afterEach(() => {
  globalThis.funzioniSpente = undefined
  nativo.mockRestore()
  vi.unstubAllEnvs()
})

const benvenuto = () => screen.queryByRole('heading', { name: /allenati con un piano/i })

describe('Il benvenuto della prima apertura', () => {
  it('app nativa, prima volta, registrazione aperta: il benvenuto; «Iniziamo» porta a «Crea il tuo account» e lascia il segno', async () => {
    const utente = userEvent.setup()
    render(<App />)
    expect(await screen.findByRole('heading', { name: /allenati con un piano/i })).toBeInTheDocument()
    expect(screen.getByText('Hai un coach? Lo colleghi quando vuoi.')).toBeInTheDocument()
    await utente.click(screen.getByRole('button', { name: /iniziamo/i }))
    expect(await screen.findByRole('heading', { name: 'Crea il tuo account' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/registrati')
    // Niente secondo benvenuto: il passo è già quello dell'account.
    expect(screen.queryByRole('button', { name: /iniziamo/i })).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(CHIAVE_BENVENUTO))).toBe(true)
  })

  it('app nativa, prima volta, registrazione chiusa: «Iniziamo» porta al login di sempre', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    const utente = userEvent.setup()
    render(<App />)
    await utente.click(await screen.findByRole('button', { name: /iniziamo/i }))
    expect(await screen.findByText('LOGIN')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
    expect(JSON.parse(localStorage.getItem(CHIAVE_BENVENUTO))).toBe(true)
  })

  it('interruttore lento: i puntini su «Iniziamo», poi «Crea il tuo account» appena risponde', async () => {
    const utente = userEvent.setup()
    render(<App />)
    const bottone = await screen.findByRole('button', { name: /iniziamo/i })
    globalThis.funzioniLente = 800 // il finto non tiene cache: anche la lettura del tocco è lenta
    await utente.click(bottone)
    expect(screen.getByRole('button', { name: /iniziamo/i })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: /iniziamo/i })).toBeDisabled()
    expect(localStorage.getItem(CHIAVE_BENVENUTO)).toBeNull()
    expect(await screen.findByRole('heading', { name: 'Crea il tuo account' }, { timeout: 2500 })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(CHIAVE_BENVENUTO))).toBe(true)
  })

  it('interruttore che non risponde: dopo 3 secondi al login di sempre', async () => {
    const utente = userEvent.setup()
    render(<App />)
    const bottone = await screen.findByRole('button', { name: /iniziamo/i })
    globalThis.funzioniLente = 10000
    await utente.click(bottone)
    expect(screen.getByRole('button', { name: /iniziamo/i })).toHaveAttribute('aria-busy', 'true')
    // Prima dei 3 secondi si aspetta ancora…
    await new Promise((r) => setTimeout(r, 2000))
    expect(screen.queryByText('LOGIN')).not.toBeInTheDocument()
    // …poi il login.
    expect(await screen.findByText('LOGIN', {}, { timeout: 2500 })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  }, 10000)

  it('la volta dopo (segno già scritto): dritto al login', async () => {
    localStorage.setItem(CHIAVE_BENVENUTO, 'true')
    render(<App />)
    expect(await screen.findByText('LOGIN')).toBeInTheDocument()
    expect(benvenuto()).not.toBeInTheDocument()
  })

  it('sul sito: la landing, niente benvenuto e niente segno', async () => {
    nativo.mockReturnValue(false)
    render(<App />)
    expect(await screen.findByText('LANDING')).toBeInTheDocument()
    expect(benvenuto()).not.toBeInTheDocument()
    expect(localStorage.getItem(CHIAVE_BENVENUTO)).toBeNull()
  })

  it.each([
    ['un invito nella query', '/?invite=ABCD1234', 'LOGIN'],
    ['il ritorno di un login nell\'hash', '/#error=access_denied', 'LOGIN'],
    ['il link d\'invito', '/invito/ABCD1234', 'INVITO'],
    ['il login aperto da un link', '/login?invite=ABCD1234', 'LOGIN'],
  ])('un deep link (%s) salta il benvenuto, e non lascia il segno', async (_, indirizzo, pagina) => {
    window.history.pushState({}, '', indirizzo)
    render(<App />)
    expect(await screen.findByText(pagina)).toBeInTheDocument()
    expect(benvenuto()).not.toBeInTheDocument()
    expect(localStorage.getItem(CHIAVE_BENVENUTO)).toBeNull()
  })

  it('chi entra sul telefono (anche da un link) non lo vedrà più, nemmeno dopo essere uscito', async () => {
    finto.sessione = { user: { id: 'u5', email: 'sara@esempio.invalid', user_metadata: { role: 'athlete', consenso: { versione: 1 } } } }
    render(<App />)
    await vi.waitFor(() => expect(JSON.parse(localStorage.getItem(CHIAVE_BENVENUTO))).toBe(true))
    expect(benvenuto()).not.toBeInTheDocument()
  })

  it('ambiente di prova (sempre una sessione): il benvenuto prima del consenso, finché manca il segno', async () => {
    vi.stubEnv('VITE_DEMO', '1')
    nativo.mockReturnValue(false)
    finto.sessione = { user: { id: 'u6', email: 'lia@esempio.invalid', user_metadata: {} } }
    const utente = userEvent.setup()
    render(<App />)
    expect(await screen.findByRole('heading', { name: /allenati con un piano/i })).toBeInTheDocument()
    await utente.click(screen.getByRole('button', { name: /iniziamo/i }))
    expect(await screen.findByRole('button', { name: 'Accetto ed entra' })).toBeInTheDocument()
    expect(benvenuto()).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(CHIAVE_BENVENUTO))).toBe(true)
  })
})
