import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'
import Login from '../Login'

// Registrazione aperta (09/12/2026, Task 4): con l'interruttore
// `registrazione_aperta` acceso, al passo 2 «Non ho un codice» porta avanti
// senza codice invece di aprire il foglio d'aiuto. Spento: la pagina di oggi.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({ invitation_codes: globalThis.__codiciFinti ?? [] }), { erroreSu: () => [] })
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: null } }))
  f.supabase.auth.onAuthStateChange = v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } }))
  f.supabase.auth.signInWithPassword = v.fn(() => Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } }))
  f.supabase.auth.signUp = v.fn(() => Promise.resolve({ data: {}, error: null }))
  f.supabase.auth.signInWithOAuth = v.fn(() => Promise.resolve({ data: { url: null }, error: null }))
  return f
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn(), close: vi.fn(() => Promise.resolve()) } }))
vi.mock('@capacitor-community/apple-sign-in', () => ({ SignInWithApple: { authorize: vi.fn() } }))
vi.mock('../../lib/captcha', async (originale) => ({ ...(await originale()), conCaptcha: (chiamata) => chiamata({}) }))

beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); globalThis.__codiciFinti = [] })
afterEach(() => { globalThis.funzioniSpente = [] })

/** Passo 1: email e password, poi «Continua». */
async function provaAdEntrare(password = 'password-lunga', opzioni) {
  const utente = userEvent.setup()
  montaPagina(<Login />, opzioni)
  await utente.click(await screen.findByRole('button', { name: /Continua con email/i }))
  await utente.type(screen.getByLabelText('Email'), 'nuovo@esempio.it')
  await utente.type(screen.getByLabelText('Password'), password)
  await utente.click(screen.getByRole('button', { name: 'Continua' }))
  return utente
}

describe('Registrazione aperta: il profilo nuovo nasce da solo (14/12/2026)', () => {
  it('email sconosciuta: signUp parte da solo, senza codice, e si arriva a «Controlla la mail»', async () => {
    await provaAdEntrare()
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalledTimes(1))
    const { email, password, options } = finto.supabase.auth.signUp.mock.calls[0][0]
    expect(email).toBe('nuovo@esempio.it')
    expect(password).toBe('password-lunga')
    expect(options.emailRedirectTo).not.toContain('inviteCode')
    expect(await screen.findByText(/Il profilo è creato/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Ho confermato, entra/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /codice invito/i })).not.toBeInTheDocument()
  })

  it('email già registrata: è la password sbagliata, niente mail e niente codice', async () => {
    finto.supabase.auth.signUp.mockResolvedValueOnce({ data: { user: { identities: [] }, session: null }, error: null })
    await provaAdEntrare()
    expect(await screen.findByText('La password non è giusta.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Password dimenticata' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Ho un codice invito/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/Il profilo è creato/i)).not.toBeInTheDocument()
  })

  it('con la sessione subito (conferma spenta) si entra', async () => {
    finto.supabase.auth.signUp.mockResolvedValueOnce({ data: { user: { identities: [{}] }, session: { user: {} } }, error: null })
    await provaAdEntrare()
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalledTimes(1))
    expect(screen.queryByText(/La password non è giusta/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Il profilo è creato/i)).not.toBeInTheDocument()
  })

  it('password sotto i 6 caratteri: non si crea niente, e lo si dice', async () => {
    await provaAdEntrare('corta')
    expect(await screen.findByText(/almeno 6 caratteri/i)).toBeInTheDocument()
    expect(finto.supabase.auth.signUp).not.toHaveBeenCalled()
  })

  it('un codice rimasto sul dispositivo non finisce nel redirect', async () => {
    localStorage.setItem('pushfit_invite_code', '7KQ2M4XB')
    await provaAdEntrare()
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalled())
    expect(finto.supabase.auth.signUp.mock.calls[0][0].options.emailRedirectTo).not.toContain('inviteCode')
  })

  it('con ?invite= il codice verificato arriva a emailRedirectTo', async () => {
    globalThis.__codiciFinti = [{ code: '7KQ2M4XB' }]
    await provaAdEntrare('password-lunga', { percorso: '/login?invite=7KQ2M4XB', rotta: '/login' })
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalled())
    expect(finto.supabase.auth.signUp.mock.calls[0][0].options.emailRedirectTo).toContain('inviteCode=7KQ2M4XB')
  })

  it('a registrazione chiusa non si crea niente: resta il percorso col codice', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    await provaAdEntrare()
    expect(await screen.findByRole('button', { name: /Ho un codice invito/i })).toBeInTheDocument()
    expect(finto.supabase.auth.signUp).not.toHaveBeenCalled()
  })
})

describe('Registrazione aperta: il passo 2 senza codice', () => {
  it('senza email nota porta ai modi per entrare, con Google senza codice', async () => {
    const utente = userEvent.setup()
    montaPagina(<Login />, { percorso: '/login?error=unauthorized', rotta: '/login' })
    await utente.click(await screen.findByRole('button', { name: /Non ho un codice/i }))

    await utente.click(screen.getByRole('button', { name: /Continua con Google/i }))
    await waitFor(() => expect(finto.supabase.auth.signInWithOAuth).toHaveBeenCalled())
    expect(finto.supabase.auth.signInWithOAuth.mock.calls[0][0].options.redirectTo).not.toContain('inviteCode')
  })

  it('?serve=invito: «Non ho un codice» riporta ai modi di rientrare con lo stesso accesso', async () => {
    localStorage.setItem('pushfit_invito_atteso', JSON.stringify({ email: 'marco@gmail.com', provider: 'google' }))
    const utente = userEvent.setup()
    montaPagina(<Login />, { percorso: '/login?serve=invito', rotta: '/login' })
    await utente.click(await screen.findByRole('button', { name: /Non ho un codice/i }))
    expect(screen.getByText(/Rientra con lo stesso accesso/i)).toBeInTheDocument()
    expect(screen.getByText(/marco@gmail\.com/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continua con Google/i })).toBeInTheDocument()
  })

  it('la nota del benvenuto: con l\'interruttore acceso il codice è un\'opzione, spento è quella di oggi', async () => {
    const { unmount } = montaPagina(<Login />)
    expect(await screen.findByText(/Lo inserisci dopo, quando sei dentro/i)).toBeInTheDocument()
    expect(screen.queryByText(/Ti servirà il/i)).not.toBeInTheDocument()
    unmount()
    globalThis.funzioniSpente = ['registrazione_aperta']
    montaPagina(<Login />)
    expect(await screen.findByText(/Ti servirà il/i)).toBeInTheDocument()
  })

  it('interruttore spento: «Non ho un codice» apre il foglio, e senza codice si viene respinti', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    const utente = await provaAdEntrare()
    await utente.click(await screen.findByRole('button', { name: /Ho un codice invito/i }))
    await utente.click(await screen.findByRole('button', { name: /Non ho un codice/i }))
    expect(await screen.findByRole('dialog', { name: /Non ho un codice/i })).toBeInTheDocument()
  })
})
