import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// Home dell'iscritto libero (revisione finale, M9): se `mio-coach` non risponde
// mai, lo scheletro non resta fino al timeout del sistema. Il limite (6 s
// nell'app) qui è 150 ms, per non far aspettare il test.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athlete_workouts: [], notifications: [] }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))
vi.mock('../../lib/coach', async (orig) => ({ ...(await orig()), ATTESA_MIO_COACH_MS: 150 }))

const Home = (await import('../Home')).default
const libero = { ...UTENTE, user_metadata: { first_name: 'Marco', iscrizione: 'libera' } }

beforeEach(() => { window.localStorage.clear() })

describe('Home senza coach · mio-coach che non risponde', () => {
  it('passato il limite smette di aspettare: la Home di oggi, come per un «non so»', async () => {
    finto.supabase.functions.invoke.mockImplementation((nome) => nome === 'mio-coach'
      ? new Promise(() => {})
      : Promise.resolve({ data: null, error: null }))
    montaPagina(<Home />, { role: 'athlete', user: libero })
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    expect(await screen.findByText(/ti segue da oggi/i, {}, { timeout: 1500 })).toBeInTheDocument()
  })
})
