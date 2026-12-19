import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'
import { CHIAVE_TUTORIAL, statoTutorial } from '../../lib/tutorialVisto'
import { EVENTO_APRI, EVENTO_STATO } from '../../lib/tutorialEventi'

// La card «Impara a programmare la tua settimana» nella Home del coach
// (spec 2026-12-19-tutorial-coach §3, capitolo 2): resta finché il capitolo
// non è fatto o saltato, o finché il coach non la chiude con la X.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [], athlete_workouts: [], workouts: [], notifications: [], come_stai: [], note_estratte: [],
  }))
})

const centri = await vi.hoisted(async () => ({ lista: [] }))

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/centroDb', async (originale) => ({
  ...(await originale()),
  leggiMieiCentri: vi.fn(async () => ({ disponibile: true, centri: centri.lista })),
}))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))

const Home = (await import('../Home')).default

const TITOLO = 'Impara a programmare la tua settimana'
const aperture = []
const registra = (e) => aperture.push(e.detail)

beforeEach(() => {
  localStorage.clear()
  aperture.length = 0
  centri.lista = []
  window.addEventListener(EVENTO_APRI, registra)
})
afterEach(() => { window.removeEventListener(EVENTO_APRI, registra) })

describe('La card del capitolo 2 in Home', () => {
  it('coach già iscritto: c\'è, con la sua riga; «Inizia» apre il capitolo 2', async () => {
    montaPagina(<Home />, { role: 'coach' })
    const card = (await screen.findByText(TITOLO)).closest('[data-carta-tutorial]')
    expect(within(card).getByText('Cinque minuti, una cosa alla volta.')).toBeInTheDocument()
    await userEvent.click(within(card).getByRole('button', { name: 'Inizia' }))
    expect(aperture).toEqual([{ capitolo: 'capitolo2', daCapo: false }])
  })

  it('la X la toglie per sempre', async () => {
    montaPagina(<Home />, { role: 'coach' })
    const card = (await screen.findByText(TITOLO)).closest('[data-carta-tutorial]')
    await userEvent.click(within(card).getByRole('button', { name: 'Chiudi' }))
    expect(screen.queryByText(TITOLO)).not.toBeInTheDocument()
    expect(statoTutorial('u1').cardChiusa).toBe(true)
    cleanup()
    montaPagina(<Home />, { role: 'coach' })
    await screen.findByRole('button', { name: "Cerca con l'IA" })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByText(TITOLO)).not.toBeInTheDocument()
  })

  it('sparisce quando il capitolo 2 finisce', async () => {
    montaPagina(<Home />, { role: 'coach' })
    await screen.findByText(TITOLO)
    localStorage.setItem(CHIAVE_TUTORIAL + 'u1', JSON.stringify({ capitolo1: 'fatto', capitolo2: { tappa: 'E', stato: 'fatto' }, cardChiusa: false }))
    window.dispatchEvent(new CustomEvent(EVENTO_STATO))
    await vi.waitFor(() => expect(screen.queryByText(TITOLO)).not.toBeInTheDocument())
  })

  it('admin: nessuna card', async () => {
    montaPagina(<Home />, { role: 'admin' })
    await screen.findByRole('button', { name: "Cerca con l'IA" })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByText(TITOLO)).not.toBeInTheDocument()
  })

  it('titolare di un centro: nessuna card; coach semplice di un centro: la card c\'è', async () => {
    centri.lista = [{ id: 'c1', nome: 'Box', ruolo: 'titolare' }]
    // Chi lavora in un centro apre la Home del centro: qui ha scelto quella da coach.
    localStorage.setItem('pushfit_visuale_u1', JSON.stringify({ visuale: 'coach', centroId: 'c1' }))
    montaPagina(<Home />, { role: 'coach' })
    await screen.findByRole('button', { name: "Cerca con l'IA" })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByText(TITOLO)).not.toBeInTheDocument()
    cleanup()
    centri.lista = [{ id: 'c1', nome: 'Box', ruolo: 'coach' }]
    localStorage.setItem('pushfit_visuale_u1', JSON.stringify({ visuale: 'coach', centroId: 'c1' }))
    montaPagina(<Home />, { role: 'coach' })
    expect(await screen.findByText(TITOLO)).toBeInTheDocument()
  })
})
