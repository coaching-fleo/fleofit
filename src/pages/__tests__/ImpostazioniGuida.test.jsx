import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, within, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina, UTENTE } from '../../test/montaPagina'
import { EVENTO_APRI } from '../../lib/tutorialEventi'
import { memoriaEsempio, nascondiEsempio } from '../../lib/atletaEsempio'

// Impostazioni → «Guida dell'app» (spec 2026-12-19-tutorial-coach §4): i due
// capitoli riapribili dall'inizio e l'interruttore dell'atleta di esempio.
// Ci sono per tutto lo staff, admin compresi (il tutorial da solo non gli parte).

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athletes: [], athlete_workouts: [], 'rpc:stato_garmin': [] }))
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
const Athletes = (await import('../Athletes')).default

const COACH = { ...UTENTE, email: 'coach@prova.it' }
const aperture = []
const registra = (e) => aperture.push(e.detail)

beforeEach(() => {
  window.localStorage.clear()
  aperture.length = 0
  window.addEventListener(EVENTO_APRI, registra)
})
afterEach(() => { window.removeEventListener(EVENTO_APRI, registra) })

const sezione = async () => within(await screen.findByRole('region', { name: "Guida dell'app" }))

describe("Impostazioni → «Guida dell'app»", () => {
  it('admin: le due righe ci sono e riaprono il capitolo dall\'inizio', async () => {
    montaPagina(<Settings />, { role: 'admin', user: COACH })
    const guida = await sezione()
    await userEvent.click(guida.getByRole('button', { name: /Il primo allenamento/ }))
    await userEvent.click(guida.getByRole('button', { name: /Programmare con i modelli/ }))
    expect(aperture).toEqual([
      { capitolo: 'capitolo1', daCapo: true },
      { capitolo: 'capitolo2', daCapo: true },
    ])
  })

  it('`?codici=1` (fine del capitolo 2) apre già i codici invito; senza, restano chiusi', async () => {
    function Ricerca() { return <p data-testid="ricerca">{useLocation().search}</p> }
    const { unmount } = montaPagina(<><Settings /><Ricerca /></>, { role: 'coach', user: COACH, percorso: '/settings?codici=1', rotta: '/settings' })
    expect(await screen.findByRole('dialog', { name: 'Codici invito' })).toBeInTheDocument()
    expect(screen.getByTestId('ricerca')).toHaveTextContent('?codici=1')
    // Chiuso il foglio, il parametro se ne va: tornando qui non si riapre da solo.
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi i codici invito' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Codici invito' })).not.toBeInTheDocument(), { timeout: 3000 })
    // L'indirizzo cambia con un navigate(), che può arrivare un attimo dopo la chiusura del foglio.
    await waitFor(() => expect(screen.getByTestId('ricerca')).toBeEmptyDOMElement(), { timeout: 3000 })
    unmount()
    cleanup()
    montaPagina(<Settings />, { role: 'coach', user: COACH, percorso: '/settings', rotta: '/settings' })
    await sezione()
    expect(screen.queryByRole('dialog', { name: 'Codici invito' })).not.toBeInTheDocument()
  })

  it('coach: anche lui ha la sezione', async () => {
    montaPagina(<Settings />, { role: 'coach', user: COACH })
    const guida = await sezione()
    expect(guida.getByRole('button', { name: /Il primo allenamento/ })).toBeInTheDocument()
  })

  it('l\'atleta non ha la sezione', async () => {
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await screen.findByText(/Informativa privacy/)
    expect(screen.queryByRole('region', { name: "Guida dell'app" })).not.toBeInTheDocument()
  })

  it('«Atleta di esempio» spento: Marco sparisce dalla lista atleti; riacceso torna', async () => {
    nascondiEsempio('u1', false)
    montaPagina(<Settings />, { role: 'coach', user: COACH })
    const guida = await sezione()
    const interruttore = guida.getByRole('switch', { name: 'Atleta di esempio' })
    expect(interruttore).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(interruttore)
    expect(interruttore).toHaveAttribute('aria-checked', 'false')
    expect(memoriaEsempio('u1').nascosto).toBe(true)
    cleanup()

    montaPagina(<Routes><Route path="/" element={<Athletes />} /></Routes>, { role: 'coach', user: COACH })
    await screen.findByText(/atlet/i)
    expect(document.querySelector('[data-guida="atleta-esempio"]')).toBeNull()
    cleanup()

    montaPagina(<Settings />, { role: 'coach', user: COACH })
    await userEvent.click((await sezione()).getByRole('switch', { name: 'Atleta di esempio' }))
    expect(memoriaEsempio('u1').nascosto).toBe(false)
    cleanup()
    montaPagina(<Routes><Route path="/" element={<Athletes />} /></Routes>, { role: 'coach', user: COACH })
    await vi.waitFor(() => expect(document.querySelector('[data-guida="atleta-esempio"]')).not.toBeNull())
  })
})
