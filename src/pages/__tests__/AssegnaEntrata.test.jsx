import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// 21/12/2026: la finestra «Assegna Workout» della scheda atleta entrava a
// scatti — disegnava tutta la lista mentre l'animazione era ancora in corso.
// Ora mentre entra ne disegna 12, il resto a entrata finita.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: Array.from({ length: 30 }, (_, i) => ({
      id: `w${i}`, title: `Workout ${i}`, date: '2026-09-01', created_at: '2026-09-01', coach_notes: '',
      sections: { category: 'Hyrox', blocks: [] },
    })),
    athlete_workouts: [],
    athletes: [{ id: 'a1', name: 'Anna', surname: 'Bianchi', photo_url: null, notes: '' }],
    personal_records: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
vi.mock('jspdf', () => ({ default: class {}, jsPDF: class {} }))
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn() }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))

const { AuthContext } = await import('../../App')
const AthleteDetail = (await import('../AthleteDetail')).default

describe('Assegna: entrata della finestra', () => {
  it('12 righe mentre entra, tutte a entrata finita', async () => {
    render(
      <MemoryRouter initialEntries={['/athletes/a1']}>
        <AuthContext.Provider value={{ user: { id: 'coach1', email: 'c@f.it', user_metadata: {} }, role: 'coach' }}>
          <Routes><Route path="/athletes/:id" element={<AthleteDetail />} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: /^Assegna$/ })).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /^Assegna$/ }))
    await waitFor(() => expect(screen.getByText('Workout 0')).toBeInTheDocument())
    expect(screen.getAllByText(/^Workout \d+$/)).toHaveLength(12)
    await act(() => new Promise(r => setTimeout(r, 450)))
    expect(screen.getAllByText(/^Workout \d+$/)).toHaveLength(30)
  })
})
