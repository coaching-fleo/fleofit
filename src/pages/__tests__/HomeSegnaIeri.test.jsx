import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { format, subDays } from 'date-fns'
import { montaPagina } from '../../test/montaPagina'

// La card «Ieri avevi…» della Home atleta (21/12/2026, src/lib/segnaIeri.js):
// il seguito del promemoria della sera, che il giorno dopo non si ripete.
// La logica è in segnaIeri.test.js; qui il CABLAGGIO: che compaia, che «Sì,
// segnalo» scriva l'allenamento di ieri e la card sparisca, che «Non l'ho
// fatto» la tolga anche alla prossima apertura.

const ctrl = await vi.hoisted(async () => ({ ieri: { status: 'pending' } }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const { format, subDays } = await import('date-fns')
  return fintoSupabase(() => ({
    athlete_workouts: [{
      id: 'aw-ieri', completed_date: format(subDays(new Date(), 1), 'yyyy-MM-dd'), status: ctrl.ieri.status, notes: null,
      workouts: { id: 'w-ieri', title: 'Lungo Z2', sections: { category: 'Running', steps: [{ id: 1, type: 'run', duration: '40 min' }] } },
    }],
    notifications: [],
  }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))

const Home = (await import('../Home')).default

beforeEach(() => {
  ctrl.ieri.status = 'pending'
  finto.chiamate.length = 0
  window.localStorage.clear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('la card «Ieri avevi…»', () => {
  it("mostra l'allenamento di ieri non segnato", async () => {
    montaPagina(<Home />)
    expect(await screen.findByText('Ieri avevi')).toBeInTheDocument()
    expect(screen.getByText('Lungo Z2')).toBeInTheDocument()
  })

  it('«Sì, segnalo» chiede com\'è andata, scrive quello di ieri e la card se ne va', async () => {
    const utente = userEvent.setup()
    montaPagina(<Home />)
    await utente.click(await screen.findByRole('button', { name: 'Sì, segnalo' }))
    await utente.click(await screen.findByRole('button', { name: /Fatto!/ }))
    await waitFor(() => expect(screen.queryByText('Ieri avevi')).not.toBeInTheDocument())
    const scritta = finto.chiamate.find(c => c.tabella === 'athlete_workouts' && c.metodo === 'update')
    expect(scritta?.args[0]).toMatchObject({ status: 'completed' })
    const filtro = finto.chiamate.find(c => c.tabella === 'athlete_workouts' && c.metodo === 'eq' && c.args[1] === 'aw-ieri')
    expect(filtro).toBeTruthy()
  })

  it("«Non l'ho fatto» la toglie, anche alla prossima apertura, senza scrivere niente", async () => {
    const utente = userEvent.setup()
    montaPagina(<Home />)
    await utente.click(await screen.findByRole('button', { name: "Non l'ho fatto" }))
    await waitFor(() => expect(screen.queryByText('Ieri avevi')).not.toBeInTheDocument())
    expect(finto.chiamate.some(c => c.metodo === 'update')).toBe(false)
    cleanup()
    montaPagina(<Home />)
    await screen.findByRole('heading', { name: /Lungo Z2/ }).catch(() => {})
    await new Promise(r => setTimeout(r, 50))
    expect(screen.queryByText('Ieri avevi')).not.toBeInTheDocument()
  })

  it('già segnato: nessuna card', async () => {
    ctrl.ieri.status = 'completed'
    montaPagina(<Home />)
    await new Promise(r => setTimeout(r, 300))
    expect(screen.queryByText('Ieri avevi')).not.toBeInTheDocument()
  })
})
