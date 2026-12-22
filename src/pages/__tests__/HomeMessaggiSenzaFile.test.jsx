import { it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthContext } from '../../App'

// Dal 22/12/2026 la card «Dal coach» è pigra. Se il suo file non arriva (rete che
// cade, sito ripubblicato) la Home resta in piedi senza card: il caricamento sta
// dentro il try della lettura, non al primo disegno.
const spia = vi.hoisted(() => ({ chiesto: 0 }))
vi.mock('../../components/MessaggiUI', () => { spia.chiesto++; throw new Error('file non arrivato') })

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const oggi = new Date().toISOString().split('T')[0]
  return fintoSupabase(() => ({
    athlete_workouts: [{
      id: 'aw1', completed_date: oggi, status: 'pending', notes: null,
      workouts: { id: 'w1', title: 'Hyrox Forza', sections: { category: 'Hyrox', blocks: [] } },
    }],
    notifications: [],
    messaggi_coach: [{ id: 'm1', testo: 'Domani niente sessione', fissato: false, autore: 'c', creato_at: '2026-10-10T10:00:00Z', modificato_at: null }],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))
const Home = (await import('../Home')).default

it('se il file della card non arriva, la Home resta in piedi senza card', async () => {
  const user = { id: 'u1', email: 'a@fleofit.it', created_at: '2026-01-01T00:00:00Z', user_metadata: { first_name: 'Marco' } }
  render(<MemoryRouter><AuthContext.Provider value={{ user, role: 'athlete' }}><Home /></AuthContext.Provider></MemoryRouter>)
  await screen.findByRole('heading', { name: 'Hyrox Forza' })
  await waitFor(() => expect(spia.chiesto).toBeGreaterThan(0))
  await new Promise(r => setTimeout(r, 200))
  expect(screen.getByRole('heading', { name: 'Hyrox Forza' })).toBeInTheDocument()
  expect(screen.queryByText('Domani niente sessione')).toBeNull()
})
