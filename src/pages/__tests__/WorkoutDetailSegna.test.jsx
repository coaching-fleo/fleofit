import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// Il link `&segna=1` del promemoria della sera «Hai fatto l'allenamento di
// oggi?» (21/12/2026, send-reminders/promemoria.ts): apre il «Com'è andata?»
// all'atleta, una volta, solo se l'allenamento non è segnato.

const ctrl = await vi.hoisted(async () => ({ stato: {} }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{ id: 'w1', title: 'Hyrox Strength #1', date: '2026-08-28', coach_notes: '', sections: ctrl.stato.sections }],
    athlete_workouts: ctrl.stato.assegnazioni,
    athletes: [{ id: 'u1', name: 'Marco', surname: 'Rinaldi' }],
    garmin_attivita: ctrl.stato.garmin,
  }), { erroreSu: () => ctrl.stato.erroreSu || [] })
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

const HYROX = {
  category: 'Hyrox', intensity: '8',
  blocks: [{ id: 'b1', type: 'WarmUp', params: { duration: '8:00' }, exercises: [] }],
}

const assegnazione = (notes = null, status = 'completed') => ([{
  id: 'aw1', athlete_id: 'u1', workout_id: 'w1', completed_date: '2026-08-28',
  status, notes, voice_note_url: null,
  athletes: { id: 'u1', name: 'Marco', surname: 'Rinaldi', photo_url: null },
}])

let ultimoUrl = ''
function Url() {
  const l = useLocation()
  ultimoUrl = l.pathname + l.search
  return null
}

function apri({ ruolo = 'athlete', utente = 'u1', url = '/workout/w1?athlete_id=u1' } = {}) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <AuthContext.Provider value={{ user: { id: utente, email: 'a@b.it', user_metadata: {} }, role: ruolo }}>
        <Routes><Route path="/workout/:id" element={<><WorkoutDetail /><Url /></>} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

const attendi = () => waitFor(() =>
  expect(screen.getByRole('heading', { name: 'Hyrox Strength #1' })).toBeInTheDocument())

beforeEach(() => {
  ctrl.stato = { sections: HYROX, assegnazioni: assegnazione(null, 'pending'), garmin: [] }
  finto.chiamate.length = 0
  window.localStorage.setItem('pushfit_come_stai_saltato', JSON.stringify(new Date().toLocaleDateString('sv-SE')))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('il link del promemoria della sera (&segna=1)', () => {
  it('all\'atleta con l\'allenamento non segnato apre il foglio, e il parametro se ne va', async () => {
    apri({ url: '/workout/w1?athlete_id=u1&segna=1' })
    await attendi()
    expect(await screen.findByRole('button', { name: /Fatto!/ })).toBeInTheDocument()
    await waitFor(() => expect(ultimoUrl).toBe('/workout/w1?athlete_id=u1'))
  })

  it('🔴 «Annulla» chiude e basta: niente recap di un allenamento non fatto', async () => {
    const utente = userEvent.setup()
    apri({ url: '/workout/w1?athlete_id=u1&segna=1' })
    await attendi()
    await screen.findByRole('button', { name: /Fatto!/ })
    await utente.click(screen.getByRole('button', { name: 'Annulla' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /Fatto!/ })).not.toBeInTheDocument())
    expect(screen.queryByRole('dialog', { name: /Recap/ })).not.toBeInTheDocument()
  })

  it('già segnato (magari dall\'orologio): nessun foglio', async () => {
    ctrl.stato.assegnazioni = assegnazione('[RPE: 7/10]\n', 'completed')
    apri({ url: '/workout/w1?athlete_id=u1&segna=1' })
    await attendi()
    await waitFor(() => expect(ultimoUrl).toBe('/workout/w1?athlete_id=u1'))
    expect(screen.queryByRole('button', { name: /Fatto!/ })).not.toBeInTheDocument()
  })

  it('il coach che apre lo stesso link non segna per l\'atleta', async () => {
    apri({ ruolo: 'admin', utente: 'c1', url: '/workout/w1?athlete_id=u1&segna=1' })
    await attendi()
    await waitFor(() => expect(ultimoUrl).toBe('/workout/w1?athlete_id=u1'))
    expect(screen.queryByRole('button', { name: /Fatto!/ })).not.toBeInTheDocument()
  })
})
