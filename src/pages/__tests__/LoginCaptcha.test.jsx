import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'
import Login from '../Login'
import { azzeraCaptcha, riceviMessaggio, MESSAGGIO_CAPTCHA } from '../../lib/captcha'

// Perché questi test esistono
// ────────────────────────────
// Quando il CAPTCHA sarà acceso in Supabase (dopo la 1.2.8), ogni accesso con
// password, registrazione e «Password dimenticata» senza token valido verrà
// rifiutato. Questi test controllano che il token arrivi davvero nelle
// chiamate, che non si riusi, e che senza widget il login non resti appeso.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase({ invitation_codes: [{ code: '7KQ2M4XB' }] })
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: null } }))
  f.supabase.auth.onAuthStateChange = v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } }))
  f.supabase.auth.signInWithPassword = v.fn(() => Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } }))
  f.supabase.auth.signUp = v.fn(() => Promise.resolve({ data: { user: { id: 'n1', identities: [{ id: 'i' }] }, session: null }, error: null }))
  f.supabase.auth.resetPasswordForEmail = v.fn(() => Promise.resolve({ data: {}, error: null }))
  f.supabase.auth.signInWithIdToken = v.fn(() => Promise.resolve({ data: {}, error: null }))
  return f
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn(), close: vi.fn(() => Promise.resolve()) } }))
vi.mock('@capacitor-community/apple-sign-in', () => ({
  SignInWithApple: { authorize: vi.fn(() => Promise.resolve({ response: { identityToken: 'token.di.apple', givenName: null, familyName: null } })) },
}))

const daPushfit = (data) => ({ origin: 'https://pushfit.it', data: { fonte: 'pushfit-captcha', ...data } })
const arrivaToken = (t) => act(() => riceviMessaggio(daPushfit({ tipo: 'token', token: t })))

async function apriEmail(utente) {
  montaPagina(<Login />)
  await utente.click(screen.getByRole('button', { name: /Continua con email/i }))
  await utente.type(screen.getByLabelText('Email'), 'marco.riva@gmail.com')
}

beforeEach(() => {
  azzeraCaptcha()
  localStorage.clear()
  vi.clearAllMocks()
})
afterEach(() => vi.useRealTimers())

describe('il token nelle chiamate del login', () => {
  it("l'accesso con email manda il token", async () => {
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.type(screen.getByLabelText('Password'), 'segreta')
    arrivaToken('tok1')
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(finto.supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'marco.riva@gmail.com', password: 'segreta', options: { captchaToken: 'tok1' },
    }))
  })

  it('«Password dimenticata» manda il token insieme al redirect', async () => {
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.click(screen.getByRole('button', { name: /Password dimenticata/i }))
    arrivaToken('tok1')
    await utente.click(screen.getByRole('button', { name: /Invia il link/i }))
    await waitFor(() => expect(finto.supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(
      'marco.riva@gmail.com', { redirectTo: expect.any(String), captchaToken: 'tok1' },
    ))
  })

  it('la registrazione manda il token e tiene il redirect con il codice', async () => {
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.type(screen.getByLabelText('Password'), 'sbagliata')
    arrivaToken('tok1')
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await utente.click(await screen.findByRole('button', { name: /Ho un codice invito/i }))
    await utente.type(screen.getByLabelText('Codice invito'), '7KQ2M4XB')
    await utente.clear(await screen.findByLabelText('Scegli una password'))
    await utente.type(screen.getByLabelText('Scegli una password'), 'nuova-password')
    arrivaToken('tok2')
    await utente.click(screen.getByRole('button', { name: /Crea il profilo/i }))
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalled())
    const { options } = finto.supabase.auth.signUp.mock.calls[0][0]
    expect(options.captchaToken).toBe('tok2')
    expect(options.emailRedirectTo).toContain('inviteCode=7KQ2M4XB')
  })

  it('un token non si usa due volte', async () => {
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.type(screen.getByLabelText('Password'), 'segreta')
    arrivaToken('tok1')
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(finto.supabase.auth.signInWithPassword).toHaveBeenCalledTimes(1))
    arrivaToken('tok3')
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(finto.supabase.auth.signInWithPassword).toHaveBeenCalledTimes(2))
    expect(finto.supabase.auth.signInWithPassword.mock.calls[1][0].options).toEqual({ captchaToken: 'tok3' })
  })

  it('senza widget, dopo 4 secondi entra lo stesso senza token', async () => {
    const utente = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await apriEmail(utente)
    await utente.type(screen.getByLabelText('Password'), 'segreta')
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await act(async () => { vi.advanceTimersByTime(4000) })
    await waitFor(() => expect(finto.supabase.auth.signInWithPassword).toHaveBeenCalled())
    expect(finto.supabase.auth.signInWithPassword.mock.calls[0][0].options).toEqual({})
  })

  // Supabase controlla il captcha anche su /token con grant_type=id_token, cioè
  // Sign in with Apple. Google passa da un redirect e non lo richiede.
  it('anche Sign in with Apple manda il token', async () => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' }
    try {
      const utente = userEvent.setup()
      montaPagina(<Login />)
      arrivaToken('tokA')
      await utente.click(await screen.findByRole('button', { name: /Continua con Apple/i }))
      await waitFor(() => expect(finto.supabase.auth.signInWithIdToken).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'apple', options: { captchaToken: 'tokA' } }),
      ))
    } finally {
      delete window.Capacitor
    }
  })

  it("anche con Apple l'errore del captcha si spiega in italiano", async () => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' }
    try {
      finto.supabase.auth.signInWithIdToken.mockResolvedValueOnce({ data: {}, error: { message: 'captcha protection: request disallowed (no captcha response)' } })
      const utente = userEvent.setup()
      montaPagina(<Login />)
      arrivaToken('tokA')
      await utente.click(await screen.findByRole('button', { name: /Continua con Apple/i }))
      expect(await screen.findByText(MESSAGGIO_CAPTCHA)).toBeInTheDocument()
    } finally {
      delete window.Capacitor
    }
  })

  it("l'errore del captcha si spiega in italiano", async () => {
    const utente = userEvent.setup()
    finto.supabase.auth.signInWithPassword.mockResolvedValueOnce({ data: {}, error: { message: 'captcha verification process failed' } })
    await apriEmail(utente)
    await utente.type(screen.getByLabelText('Password'), 'segreta')
    arrivaToken('tok1')
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    expect(await screen.findByText('Verifica non riuscita')).toBeInTheDocument()
    expect(screen.getByText(MESSAGGIO_CAPTCHA)).toBeInTheDocument()
  })
})

// La riga di prova «captcha: …» serve solo alla prova sul telefono: sul sito,
// pubblicato prima della prova, non deve vederla nessuno.
describe('la riga di prova del captcha', () => {
  it('sul sito non si vede', () => {
    montaPagina(<Login />)
    expect(screen.queryByText(/captcha:/)).toBeNull()
  })
  it("nell'app si vede", () => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' }
    try {
      montaPagina(<Login />)
      expect(screen.getByText(/captcha:/)).toBeInTheDocument()
    } finally {
      delete window.Capacitor
    }
  })
})
