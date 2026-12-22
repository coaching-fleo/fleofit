import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'

// La PUSHFIT CHALLENGE in Home (21/12/2026): prima l'atleta la trovava solo nel
// profilo. Sta in Home con l'interruttore `challenge` acceso, solo per l'atleta.
const ctrl = vi.hoisted(() => ({ challenge: false }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const oggi = new Date().toISOString().split('T')[0]
  return fintoSupabase(() => ({
    athlete_workouts: [{
      id: 'aw1', completed_date: oggi, status: 'pending', notes: null,
      workouts: { id: 'w1', title: 'Hyrox Forza', sections: { category: 'Hyrox', blocks: [] } },
    }],
    notifications: [],
    messaggi_coach: [],
  }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))
vi.mock('../../useFunzione', async (originale) => {
  const vero = await originale()
  return { useFunzione: (nome) => (nome === 'challenge' ? ctrl.challenge : vero.useFunzione(nome)) }
})

const Home = (await import('../Home')).default

const Dove = () => <div data-testid="dove">{useLocation().pathname}</div>

const monta = (role = 'athlete') => {
  const user = { id: 'u1', email: 'a@fleofit.it', created_at: '2026-01-01T00:00:00Z', user_metadata: { first_name: 'Marco' } }
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthContext.Provider value={{ user, role }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="*" element={<Dove />} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

const CARTA = /CHALLENGE: apri la classifica/

beforeEach(() => {
  window.localStorage.clear()
  ctrl.challenge = false
})

describe('PUSHFIT CHALLENGE in Home', () => {
  it('interruttore spento: la card non c\'è', async () => {
    monta()
    await screen.findByText('Hyrox Forza')
    await screen.findByText('In arrivo')
    expect(screen.queryByRole('button', { name: CARTA })).toBeNull()
  })

  it('acceso: la card c\'è e apre /challenge', async () => {
    ctrl.challenge = true
    monta()
    await userEvent.click(await screen.findByRole('button', { name: CARTA }))
    expect(screen.getByTestId('dove')).toHaveTextContent('/challenge')
  })
})
