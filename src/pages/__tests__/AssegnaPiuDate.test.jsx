import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Assegna un workout su più date (14/12/2026,
// docs/superpowers/specs/2026-12-14-assegna-piu-date-design.md).
// Il foglio «Assegna Workout» prende più giorni: una riga di
// `athlete_workouts` per data, e UNA notifica per atleta, sulla prima data.

const ctrl = await vi.hoisted(async () => ({ stato: {} }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{ id: 'w1', title: 'Hyrox Strength', date: '2026-09-01', coach_notes: '',
      sections: { category: 'Custom', isAutonomous: false } }],
    athlete_workouts: ctrl.stato.assegnazioni ?? [],
    athletes: [{ id: 'a1', name: 'Marco', surname: 'Rossi', photo_url: null, notes: '' }],
  }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('jspdf', () => ({ default: class {}, jsPDF: class {} }))
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn() }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))

const { AuthContext } = await import('../../App')
const WorkoutDetail = (await import('../WorkoutDetail')).default

function apri(indirizzo = '/workout/w1') {
  return render(
    <MemoryRouter initialEntries={[indirizzo]}>
      <AuthContext.Provider value={{ user: { id: 'coach', email: 'c@f.it', user_metadata: {} }, role: 'admin' }}>
        <Routes><Route path="/workout/:id" element={<WorkoutDetail />} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

const riga = (id, data) => ({ id, athlete_id: 'a1', workout_id: 'w1', completed_date: data,
  status: 'pending', notes: null, voice_note_url: null,
  athletes: { id: 'a1', name: 'Marco', surname: 'Rossi', photo_url: null } })

beforeEach(() => {
  ctrl.stato = { assegnazioni: [] }
  vi.setSystemTime(new Date('2026-09-01T09:00:00'))
  finto.supabase.functions.invoke.mockClear()
})

describe('Assegna su più date', () => {
  it('due giorni: due righe, una notifica sulla prima data', async () => {
    apri()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Hyrox Strength' })).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Marco Rossi/ })).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /Marco Rossi/ }))
    await userEvent.click(screen.getByRole('button', { name: /Procedi/ }))

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un altro giorno' }))
    await userEvent.click(screen.getByRole('button', { name: '4' }))

    expect(screen.getByRole('button', { name: /Togli mar 1 set/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Togli ven 4 set/ })).toBeInTheDocument()

    // La stessa data due volte resta una.
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un altro giorno' }))
    await userEvent.click(screen.getByRole('button', { name: '4' }))

    // Ciò che il finto restituisce all'insert: le due righe create.
    ctrl.stato.assegnazioni = [riga('n4', '2026-09-04'), riga('n1', '2026-09-01')]
    await userEvent.click(screen.getByRole('button', { name: 'Conferma (2 date)' }))

    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(1))
    const righe = finto.chiamateA('athlete_workouts', 'insert')[0].args[0]
    expect(righe.map(r => r.completed_date)).toEqual(['2026-09-01', '2026-09-04'])
    expect(righe.every(r => r.athlete_id === 'a1' && r.workout_id === 'w1' && r.status === 'pending')).toBe(true)

    const immediate = finto.supabase.functions.invoke.mock.calls
      .filter(([nome, opz]) => nome === 'send-reminders' && opz?.body?.mode === 'immediate')
    expect(immediate).toHaveLength(1)
    expect(immediate[0][1].body.record_id).toBe('n1')
  })

  it('con una data sola il bottone resta «Conferma» e la X non c\'è', async () => {
    apri()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Hyrox Strength' })).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Marco Rossi/ })).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /Marco Rossi/ }))
    await userEvent.click(screen.getByRole('button', { name: /Procedi/ }))
    expect(screen.getByRole('button', { name: 'Conferma' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Togli/ })).toBeNull()
  })
})

describe('la scheda di UNA data', () => {
  it('apre la data del link e segna lette anche le notifiche con `&aw=`', async () => {
    ctrl.stato.assegnazioni = [riga('n4', '2026-09-04'), riga('n1', '2026-09-01')]
    apri('/workout/w1?athlete_id=a1&aw=n4')
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Hyrox Strength' })).toBeInTheDocument())
    await waitFor(() => {
      const rotte = finto.chiamateA('notifications', 'in').map(c => c.args[1])
      expect(rotte).toContainEqual(['/workout/w1?athlete_id=a1', '/workout/w1?athlete_id=a1&aw=n4'])
    })
  })
})
