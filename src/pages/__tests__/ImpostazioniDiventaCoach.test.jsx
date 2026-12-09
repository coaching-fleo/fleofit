import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// «Diventa coach» (spec 2026-12-09, §4): la riga compare solo se la richiesta
// fatta all'iscrizione non è partita, e sparisce dopo `fatto`.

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
  iscrivimiStaff: vi.fn(async () => ({ esito: ctrl.esito.valore })),
  inviaRichiestaStaff: vi.fn(async () => ({ risposto: ctrl.risposto.valore, inviata: true })),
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
const { iscrivimiStaff, inviaRichiestaStaff } = await import('../../lib/iscrizione')

beforeEach(() => {
  window.localStorage.clear()
  ctrl.esito.valore = 'fatto'
  iscrivimiStaff.mockClear()
  inviaRichiestaStaff.mockClear()
  ctrl.risposto.valore = true
  finto.supabase.auth.refreshSession.mockClear()
})

describe('«Diventa coach» nel profilo', () => {
  it('senza la chiave la riga non c\'è', async () => {
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await screen.findByText(/Informativa privacy/)
    expect(screen.queryByRole('button', { name: /Diventa coach/ })).not.toBeInTheDocument()
  })

  it('con la chiave c\'è, riprova con tipo e nome del centro, e sparisce dopo «fatto»', async () => {
    window.localStorage.setItem('pushfit_richiesta_staff_u1', JSON.stringify({ tipo: 'centro', nomeCentro: 'Box Nord' }))
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await utente.click(await screen.findByRole('button', { name: /Diventa coach/ }))
    await waitFor(() => expect(iscrivimiStaff).toHaveBeenCalledWith(finto.supabase, 'centro', 'Box Nord'))
    await waitFor(() => expect(screen.queryByRole('button', { name: /Diventa coach/ })).not.toBeInTheDocument())
    expect(window.localStorage.getItem('pushfit_richiesta_staff_u1')).toBeNull()
    expect(finto.supabase.auth.refreshSession).toHaveBeenCalled()
  })

  it('se fallisce di nuovo la riga resta, con l\'avviso', async () => {
    ctrl.esito.valore = 'errore'
    window.localStorage.setItem('pushfit_richiesta_staff_u1', JSON.stringify({ tipo: 'coach' }))
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await utente.click(await screen.findByRole('button', { name: /Diventa coach/ }))
    expect(await screen.findByText(/La richiesta da coach non è partita/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Diventa coach/ })).toBeInTheDocument()
    expect(window.localStorage.getItem('pushfit_richiesta_staff_u1')).not.toBeNull()
  })

  it('chiusa (interruttore spento sul server): lo dice, la riga sparisce e non si riprova', async () => {
    ctrl.esito.valore = 'chiusa'
    window.localStorage.setItem('pushfit_richiesta_staff_u1', JSON.stringify({ tipo: 'coach' }))
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await utente.click(await screen.findByRole('button', { name: /Diventa coach/ }))
    expect(await screen.findByText(/iscrizioni da coach e da centro sono chiuse/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: /Diventa coach/ })).not.toBeInTheDocument())
    expect(window.localStorage.getItem('pushfit_richiesta_staff_u1')).toBeNull()
    expect(inviaRichiestaStaff).not.toHaveBeenCalled()
  })

  it('gia_staff: la mail parte lo stesso e la riga sparisce', async () => {
    ctrl.esito.valore = 'gia_staff'
    window.localStorage.setItem('pushfit_richiesta_staff_u1', JSON.stringify({ tipo: 'coach' }))
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await utente.click(await screen.findByRole('button', { name: /Diventa coach/ }))
    await waitFor(() => expect(inviaRichiestaStaff).toHaveBeenCalled())
    await waitFor(() => expect(screen.queryByRole('button', { name: /Diventa coach/ })).not.toBeInTheDocument())
  })

  it('mail senza risposta: il testo non dice «è partita»', async () => {
    ctrl.risposto.valore = false
    window.localStorage.setItem('pushfit_richiesta_staff_u1', JSON.stringify({ tipo: 'coach' }))
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await utente.click(await screen.findByRole('button', { name: /Diventa coach/ }))
    expect(await screen.findByText(/la mail a noi non è ancora partita/)).toBeInTheDocument()
    expect(screen.queryByText(/La richiesta è partita/)).not.toBeInTheDocument()
  })

  it('un errore imprevisto (chunk non caricato) dà l\'avviso', async () => {
    iscrivimiStaff.mockRejectedValueOnce(new Error('chunk'))
    window.localStorage.setItem('pushfit_richiesta_staff_u1', JSON.stringify({ tipo: 'coach' }))
    const utente = userEvent.setup()
    montaPagina(<Settings />, { role: 'athlete', user: UTENTE })
    await utente.click(await screen.findByRole('button', { name: /Diventa coach/ }))
    expect(await screen.findByText(/La richiesta da coach non è partita/)).toBeInTheDocument()
  })
})
