import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'

// La Home di chi lavora in un centro (09/12/2026): due visuali, «Centro» e
// «Coach», con il selettore sempre nello stesso punto della testata.
// Spec: docs/superpowers/specs/2026-12-09-home-centro-design.md.


const ctrl = await vi.hoisted(async () => ({ atleti: { valore: [] }, assegnazioni: { valore: [] }, comeStai: { valore: [] } }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: ctrl.atleti.valore,
    athlete_workouts: ctrl.assegnazioni.valore,
    workouts: [{ id: 'w1' }, { id: 'w2' }],
    notifications: [],
    come_stai: ctrl.comeStai.valore,
    note_estratte: [],
  }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))

const centri = await vi.hoisted(async () => ({ valore: [] }))
vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => centri.valore }))
vi.mock('../../lib/centroDb', () => ({
  leggiClassi: vi.fn(async () => ({ classi: [{ id: 'k1', nome: 'WOD' }] })),
  leggiLezioni: vi.fn(async () => ({ disponibile: true, lezioni: [] })),
  leggiAtletiCentro: vi.fn(async () => ({ disponibile: true, atleti: [] })),
  leggiPrenotati: vi.fn(async () => []),
}))

const schermo = await vi.hoisted(async () => ({ largo: false }))
vi.mock('../../useDesktop', async (orig) => ({ ...(await orig()), useSchermoLargo: () => schermo.largo }))

const Home = (await import('../Home')).default
const { UTENTE } = await import('../../test/montaPagina')

const FIT = { id: 'c1', nome: 'FitCross', ruolo: 'titolare' }
const selettore = () => screen.queryByRole('group', { name: 'Visuale' })

beforeEach(() => {
  window.localStorage.clear()
  ctrl.atleti.valore = []
  ctrl.assegnazioni.valore = []
  ctrl.comeStai.valore = []
  centri.valore = []
  schermo.largo = false
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('La Home di chi lavora in un centro', () => {
  it('un coach senza centri ha la testata di sempre, con «Coach» e senza selettore', async () => {
    montaPagina(<Home />, { role: 'coach' })
    await waitFor(() => expect(screen.getByText('Coach')).toBeInTheDocument())
    expect(selettore()).toBeNull()
  })

  it('la prima volta apre il centro, con «Centro» acceso', async () => {
    centri.valore = [FIT]
    montaPagina(<Home />, { role: 'coach' })
    expect(await screen.findByText('Oggi niente lezioni.')).toBeInTheDocument()
    expect(within(selettore()).getByRole('button', { name: 'Centro' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('«Coach» porta alla Home coach e il telefono se lo ricorda', async () => {
    centri.valore = [FIT]
    montaPagina(<Home />, { role: 'coach' })
    await screen.findByText('Oggi niente lezioni.')
    await userEvent.click(within(selettore()).getByRole('button', { name: 'Coach' }))
    await waitFor(() => expect(screen.queryByText('Oggi niente lezioni.')).toBeNull())
    expect(within(selettore()).getByRole('button', { name: 'Coach' })).toHaveAttribute('aria-pressed', 'true')
    expect(JSON.parse(window.localStorage.getItem(`pushfit_visuale_${UTENTE.id}`))).toEqual({ visuale: 'coach', centroId: 'c1' })
  })

  it('riapre la visuale salvata', async () => {
    centri.valore = [FIT]
    window.localStorage.setItem(`pushfit_visuale_${UTENTE.id}`, JSON.stringify({ visuale: 'coach', centroId: 'c1' }))
    montaPagina(<Home />, { role: 'coach' })
    await waitFor(() => expect(selettore()).not.toBeNull())
    expect(within(selettore()).getByRole('button', { name: 'Coach' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('Oggi niente lezioni.')).toBeNull()
  })

  it('un atleta non ha il selettore', async () => {
    centri.valore = [FIT]
    montaPagina(<Home />, { role: 'athlete' })
    await waitFor(() => expect(document.body.textContent.length).toBeGreaterThan(0))
    expect(selettore()).toBeNull()
  })

  // 10/12/2026: su computer niente selettore e sempre la Home coach, anche con
  // la visuale Centro salvata: il box ha la sua voce nella barra in alto.
  // 10/12/2026: su computer niente selettore. Il TITOLARE ha come Home il box,
  // anche con «Coach» salvato; il COACH del box la Home coach con un tasto verso il box.
  it('su computer il titolare ha come Home il box: oggi e la settimana da programmare', async () => {
    schermo.largo = true
    centri.valore = [FIT]
    window.localStorage.setItem(`pushfit_visuale_${UTENTE.id}`, JSON.stringify({ visuale: 'coach', centroId: 'c1' }))
    montaPagina(<Home />, { role: 'coach' })
    expect(await screen.findByText('Oggi niente lezioni.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'FitCross' })).toBeInTheDocument()
    expect(screen.getByText('Da programmare')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Apri il centro notifiche/ })).toBeInTheDocument()
    expect(selettore()).toBeNull()
    expect(screen.queryByText('In allenamento oggi')).toBeNull()
  })

  // 11/12/2026: admin@pushfit.it sceglie la Home dalla riga «Vista» di
  // Impostazioni, che su computer non ha altro posto: «Coach» vale anche lì.
  it('su computer admin@pushfit.it con la vista «Coach» ha la Home coach, non il box', async () => {
    schermo.largo = true
    centri.valore = [FIT]
    window.localStorage.setItem(`pushfit_visuale_${UTENTE.id}`, JSON.stringify({ visuale: 'coach', centroId: 'c1' }))
    montaPagina(<Home />, { role: 'admin', user: { ...UTENTE, email: 'admin@pushfit.it' } })
    expect(await screen.findByText('In allenamento oggi')).toBeInTheDocument()
    expect(screen.queryByText('Oggi niente lezioni.')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Apri il box FitCross' })).toBeNull()
  })

  it('su computer admin@pushfit.it con la vista «Centro» ha il box', async () => {
    schermo.largo = true
    centri.valore = [FIT]
    window.localStorage.setItem(`pushfit_visuale_${UTENTE.id}`, JSON.stringify({ visuale: 'centro', centroId: 'c1' }))
    montaPagina(<Home />, { role: 'admin', user: { ...UTENTE, email: 'admin@pushfit.it' } })
    expect(await screen.findByText('Oggi niente lezioni.')).toBeInTheDocument()
  })

  it('su computer il coach del box ha la Home coach, con in cima il tasto verso il box', async () => {
    schermo.largo = true
    centri.valore = [{ ...FIT, ruolo: 'coach' }]
    montaPagina(<Home />, { role: 'coach' })
    expect(await screen.findByText('In allenamento oggi')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Apri il box FitCross' })).toBeInTheDocument()
    expect(selettore()).toBeNull()
    expect(screen.queryByText('Oggi niente lezioni.')).toBeNull()
  })
})
