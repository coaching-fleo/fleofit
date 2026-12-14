import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Perché questo test esiste
// ──────────────────────────
// Un workout con `sections.challenge` è un Hyrox vero (un Cash In con le
// quattro stazioni), ma la scheda non deve aprire il timer guidato di sempre:
// apre il cronometro della PUSHFIT CHALLENGE. È il campo del workout a
// deciderlo, non l'indirizzo. E il contrario: un Hyrox normale resta com'era.

const HYROX = { category: 'Hyrox', blocks: [{ id: 1, type: 'AMRAP', params: { duration: '12:00' }, exercises: [{ name: 'Burpees' }] }] }
const CHALLENGE = {
  category: 'Hyrox', intensity: '9', challenge: 'c1', sesso: 'uomo', durataStimata: 15,
  blocks: [{ id: 1, type: 'Cash In', params: { rounds: '1' }, notes: '', exercises: [
    { id: 2, name: 'SkiErg', meters: '500m' },
    { id: 3, name: 'Sandbag Lunges', reps: '50', kg: '20' },
    { id: 4, name: 'Rowing', meters: '500m' },
    { id: 5, name: 'Wall Balls', reps: '50', kg: '6' },
  ] }],
}
const scheda = await vi.hoisted(async () => ({ sections: null }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{ id: 'w1', title: 'Scheda di prova', date: '2026-12-14', coach_notes: '', sections: scheda.sections }],
    athlete_workouts: [{ id: 'aw1', athlete_id: 'u1', workout_id: 'w1', completed_date: '2026-12-14', status: 'pending', notes: null }],
    athletes: [{ id: 'u1', name: 'Marco', surname: 'R' }],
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

beforeAll(() => {
  globalThis.Audio = class { play() { return Promise.resolve() } pause() {} }
})

function apriScheda({ utente = 'u1', ruolo = 'athlete' } = {}) {
  return render(
    <MemoryRouter initialEntries={['/workout/w1?athlete_id=u1&challenge=1']}>
      <AuthContext.Provider value={{ user: { id: utente, email: 'a@b.it', user_metadata: {} }, role: ruolo }}>
        <Routes><Route path="/workout/:id" element={<WorkoutDetail />} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

const attendi = () => waitFor(() =>
  expect(screen.getByRole('heading', { name: 'Scheda di prova' })).toBeInTheDocument())

beforeEach(() => { scheda.sections = null })

describe('la scheda di una challenge', () => {
  it('il bottone dice «Inizia la challenge» e apre il cronometro della challenge, non il timer di sempre', async () => {
    scheda.sections = CHALLENGE
    apriScheda()
    await attendi()
    expect(screen.queryByRole('button', { name: /Avvia allenamento/i })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: /Inizia la challenge/ }))

    expect(await screen.findByRole('dialog', { name: 'PUSHFIT CHALLENGE' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Via/ })).toBeInTheDocument()
    // Il timer di sempre ha «Avvia il timer»: qui non c'è.
    expect(screen.queryAllByRole('button', { name: 'Avvia il timer' })).toHaveLength(0)
  })

  it('un Hyrox senza `challenge` apre il timer di sempre', async () => {
    scheda.sections = HYROX
    apriScheda()
    await attendi()
    expect(screen.queryByRole('button', { name: /Inizia la challenge/ })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: /Avvia allenamento/i }))
    expect((await screen.findAllByRole('button', { name: 'Avvia il timer' })).length).toBeGreaterThan(0)
    expect(screen.queryByRole('dialog', { name: 'PUSHFIT CHALLENGE' })).not.toBeInTheDocument()
  })

  it('il coach sulla challenge di un atleta non può farla al suo posto, né col timer di sempre', async () => {
    // challenge_salva rifiuta chi non è l'atleta del tentativo: un coach
    // arriverebbe in fondo per leggere «Tempo non salvato».
    scheda.sections = CHALLENGE
    apriScheda({ utente: 'coach1', ruolo: 'coach' })
    await attendi()
    expect(await screen.findByText('La challenge si fa dal telefono di chi la prova')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Inizia la challenge/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Avvia allenamento/i })).not.toBeInTheDocument()
    expect(screen.queryAllByRole('button', { name: 'Avvia il timer' })).toHaveLength(0)
  })
})
