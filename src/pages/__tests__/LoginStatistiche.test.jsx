import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'
import Login from '../Login'
import { traccia, _attesaGoogle } from '../../lib/avvioStatistiche'

// Perché questi test esistono
// ────────────────────────────
// L'imbuto d'accesso (spec 2026-12-09-posthog §5.2 e §5.4) parte PRIMA del
// login e si vede solo da qui. Due cose non devono mai succedere: che un passo
// manchi o si ripeta (l'imbuto mente), e che dentro un evento finisca un'email,
// un codice invito, una password o il testo di un errore.

// `misuraAccesso` (ACCESSO_MISURATO): qui vero, salvo i test che lo spengono.
// L'attesa del ritorno da Google sta in memoria (avvioStatistiche.js): qui un gemello finto.
vi.mock('../../lib/avvioStatistiche', () => {
  let attesa = false
  return {
    traccia: vi.fn(),
    misuraAccesso: () => globalThis.__misuraAccesso ?? true,
    segnaAttesaGoogle: () => { attesa = true },
    togliAttesaGoogle: () => { attesa = false },
    consumaRitornoGoogle: () => { const r = attesa; attesa = false; return r && (globalThis.__misuraAccesso ?? true) },
    _attesaGoogle: (v) => { if (v !== undefined) attesa = v; return attesa },
  }
})

const ctrl = { accesso: null, registrazione: null }

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({ invitation_codes: globalThis.__codiciFinti ?? [{ code: '7KQ2M4XB' }] }))
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: null } }))
  f.supabase.auth.onAuthStateChange = v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } }))
  f.supabase.auth.signInWithIdToken = v.fn(() => Promise.resolve({ data: {}, error: null }))
  return f
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn(), close: vi.fn(() => Promise.resolve()) } }))
vi.mock('@capacitor-community/apple-sign-in', () => ({
  SignInWithApple: { authorize: vi.fn(() => Promise.resolve({ response: { identityToken: 'token.di.apple', givenName: null, familyName: null } })) },
}))
// Non è nemmeno un invito del centro: il codice è semplicemente sbagliato.
vi.mock('../../lib/centroDb', () => ({ infoInvito: vi.fn(() => Promise.resolve(null)) }))
// Il widget del captcha qui non c'è: niente attesa dei 4 secondi.
vi.mock('../../lib/captcha', async (originale) => ({ ...(await originale()), conCaptcha: (chiamata) => chiamata({}) }))

const EMAIL = 'marco.riva@gmail.com'
const PASSWORD = 'segretissima'
const CODICE = '7KQ2M4XB'

const passi = () => traccia.mock.calls.filter(([nome]) => nome === 'accesso').map(([, p]) => p)

async function apriEmail(utente) {
  montaPagina(<Login />)
  await utente.click(screen.getByRole('button', { name: /Continua con email/i }))
  await utente.type(screen.getByLabelText('Email'), EMAIL)
  await utente.type(screen.getByLabelText('Password'), PASSWORD)
}

beforeEach(() => {
  // Il percorso col codice c'è solo a registrazione chiusa: aperta, il profilo
  // nuovo nasce da solo al passo 1 (14/12/2026, LoginSenzaCodice.test.jsx).
  globalThis.funzioniSpente = ['registrazione_aperta']
  vi.clearAllMocks()
  globalThis.__codiciFinti = [{ code: CODICE }]
  localStorage.clear()
  sessionStorage.clear()
  _attesaGoogle(false)
  finto.supabase.auth.signInWithPassword = vi.fn(() => Promise.resolve({ data: { session: {} }, error: null }))
  finto.supabase.auth.getSession = vi.fn(() => Promise.resolve({ data: { session: null } }))
  finto.supabase.auth.signUp = vi.fn(() => Promise.resolve({ data: { user: { id: 'n1', identities: [{ id: 'i' }] }, session: {} }, error: null }))
})
afterEach(() => { delete window.Capacitor; delete globalThis.__misuraAccesso })

