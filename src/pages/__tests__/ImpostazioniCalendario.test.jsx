import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Capacitor } from '@capacitor/core'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// Perché questo test esiste
// ─────────────────────────
// «Calendario del telefono» si accende SOLO se il telefono concede il permesso,
// e spegnendolo il calendario «PUSHFIT» va cancellato: lasciarlo vorrebbe dire
// promemoria vecchi per sempre nel calendario dell'atleta.

const ctrl = await vi.hoisted(async () => ({ permesso: 'granted', concesso: true }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ 'rpc:stato_garmin': [], athletes: [] }))
})

const nativo = vi.hoisted(() => ({
  statoPermesso: vi.fn(),
  chiediPermesso: vi.fn(),
  cancellaCalendario: vi.fn(() => Promise.resolve()),
}))
const sincro = vi.hoisted(() => ({ sincronizzaPigro: vi.fn(() => Promise.resolve()) }))
const spegni = vi.hoisted(() => ({ spegniCalendario: vi.fn(() => Promise.resolve()) }))

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/calendarioNativo', () => nativo)
vi.mock('../../useCalendarioTelefono', () => sincro)
vi.mock('../../lib/sincronizzaCalendario', () => spegni)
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
const CHIAVE = `pushfit_calendario_${UTENTE.id}`
const NOME = 'Calendario del telefono'

beforeEach(() => {
  window.localStorage.clear()
  vi.clearAllMocks()
  ctrl.permesso = 'granted'
  ctrl.concesso = true
  nativo.statoPermesso.mockImplementation(() => Promise.resolve(ctrl.permesso))
  nativo.chiediPermesso.mockImplementation(() => Promise.resolve(ctrl.concesso))
  Capacitor.isNativePlatform = () => true
  Capacitor.getPlatform = () => 'ios'
  Capacitor.isPluginAvailable = () => false
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('«Calendario del telefono» in Impostazioni', () => {
  it('l\'atleta sul telefono vede la riga, spenta', async () => {
    montaPagina(<Settings />, { role: 'athlete' })
    const interruttore = await screen.findByRole('switch', { name: NOME })
    expect(interruttore).toHaveAttribute('aria-checked', 'false')
  })

  it('il coach non la vede', async () => {
    montaPagina(<Settings />, { role: 'coach' })
    await screen.findByRole('switch', { name: 'Notifiche push' })
    expect(screen.queryByRole('switch', { name: NOME })).not.toBeInTheDocument()
  })

  it('sul web non c\'è', async () => {
    Capacitor.isNativePlatform = () => false
    Capacitor.getPlatform = () => 'web'
    montaPagina(<Settings />, { role: 'athlete' })
    await screen.findByRole('switch', { name: 'Notifiche push' })
    expect(screen.queryByRole('switch', { name: NOME })).not.toBeInTheDocument()
  })

  it('permesso concesso: si accende e sincronizza', async () => {
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete' })
    await utente.click(await screen.findByRole('switch', { name: NOME }))
    await waitFor(() => expect(screen.getByRole('switch', { name: NOME })).toHaveAttribute('aria-checked', 'true'))
    expect(JSON.parse(window.localStorage.getItem(CHIAVE)).acceso).toBe(true)
    expect(sincro.sincronizzaPigro).toHaveBeenCalledWith(UTENTE.id)
  })

  it('permesso negato: resta spento e lo dice', async () => {
    ctrl.concesso = false
    ctrl.permesso = 'denied'
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete' })
    await utente.click(await screen.findByRole('switch', { name: NOME }))
    expect(await screen.findByText(/Spento da iOS/)).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: NOME })).toHaveAttribute('aria-checked', 'false')
    expect(sincro.sincronizzaPigro).not.toHaveBeenCalled()
  })

  it('acceso ma permesso tolto dalle impostazioni: lo dice', async () => {
    window.localStorage.setItem(CHIAVE, JSON.stringify({ acceso: true, calendarioId: 'cal', eventi: {} }))
    ctrl.permesso = 'denied'
    montaPagina(<Settings />, { role: 'athlete' })
    expect(await screen.findByText(/Spento da iOS/)).toBeInTheDocument()
  })

  it('spegnendo passa da spegniCalendario (ferma la sincronizzazione, poi cancella)', async () => {
    window.localStorage.setItem(CHIAVE, JSON.stringify({ acceso: true, calendarioId: 'cal', eventi: { 1: { eventoId: 'e', firma: 'f' } } }))
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete' })
    const interruttore = await screen.findByRole('switch', { name: NOME })
    await waitFor(() => expect(interruttore).toHaveAttribute('aria-checked', 'true'))
    await utente.click(interruttore)
    await waitFor(() => expect(spegni.spegniCalendario).toHaveBeenCalledWith(UTENTE.id))
    await waitFor(() => expect(interruttore).toHaveAttribute('aria-checked', 'false'))
  })

  // 🔴 Revisione del 03/12/2026: con il permesso tolto la riga è spenta, e il
  // tocco (che vuole RIACCENDERE) spegneva tutto, perdendo l'id del calendario:
  // riaccendendo ne nasceva un secondo «PUSHFIT», e il primo restava con i suoi eventi.
  it('permesso tolto: il tocco richiede il permesso e NON spegne', async () => {
    window.localStorage.setItem(CHIAVE, JSON.stringify({ acceso: true, calendarioId: 'cal', eventi: {} }))
    ctrl.permesso = 'denied'
    ctrl.concesso = false
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete' })
    await screen.findByText(/Spento da iOS/)
    await utente.click(screen.getByRole('switch', { name: NOME }))
    await waitFor(() => expect(nativo.chiediPermesso).toHaveBeenCalled())
    expect(spegni.spegniCalendario).not.toHaveBeenCalled()
    expect(JSON.parse(window.localStorage.getItem(CHIAVE)).calendarioId).toBe('cal')
  })

  it('permesso ridato: il tocco riaccende e sincronizza', async () => {
    window.localStorage.setItem(CHIAVE, JSON.stringify({ acceso: true, calendarioId: 'cal', eventi: {} }))
    ctrl.permesso = 'denied'
    ctrl.concesso = true
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete' })
    await screen.findByText(/Spento da iOS/)
    await utente.click(screen.getByRole('switch', { name: NOME }))
    await waitFor(() => expect(screen.getByRole('switch', { name: NOME })).toHaveAttribute('aria-checked', 'true'))
    expect(sincro.sincronizzaPigro).toHaveBeenCalledWith(UTENTE.id)
  })
})
