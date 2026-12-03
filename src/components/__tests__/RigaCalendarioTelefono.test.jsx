import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Capacitor } from '@capacitor/core'

// Perché questo test esiste
// ─────────────────────────
// «Calendario del telefono» (profilo → App e dispositivi connessi → Calendari,
// dal 03/12/2026; prima in Impostazioni) si accende SOLO se il telefono concede
// il permesso, e spegnendolo il calendario «PUSHFIT» va cancellato dalla coda
// della sincronizzazione. Con il permesso tolto, il tocco NON deve spegnere.

const ctrl = vi.hoisted(() => ({ permesso: 'granted', concesso: true }))
const nativo = vi.hoisted(() => ({ statoPermesso: vi.fn(), chiediPermesso: vi.fn() }))
const sincro = vi.hoisted(() => ({ sincronizzaPigro: vi.fn(() => Promise.resolve()) }))
const spegni = vi.hoisted(() => ({ spegniCalendario: vi.fn(() => Promise.resolve()) }))
vi.mock('../../lib/calendarioNativo', () => nativo)
vi.mock('../../useCalendarioTelefono', () => sincro)
vi.mock('../../lib/sincronizzaCalendario', () => spegni)

import RigaCalendarioTelefono from '../RigaCalendarioTelefono'
import { calendarioPossibile } from '../../lib/calendarioStato'

const UID = 'u1'
const CHIAVE = `pushfit_calendario_${UID}`
const NOME = 'Calendario del telefono'
const monta = () => render(<RigaCalendarioTelefono uid={UID} />)

beforeEach(() => {
  window.localStorage.clear()
  vi.clearAllMocks()
  ctrl.permesso = 'granted'
  ctrl.concesso = true
  nativo.statoPermesso.mockImplementation(() => Promise.resolve(ctrl.permesso))
  nativo.chiediPermesso.mockImplementation(() => Promise.resolve(ctrl.concesso))
  Capacitor.isNativePlatform = () => true
  Capacitor.getPlatform = () => 'ios'
})

describe('calendarioPossibile', () => {
  it('solo nell\'app, solo per l\'atleta vero (non l\'admin in anteprima)', () => {
    expect(calendarioPossibile()).toBe(true)
    window.localStorage.setItem('adminRoleOverride', 'athlete')
    expect(calendarioPossibile()).toBe(false)
    window.localStorage.clear()
    Capacitor.isNativePlatform = () => false
    expect(calendarioPossibile()).toBe(false)
  })
})

describe('RigaCalendarioTelefono', () => {
  it('parte spenta', async () => {
    monta()
    expect(await screen.findByRole('switch', { name: NOME })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByText('Spento: i promemoria restano nell\'app')).toBeInTheDocument()
  })

  it('permesso concesso: si accende e sincronizza', async () => {
    const utente = userEvent.setup()
    monta()
    await utente.click(await screen.findByRole('switch', { name: NOME }))
    await waitFor(() => expect(screen.getByRole('switch', { name: NOME })).toHaveAttribute('aria-checked', 'true'))
    expect(JSON.parse(window.localStorage.getItem(CHIAVE)).acceso).toBe(true)
    expect(sincro.sincronizzaPigro).toHaveBeenCalledWith(UID)
  })

  it('permesso negato: resta spento e lo dice', async () => {
    ctrl.concesso = false
    ctrl.permesso = 'denied'
    const utente = userEvent.setup()
    monta()
    await utente.click(await screen.findByRole('switch', { name: NOME }))
    expect(await screen.findByText(/Spento da iOS/)).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: NOME })).toHaveAttribute('aria-checked', 'false')
    expect(sincro.sincronizzaPigro).not.toHaveBeenCalled()
  })

  it('acceso ma permesso tolto dalle impostazioni: lo dice', async () => {
    window.localStorage.setItem(CHIAVE, JSON.stringify({ acceso: true, calendarioId: 'cal', eventi: {} }))
    ctrl.permesso = 'denied'
    monta()
    expect(await screen.findByText(/Spento da iOS/)).toBeInTheDocument()
  })

  it('spegnendo passa da spegniCalendario (ferma la sincronizzazione, poi cancella)', async () => {
    window.localStorage.setItem(CHIAVE, JSON.stringify({ acceso: true, calendarioId: 'cal', eventi: {} }))
    const utente = userEvent.setup()
    monta()
    const interruttore = await screen.findByRole('switch', { name: NOME })
    await waitFor(() => expect(interruttore).toHaveAttribute('aria-checked', 'true'))
    await utente.click(interruttore)
    await waitFor(() => expect(spegni.spegniCalendario).toHaveBeenCalledWith(UID))
    await waitFor(() => expect(interruttore).toHaveAttribute('aria-checked', 'false'))
  })

  it('permesso tolto: il tocco richiede il permesso e NON spegne', async () => {
    window.localStorage.setItem(CHIAVE, JSON.stringify({ acceso: true, calendarioId: 'cal', eventi: {} }))
    ctrl.permesso = 'denied'
    ctrl.concesso = false
    const utente = userEvent.setup()
    monta()
    await screen.findByText(/Spento da iOS/)
    await utente.click(screen.getByRole('switch', { name: NOME }))
    await waitFor(() => expect(nativo.chiediPermesso).toHaveBeenCalled())
    expect(spegni.spegniCalendario).not.toHaveBeenCalled()
    expect(JSON.parse(window.localStorage.getItem(CHIAVE)).calendarioId).toBe('cal')
  })

  it('permesso ridato: il tocco riaccende e sincronizza', async () => {
    window.localStorage.setItem(CHIAVE, JSON.stringify({ acceso: true, calendarioId: 'cal', eventi: {} }))
    ctrl.permesso = 'denied'
    const utente = userEvent.setup()
    monta()
    await screen.findByText(/Spento da iOS/)
    await utente.click(screen.getByRole('switch', { name: NOME }))
    await waitFor(() => expect(screen.getByRole('switch', { name: NOME })).toHaveAttribute('aria-checked', 'true'))
    expect(sincro.sincronizzaPigro).toHaveBeenCalledWith(UID)
  })
})
