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

/** Email sconosciuta -> «Ho un codice invito» -> passo 2 con l'email in mano. */
async function arrivaAlPasso2() {
  const utente = userEvent.setup()
  montaPagina(<Login />)
  await utente.click(screen.getByRole('button', { name: /Continua con email/i }))
  await utente.type(screen.getByLabelText('Email'), 'nuovo@esempio.it')
  await utente.type(screen.getByLabelText('Password'), 'sbagliata')
  await utente.click(screen.getByRole('button', { name: 'Continua' }))
  await utente.click(await screen.findByRole('button', { name: /Ho un codice invito/i }))
  return utente
}

describe('Registrazione aperta: il passo 2 senza codice', () => {
  it('«Non ho un codice» porta avanti, e signUp parte senza inviteCode', async () => {
    const utente = await arrivaAlPasso2()
    await utente.click(await screen.findByRole('button', { name: /Non ho un codice/i }))

    expect(screen.queryByRole('dialog', { name: /Non ho un codice/i })).not.toBeInTheDocument()
    await utente.type(screen.getByLabelText(/password/i), 'password-lunga')
    await utente.click(screen.getByRole('button', { name: 'Crea il profilo' }))

    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalledTimes(1))
    const { options } = finto.supabase.auth.signUp.mock.calls[0][0]
    expect(options.emailRedirectTo).not.toContain('inviteCode')
  })

  it('senza email nota porta ai modi per entrare, con Google senza codice', async () => {
    const utente = userEvent.setup()
    montaPagina(<Login />, { percorso: '/login?error=unauthorized', rotta: '/login' })
    await utente.click(await screen.findByRole('button', { name: /Non ho un codice/i }))

    await utente.click(screen.getByRole('button', { name: /Continua con Google/i }))
    await waitFor(() => expect(finto.supabase.auth.signInWithOAuth).toHaveBeenCalled())
    expect(finto.supabase.auth.signInWithOAuth.mock.calls[0][0].options.redirectTo).not.toContain('inviteCode')
  })

  it('un codice rimasto sul dispositivo non finisce nel redirect', async () => {
    localStorage.setItem('pushfit_invite_code', '7KQ2M4XB')
    const utente = await arrivaAlPasso2()
    await utente.click(await screen.findByRole('button', { name: /Non ho un codice/i }))
    await utente.type(screen.getByLabelText(/password/i), 'password-lunga')
    await utente.click(screen.getByRole('button', { name: 'Crea il profilo' }))
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalled())
    expect(finto.supabase.auth.signUp.mock.calls[0][0].options.emailRedirectTo).not.toContain('inviteCode')
  })

  it('🔴 scegliere «Non ho un codice» toglie il codice rimasto sul dispositivo', async () => {
    localStorage.setItem('pushfit_invite_code', '7KQ2M4XB')
    const utente = await arrivaAlPasso2()
    await utente.click(await screen.findByRole('button', { name: /Non ho un codice/i }))
    expect(localStorage.getItem('pushfit_invite_code')).toBeNull()
  })

  it('con ?invite= il flusso col codice resta, e il codice arriva a emailRedirectTo', async () => {
    globalThis.__codiciFinti = [{ code: '7KQ2M4XB' }]
    const utente = userEvent.setup()
    montaPagina(<Login />, { percorso: '/login?invite=7KQ2M4XB', rotta: '/login' })
    expect(await screen.findByText(/Invito valido/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Non ho un codice/i })).not.toBeInTheDocument()
    await utente.click(screen.getByRole('button', { name: /Continua con email/i }))
    await utente.type(screen.getByLabelText('Email'), 'nuovo@esempio.it')
    await utente.type(screen.getByLabelText('Password'), 'sbagliata')
    await utente.click(screen.getByRole('button', { name: 'Continua' }))
    await utente.click(await screen.findByRole('button', { name: /Ho un codice invito/i }))
    await utente.type(await screen.findByLabelText(/password/i), 'password-lunga')
    await utente.click(screen.getByRole('button', { name: 'Crea il profilo' }))
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalled())
    expect(finto.supabase.auth.signUp.mock.calls[0][0].options.emailRedirectTo).toContain('inviteCode=7KQ2M4XB')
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
    expect(await screen.findByText(/oppure entrare senza/i)).toBeInTheDocument()
    expect(screen.queryByText(/Ti servirà il/i)).not.toBeInTheDocument()
    unmount()
    globalThis.funzioniSpente = ['registrazione_aperta']
    montaPagina(<Login />)
    expect(await screen.findByText(/Ti servirà il/i)).toBeInTheDocument()
  })

  it('interruttore spento: «Non ho un codice» apre il foglio, e senza codice si viene respinti', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    const utente = await arrivaAlPasso2()
    await utente.click(await screen.findByRole('button', { name: /Non ho un codice/i }))
    expect(await screen.findByRole('dialog', { name: /Non ho un codice/i })).toBeInTheDocument()
  })
})
