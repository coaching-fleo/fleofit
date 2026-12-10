import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// Perché questo test esiste
// ─────────────────────────
// «Collega Apple Watch» deve accendere l'interruttore SOLO se la richiesta di
// Salute è stata mostrata: `chiediPermessoSalute` non lancia mai, torna false.
// Se il risultato viene ignorato, l'atleta vede «Collegato» senza che Salute
// abbia mai chiesto niente.

const ctrl = await vi.hoisted(async () => ({ permesso: { valore: true } }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ 'rpc:stato_garmin': [], athletes: [{ id: 'u1' }] }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/saluteAllenamenti', () => ({
  saluteDisponibile: vi.fn(() => Promise.resolve(true)),
  chiediPermessoSalute: vi.fn(() => Promise.resolve(ctrl.permesso.valore)),
  leggiAllenamentiNuovi: vi.fn(() => Promise.resolve({ allenamenti: [], ancora: null })),
  confermaAncora: vi.fn(() => Promise.resolve()),
}))
vi.mock('../../useFunzione', () => ({ useFunzione: (nome) => nome === 'apple_watch' }))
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
// Statistiche d'uso: `traccia` finta.
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn(), rifiutoScelto: () => false, rifiutoDalBrowser: () => false, impostaRifiutoStatistiche: vi.fn() }))
const { traccia } = await import('../../lib/avvioStatistiche')

const Settings = (await import('../Settings')).default

beforeEach(() => {
  window.localStorage.clear()
  traccia.mockClear()
  ctrl.permesso.valore = true
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

async function apriFoglio() {
  const utente = userEvent.setup()
  // Dal 03/12/2026 l'atleta lo ha nel profilo: qui il coach con il profilo atleta.
  montaPagina(<Settings />, { role: 'coach', user: { ...UTENTE, email: 'coach@fleofit.it' } })
  // Prima Garmin: finché non risponde, la riga Apple sta in una sezione sua e
  // poi si sposta sotto Garmin (un nodo nuovo: il tocco andrebbe a vuoto).
  await screen.findByRole('button', { name: /Garmin Connect/ })
  const riga = await screen.findByRole('button', { name: /Apple Watch/ })
  await utente.click(riga)
  const foglio = await screen.findByRole('dialog', { name: 'Apple Watch' })
  return { utente, foglio }
}

describe('«Collega Apple Watch» in Impostazioni', () => {
  it('Salute non ha mostrato la richiesta: avviso, e l\'interruttore resta spento', async () => {
    ctrl.permesso.valore = false
    const { utente, foglio } = await apriFoglio()
    await utente.click(within(foglio).getByRole('button', { name: 'Continua' }))
    expect(await screen.findByText('Apple Watch non collegato')).toBeInTheDocument()
    // Il foglio spento non ha una X (5.1.1(iv)): se la richiesta non parte, si chiude da solo.
    expect(screen.queryByRole('dialog', { name: 'Apple Watch' })).not.toBeInTheDocument()
    expect(window.localStorage.getItem(`pushfit_apple_watch_${UTENTE.id}`)).toBeNull()
    // L'avviso d'errore manda `errore_mostrato` (spec §5.3): qui conta solo che non sia «collegato».
    expect(traccia.mock.calls.filter(([nome]) => nome === 'orologio_collegato')).toEqual([])
  })

  it('richiesta mostrata: l\'interruttore si accende', async () => {
    const { utente, foglio } = await apriFoglio()
    await utente.click(within(foglio).getByRole('button', { name: 'Continua' }))
    await waitFor(() => expect(window.localStorage.getItem(`pushfit_apple_watch_${UTENTE.id}`)).toContain('attivatoAt'))
    expect(screen.queryByText('Apple Watch non collegato')).not.toBeInTheDocument()
    expect(traccia.mock.calls).toEqual([['orologio_collegato', { tipo: 'apple_watch' }]])
  })
})
