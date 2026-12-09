import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// «Hai un codice del coach?» (spec 2026-12-09, §6): la riga c'è solo per l'atleta
// vero e con l'interruttore `registrazione_aperta` acceso.

const ctrl = await vi.hoisted(async () => ({ esito: { valore: 'fatto' }, risposto: { valore: true } }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({ athletes: [{ id: 'u1' }], 'rpc:stato_garmin': [] }))
  f.supabase.auth.refreshSession = v.fn(() => Promise.resolve({ data: {}, error: null }))
  f.supabase.functions.invoke = v.fn(() => Promise.resolve({ data: { inviata: true }, error: null }))
  return f
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/iscrizione', () => ({
  iscrivimiStaff: vi.fn(), inviaRichiestaStaff: vi.fn(),
  leggiCodiceCoach: vi.fn(async () => ({ stato: 'libero', coach: 'Mario Rossi', coachId: 'c1', attuali: [] })),
  collegaCoach: vi.fn(),
}))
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

beforeEach(() => {
  window.localStorage.clear()
  globalThis.funzioniSpente = undefined
})

describe('«Hai un codice del coach?» nel profilo', () => {
  it('atleta con l\'interruttore acceso: la riga c\'è e apre il foglio con le caselle del codice', async () => {
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await userEvent.click(await screen.findByRole('button', { name: /Hai un codice del coach\?/ }))
    expect(await screen.findByLabelText('Codice invito')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chiudi' })).toBeInTheDocument()
  })

  it('interruttore spento: niente riga', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await screen.findByText(/Informativa privacy/)
    expect(screen.queryByRole('button', { name: /Hai un codice del coach/ })).not.toBeInTheDocument()
  })

  it('il coach non ha la riga', async () => {
    montaPagina(<Settings />, { role: 'coach', user: UTENTE })
    await screen.findAllByText(/Impostazioni/)
    expect(screen.queryByRole('button', { name: /Hai un codice del coach/ })).not.toBeInTheDocument()
  })
})
