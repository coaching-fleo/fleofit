import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina, UTENTE } from '../../test/montaPagina'
import { azzeraCaptcha, riceviMessaggio, MESSAGGIO_CAPTCHA } from '../../lib/captcha'

// Perché questo test esiste
// ─────────────────────────
// Il cambio password controlla la password attuale con `signInWithPassword`,
// che il CAPTCHA di Supabase protegge come il login. Senza il token, a
// protezione accesa, chiunque cambi la password si sentirebbe dire «La
// password attuale non è corretta» anche quando lo è.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({ athletes: [{ id: 'u1' }] }))
  f.supabase.auth.signInWithPassword = v.fn(() => Promise.resolve({ data: {}, error: null }))
  f.supabase.auth.updateUser = v.fn(() => Promise.resolve({ data: {}, error: null }))
  return f
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/push-notifications', () => ({
  PushNotifications: {
    checkPermissions: vi.fn(() => Promise.resolve({ receive: 'prompt' })),
    requestPermissions: vi.fn(() => Promise.resolve({ receive: 'granted' })),
    removeAllListeners: vi.fn(() => Promise.resolve()),
    addListener: vi.fn(() => Promise.resolve()),
    register: vi.fn(() => Promise.resolve()),
  },
}))
vi.mock('@capacitor-community/fcm', () => ({ FCM: { getToken: vi.fn(() => Promise.resolve({ token: 't' })) } }))
vi.mock('@capacitor/app', () => ({ App: { getInfo: vi.fn(() => Promise.resolve({ version: '1.1.0', build: '4' })) } }))
vi.mock('@capacitor/filesystem', () => ({ Filesystem: { writeFile: vi.fn() }, Directory: {}, Encoding: {} }))
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }))

const Settings = (await import('../Settings')).default

const arrivaToken = (t) => act(() => riceviMessaggio({ origin: 'https://pushfit.it', data: { fonte: 'pushfit-captcha', tipo: 'token', token: t } }))

async function cambiaPassword() {
  const utente = userEvent.setup()
  montaPagina(<Settings />, { role: 'coach', user: { ...UTENTE, email: 'coach@fleofit.it' } })
  await utente.click(await screen.findByRole('button', { name: /Modifica password/i }))
  await utente.type(screen.getByPlaceholderText('La tua password attuale'), 'vecchia')
  await utente.type(screen.getByLabelText('Nuova password'), 'nuova-password')
  arrivaToken('tok1')
  await utente.click(screen.getByRole('button', { name: /Aggiorna Password/i }))
}

beforeEach(() => {
  azzeraCaptcha()
  window.localStorage.clear()
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('il token nel cambio password', () => {
  it('la verifica della password attuale manda il token', async () => {
    await cambiaPassword()
    await waitFor(() => expect(finto.supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'coach@fleofit.it', password: 'vecchia', options: { captchaToken: 'tok1' },
    }))
  })

  it("l'errore del captcha non si spaccia per una password sbagliata", async () => {
    finto.supabase.auth.signInWithPassword.mockResolvedValueOnce({ data: {}, error: { message: 'captcha protection: request disallowed' } })
    await cambiaPassword()
    expect(await screen.findByText(MESSAGGIO_CAPTCHA)).toBeInTheDocument()
    expect(screen.queryByText('La password attuale non è corretta.')).toBeNull()
  })
})
