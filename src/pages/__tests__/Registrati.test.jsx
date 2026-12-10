import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// La registrazione guidata dal sito e dall'app (10/12/2026): benvenuto →
// «Crea il tuo account» / «Bentornato» → dentro. L'autenticazione è quella del
// login (src/lib/accessoAzioni.js): qui si guarda che arrivino le stesse chiamate.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({}), { erroreSu: () => [] })
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: null } }))
  f.supabase.auth.onAuthStateChange = v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } }))
  f.supabase.auth.signInWithPassword = v.fn(() => Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } }))
  f.supabase.auth.signUp = v.fn(() => Promise.resolve({ data: { user: { identities: [{}] }, session: null }, error: null }))
  f.supabase.auth.signInWithOAuth = v.fn(() => Promise.resolve({ data: { url: null }, error: null }))
  f.supabase.auth.resetPasswordForEmail = v.fn(() => Promise.resolve({ error: null }))
  return f
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn(), close: vi.fn(() => Promise.resolve()) } }))
vi.mock('@capacitor-community/apple-sign-in', () => ({ SignInWithApple: { authorize: vi.fn() } }))
vi.mock('../../lib/captcha', async (originale) => ({ ...(await originale()), conCaptcha: (chiamata) => chiamata({}) }))
vi.mock('../../lib/alert', () => ({ mostraAlert: vi.fn(), mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const Registrati = (await import('../Registrati')).default
const { mostraAlert } = await import('../../lib/alert')
const { CHIAVE_BENVENUTO } = await import('../../lib/benvenuto')

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.clearAllMocks()
  finto.supabase.auth.signInWithPassword.mockImplementation(() => Promise.resolve({ data: {}, error: { message: 'Invalid login credentials' } }))
  finto.supabase.auth.signUp.mockImplementation(() => Promise.resolve({ data: { user: { identities: [{}] }, session: null }, error: null }))
})
afterEach(() => { globalThis.funzioniSpente = undefined })

function monta(percorso = '/registrati') {
  return render(
    <MemoryRouter initialEntries={[percorso]}>
      <Routes>
        <Route path="/registrati" element={<Registrati />} />
        <Route path="/login" element={<p>LOGIN</p>} />
        <Route path="/" element={<p>DENTRO</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

// Il codice d'invito come lo lascia il login quando lo verifica ADESSO (link o a mano).
const codiceDiOggi = (codice) => {
  localStorage.setItem('pushfit_invite_code', codice)
  sessionStorage.setItem('pushfit_invito_sessione', codice)
}

const titolo = (nome) => screen.findByRole('heading', { name: nome })

async function alPassoAccount(utente) {
  monta()
  await utente.click(await screen.findByRole('button', { name: /iniziamo/i }))
  await titolo('Crea il tuo account')
}

describe('/registrati', () => {
  it('registrazione chiusa: il login di sempre (col codice)', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    monta()
    expect(await screen.findByText('LOGIN')).toBeInTheDocument()
  })

  it('sul telefono: prima il benvenuto, poi «Crea il tuo account»; il benvenuto resta segnato come visto', async () => {
    const utente = userEvent.setup()
    await alPassoAccount(utente)
    expect(screen.getByRole('tab', { name: 'Nuovo account' })).toHaveAttribute('aria-selected', 'true')
    expect(JSON.parse(localStorage.getItem(CHIAVE_BENVENUTO))).toBe(true)
    // Indietro torna al benvenuto.
    await utente.click(screen.getByRole('button', { name: 'Indietro' }))
    expect(await screen.findByRole('button', { name: /iniziamo/i })).toBeInTheDocument()
  })

  it('«Hai già un account? Accedi» apre il passo su «Ho già un account»', async () => {
    const utente = userEvent.setup()
    monta()
    await utente.click(await screen.findByRole('button', { name: 'Accedi' }))
    await titolo('Bentornato')
    expect(screen.getByRole('tab', { name: 'Ho già un account' })).toHaveAttribute('aria-selected', 'true')
  })

  it('dall\'app (?passo=account): dritto al passo dell\'account', async () => {
    monta('/registrati?passo=account')
    await titolo('Crea il tuo account')
    expect(screen.queryByRole('button', { name: /iniziamo/i })).not.toBeInTheDocument()
  })

  it('il selettore scambia titolo e riga sotto la password NELLO STESSO POSTO (niente salti)', async () => {
    const utente = userEvent.setup()
    await alPassoAccount(utente)
    const aiuto = screen.getByText('Almeno 6 caratteri.')
    const dimenticata = screen.getByText('Password dimenticata?')
    // Tutte e due ci sono sempre, nella stessa cella: si vede solo quella del modo.
    expect(aiuto.closest('.grid')).toBe(dimenticata.closest('.grid'))
    expect(dimenticata.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Password dimenticata?' })).not.toBeInTheDocument()
    await utente.click(screen.getByRole('tab', { name: 'Ho già un account' }))
    await titolo('Bentornato')
    expect(aiuto.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Password dimenticata?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Accedi' })).toBeInTheDocument()
  })

  it('Nuovo account: signUp con l\'email, il codice d\'invito nel ritorno, poi «Controlla la mail» e «Ho confermato, entra»', async () => {
    codiceDiOggi('COACH123')
    const utente = userEvent.setup()
    await alPassoAccount(utente)
    await utente.type(screen.getByLabelText('Email'), 'nuova@esempio.it')
    await utente.type(screen.getByLabelText('Password'), 'corta')
    await utente.click(screen.getByRole('button', { name: 'Crea account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('almeno 6 caratteri')
    expect(finto.supabase.auth.signUp).not.toHaveBeenCalled()
    await utente.type(screen.getByLabelText('Password'), '-lunga')
    await utente.click(screen.getByRole('button', { name: 'Crea account' }))
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalledTimes(1))
    const arg = finto.supabase.auth.signUp.mock.calls[0][0]
    expect(arg).toMatchObject({ email: 'nuova@esempio.it', password: 'corta-lunga' })
    expect(arg.options.emailRedirectTo).toContain('inviteCode=COACH123')
    expect(mostraAlert).toHaveBeenCalledWith(expect.objectContaining({ title: 'Controlla la mail' }))
    // Confermata la mail, si entra con la stessa password.
    finto.supabase.auth.signInWithPassword.mockImplementation(() => Promise.resolve({ data: {}, error: null }))
    await utente.click(await screen.findByRole('button', { name: 'Ho confermato, entra' }))
    expect(await screen.findByText('DENTRO')).toBeInTheDocument()
  })

  it('Nuovo account con la sessione subito (conferma spenta): dentro', async () => {
    finto.supabase.auth.signUp.mockImplementation(() => Promise.resolve({ data: { user: { identities: [{}] }, session: { user: {} } }, error: null }))
    const utente = userEvent.setup()
    await alPassoAccount(utente)
    await utente.type(screen.getByLabelText('Email'), 'nuova@esempio.it')
    await utente.type(screen.getByLabelText('Password'), 'password-lunga')
    await utente.click(screen.getByRole('button', { name: 'Crea account' }))
    expect(await screen.findByText('DENTRO')).toBeInTheDocument()
  })

  it('Nuovo account con un\'email già registrata: passa ad «Accedi» e lo dice', async () => {
    finto.supabase.auth.signUp.mockImplementation(() => Promise.resolve({ data: { user: { identities: [] } }, error: null }))
    const utente = userEvent.setup()
    await alPassoAccount(utente)
    await utente.type(screen.getByLabelText('Email'), 'gia@esempio.it')
    await utente.type(screen.getByLabelText('Password'), 'password-lunga')
    await utente.click(screen.getByRole('button', { name: 'Crea account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('ha già un account')
    expect(screen.getByRole('tab', { name: 'Ho già un account' })).toHaveAttribute('aria-selected', 'true')
  })

  it('Ho già un account: signInWithPassword; credenziali sbagliate lo dicono, giuste portano dentro', async () => {
    const utente = userEvent.setup()
    monta()
    await utente.click(await screen.findByRole('button', { name: 'Accedi' }))
    await utente.type(screen.getByLabelText('Email'), 'sara@esempio.it')
    await utente.type(screen.getByLabelText('Password'), 'sbagliata')
    await utente.click(screen.getByRole('button', { name: 'Accedi' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email o password non corrette')
    finto.supabase.auth.signInWithPassword.mockImplementation(() => Promise.resolve({ data: {}, error: null }))
    await utente.click(screen.getByRole('button', { name: 'Accedi' }))
    expect(await screen.findByText('DENTRO')).toBeInTheDocument()
    expect(finto.supabase.auth.signInWithPassword).toHaveBeenLastCalledWith(expect.objectContaining({ email: 'sara@esempio.it' }))
  })

  it('«Password dimenticata?»: la mail di reset del login, solo con un\'email scritta', async () => {
    const utente = userEvent.setup()
    monta('/registrati?passo=account&modo=accedi')
    await titolo('Bentornato')
    await utente.click(screen.getByRole('button', { name: 'Password dimenticata?' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Scrivi qui sopra la tua email')
    expect(finto.supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled()
    await utente.type(screen.getByLabelText('Email'), 'sara@esempio.it')
    await utente.click(screen.getByRole('button', { name: 'Password dimenticata?' }))
    await waitFor(() => expect(finto.supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('sara@esempio.it', expect.any(Object)))
  })

  it('Google: signInWithOAuth col codice d\'invito nel ritorno; niente Apple fuori dall\'iPhone', async () => {
    codiceDiOggi('COACH123')
    const utente = userEvent.setup()
    await alPassoAccount(utente)
    expect(screen.queryByRole('button', { name: /Apple/ })).not.toBeInTheDocument()
    await utente.click(screen.getByRole('button', { name: /Continua con Google/ }))
    await waitFor(() => expect(finto.supabase.auth.signInWithOAuth).toHaveBeenCalledTimes(1))
    expect(finto.supabase.auth.signInWithOAuth.mock.calls[0][0].options.redirectTo).toContain('inviteCode=COACH123')
  })

  it('🔴 un codice rimasto da un\'altra volta non vale: tolto dal dispositivo, signUp senza codice', async () => {
    localStorage.setItem('pushfit_invite_code', 'VECCHIO1')
    const utente = userEvent.setup()
    await alPassoAccount(utente)
    expect(localStorage.getItem('pushfit_invite_code')).toBeNull()
    await utente.type(screen.getByLabelText('Email'), 'nuova@esempio.it')
    await utente.type(screen.getByLabelText('Password'), 'password-lunga')
    await utente.click(screen.getByRole('button', { name: 'Crea account' }))
    await waitFor(() => expect(finto.supabase.auth.signUp).toHaveBeenCalledTimes(1))
    expect(finto.supabase.auth.signUp.mock.calls[0][0].options.emailRedirectTo).not.toContain('inviteCode')
  })

  it('con una sessione già aperta: dentro', async () => {
    finto.supabase.auth.getSession.mockImplementationOnce(() => Promise.resolve({ data: { session: { user: { id: 'u1' } } } }))
    monta()
    expect(await screen.findByText('DENTRO')).toBeInTheDocument()
  })
})