describe("l'imbuto dell'accesso", () => {
  it("all'apertura manda `aperto`, una volta sola", async () => {
    montaPagina(<Login />)
    await screen.findByRole('button', { name: /Continua con email/i })
    expect(passi().filter((p) => p.passo === 'aperto')).toHaveLength(1)
  })

  it('un codice valido manda `codice_inserito`', async () => {
    const utente = userEvent.setup()
    montaPagina(<Login />, { percorso: '/login?serve=invito', rotta: '/login' })
    await utente.type(await screen.findByLabelText('Codice invito'), CODICE)
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'codice_inserito' }))
    expect(passi().some((p) => p.passo === 'errore')).toBe(false)
  })

  it('un codice rifiutato manda `errore` con `codice_non_valido`, non `codice_inserito`', async () => {
    globalThis.__codiciFinti = []
    const utente = userEvent.setup()
    montaPagina(<Login />, { percorso: '/login?serve=invito', rotta: '/login' })
    await utente.type(await screen.findByLabelText('Codice invito'), 'ZZZZZZZZ')
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'errore', motivo: 'codice_non_valido' }))
    expect(passi().some((p) => p.passo === 'codice_inserito')).toBe(false)
  })

  it("l'accesso con email manda `entrato` con `metodo: email`, una volta", async () => {
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'entrato', metodo: 'email' }))
    expect(passi().filter((p) => p.passo === 'entrato')).toHaveLength(1)
  })

  it("Apple manda `entrato` con `metodo: apple`", async () => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' }
    const utente = userEvent.setup()
    montaPagina(<Login />)
    await utente.click(await screen.findByRole('button', { name: /Continua con Apple/i }))
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'entrato', metodo: 'apple' }))
  })

  it('la registrazione con sessione manda `entrato` con `metodo: registrazione`', async () => {
    const utente = userEvent.setup()
    montaPagina(<Login />)
    await utente.click(screen.getByRole('button', { name: /Continua con email/i }))
    await utente.type(screen.getByLabelText('Email'), EMAIL)
    await utente.type(screen.getByLabelText('Password'), 'sbagliata')
    finto.supabase.auth.signInWithPassword = vi.fn(() => Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } }))
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await utente.click(await screen.findByRole('button', { name: /Ho un codice invito/i }))
    await utente.type(screen.getByLabelText('Codice invito'), CODICE)
    await utente.clear(await screen.findByLabelText('Scegli una password'))
    await utente.type(screen.getByLabelText('Scegli una password'), PASSWORD)
    await utente.click(screen.getByRole('button', { name: /Crea il profilo/i }))
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'entrato', metodo: 'registrazione' }))
  })

  it("un errore del captcha manda `errore` con `motivo: captcha`, e non `entrato`", async () => {
    finto.supabase.auth.signInWithPassword = vi.fn(() => Promise.resolve({ data: {}, error: { message: 'captcha verification process failed' } }))
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'errore', motivo: 'captcha' }))
    expect(passi().some((p) => p.passo === 'entrato')).toBe(false)
  })

  it("un altro errore di Supabase manda `motivo: altro`", async () => {
    finto.supabase.auth.signInWithPassword = vi.fn(() => Promise.resolve({ data: {}, error: { message: 'User banned' } }))
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'errore', motivo: 'altro' }))
  })

  it('la password sbagliata manda `errore` con `motivo: altro`', async () => {
    finto.supabase.auth.signInWithPassword = vi.fn(() => Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } }))
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'errore', motivo: 'altro' }))
    expect(JSON.stringify(traccia.mock.calls)).not.toContain('Invalid')
  })

  it('Google: il ritorno con la sessione e l\'attesa manda `entrato` google, una volta, e toglie l\'attesa', async () => {
    _attesaGoogle(true)
    finto.supabase.auth.getSession = vi.fn(() => Promise.resolve({ data: { session: {} } }))
    montaPagina(<Login />)
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'entrato', metodo: 'google' }))
    expect(passi().filter((p) => p.passo === 'entrato')).toHaveLength(1)
    expect(_attesaGoogle()).toBe(false)
  })

  it('🔴 un segno di Google abbandonato non si somma a un accesso con email', async () => {
    _attesaGoogle(true)
    let sessioneAscoltata
    finto.supabase.auth.onAuthStateChange = vi.fn((cb) => { sessioneAscoltata = cb; return { data: { subscription: { unsubscribe: vi.fn() } } } })
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(passi()).toContainEqual({ passo: 'entrato', metodo: 'email' }))
    sessioneAscoltata('SIGNED_IN', {})
    expect(passi().filter((p) => p.passo === 'entrato')).toEqual([{ passo: 'entrato', metodo: 'email' }])
    finto.supabase.auth.onAuthStateChange = vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } }))
  })

  it('Google: senza il segno (già dentro) non manda `entrato`', async () => {
    finto.supabase.auth.getSession = vi.fn(() => Promise.resolve({ data: { session: {} } }))
    montaPagina(<Login />)
    await waitFor(() => expect(finto.supabase.auth.getSession).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 50))
    expect(passi().some((p) => p.passo === 'entrato')).toBe(false)
  })

  it('🔒 Google: toccando il bottone mette l\'attesa in memoria, e sul dispositivo non scrive niente', async () => {
    finto.supabase.auth.signInWithOAuth = vi.fn(() => Promise.resolve({ data: {}, error: null }))
    const utente = userEvent.setup()
    montaPagina(<Login />)
    await utente.click(await screen.findByRole('button', { name: /Continua con Google/i }))
    expect(_attesaGoogle()).toBe(true)
    expect(sessionStorage.length).toBe(0)
  })

  it('con l\'accesso non misurato (ACCESSO_MISURATO falso) il segno non si mette', async () => {
    globalThis.__misuraAccesso = false
    finto.supabase.auth.signInWithOAuth = vi.fn(() => Promise.resolve({ data: {}, error: null }))
    const utente = userEvent.setup()
    montaPagina(<Login />)
    await utente.click(await screen.findByRole('button', { name: /Continua con Google/i }))
    expect(finto.supabase.auth.signInWithOAuth).toHaveBeenCalled()
    expect(_attesaGoogle()).toBe(false)
  })

  it('🔴 nessun evento contiene email, codice, password o testo dell\'errore', async () => {
    finto.supabase.auth.signInWithPassword = vi.fn(() => Promise.resolve({ data: {}, error: { message: `User banned ${EMAIL}` } }))
    const utente = userEvent.setup()
    await apriEmail(utente)
    await utente.click(screen.getByRole('button', { name: /^Continua$/i }))
    await waitFor(() => expect(passi().some((p) => p.passo === 'errore')).toBe(true))
    const tutto = JSON.stringify(traccia.mock.calls)
    for (const segreto of [EMAIL, 'marco', PASSWORD, CODICE, 'banned']) expect(tutto).not.toContain(segreto)
  })
})
