import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// La scheda del workout di una lezione del centro (piano 3, Task 6).
// La riga dell'atleta di una lezione punta al SEGNAPOSTO del centro
// (`workout_id`), il workout vero sta in `workout_lezione`: aperta con
// `?lezione=<id>`, la scheda cerca la riga per lezione, non per workout.
// Senza `athlete_id` è l'anteprima: si vede il contenuto, non «Segna come completato».

const ctrl = await vi.hoisted(async () => ({ stato: 'pending', giorno: '2026-12-01' }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{ id: 'w-lez', title: 'WOD del centro', date: '2026-12-08', coach_notes: 'Corsa facile', sections: { category: 'Custom', isAutonomous: true } }],
    athlete_workouts: [{
      id: 'aw-l1', athlete_id: 'u1', workout_id: 'w-segnaposto', lezione_id: 'l1', workout_lezione: 'w-lez',
      completed_date: ctrl.giorno, status: ctrl.stato, notes: null, voice_note_url: null,
      athletes: { id: 'u1', name: 'Elisa', surname: 'Conti', photo_url: null },
    }],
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

function apri(percorso) {
  return render(
    <MemoryRouter initialEntries={[percorso]}>
      <AuthContext.Provider value={{ user: { id: 'u1', email: 'a@b.it', user_metadata: {} }, role: 'athlete' }}>
        <Routes><Route path="/workout/:id" element={<WorkoutDetail />} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

const attendi = () => waitFor(() =>
  expect(screen.getByRole('heading', { name: 'WOD del centro' })).toBeInTheDocument())

/** I filtri `eq` sulle letture di athlete_workouts, come coppie [colonna, valore]. */
const filtri = () => finto.chiamateA('athlete_workouts', 'eq').map(c => c.args)

beforeEach(() => {
  finto.chiamate.length = 0
  ctrl.stato = 'pending'
  localStorage.clear()
  window.localStorage.setItem('pushfit_come_stai_saltato', JSON.stringify(new Date().toLocaleDateString('sv-SE')))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('la scheda di una lezione', () => {
  it('con ?lezione= cerca la riga per lezione, non per workout', async () => {
    apri('/workout/w-lez?athlete_id=u1&lezione=l1')
    await attendi()
    await waitFor(() => expect(filtri()).toContainEqual(['lezione_id', 'l1']))
    expect(filtri()).toContainEqual(['athlete_id', 'u1'])
    expect(filtri().some(([col]) => col === 'workout_id')).toBe(false)
  })

  it('la riga trovata è quella dell\'atleta: «Segna come completato» c\'è', async () => {
    apri('/workout/w-lez?athlete_id=u1&lezione=l1')
    await attendi()
    expect(await screen.findByRole('button', { name: /Segna come completato/ })).toBeInTheDocument()
  })

  it('cambiare lo stato aggiorna la riga della lezione', async () => {
    ctrl.stato = 'completed'
    apri('/workout/w-lez?athlete_id=u1&lezione=l1')
    await attendi()
    await userEvent.click(await screen.findByRole('button', { name: 'Altre azioni' }))
    await userEvent.click(await screen.findByText('Segna come da fare'))
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'update')).toHaveLength(1))
    expect(filtri()).toContainEqual(['id', 'aw-l1'])
  })

  it('la cache della riga porta anche la lezione', async () => {
    apri('/workout/w-lez?athlete_id=u1&lezione=l1')
    await attendi()
    await waitFor(() => expect(localStorage.getItem('pushfit_cache_aw_w-lez_u1_l1')).not.toBeNull())
    expect(localStorage.getItem('pushfit_cache_aw_w-lez_u1')).toBeNull()
  })

  it('anteprima (senza athlete_id): il contenuto sì, il completamento no', async () => {
    apri('/workout/w-lez')
    await attendi()
    expect(screen.queryByRole('button', { name: /Segna come completato/ })).toBeNull()
  })

  it('senza ?lezione= la scheda di sempre: la riga si cerca per workout', async () => {
    apri('/workout/w-lez?athlete_id=u1')
    await attendi()
    await waitFor(() => expect(filtri()).toContainEqual(['workout_id', 'w-lez']))
    expect(filtri().some(([col]) => col === 'lezione_id')).toBe(false)
  })
})

// La spec (§ «Uscita dal centro»): il coach personal vede che un allenamento è
// stato fatto al centro, non il contenuto; e le notifiche del centro sono fuori
// da questo lavoro. Quindi una lezione non manda «Marco ha completato <titolo>».
// E non si sposta di giorno: è una lezione prenotata, con la sua ora.
describe('una lezione non è un allenamento del personal', () => {
  const notificheCoach = () => finto.supabase.functions.invoke.mock.calls
    .filter(([, o]) => o?.body?.mode === 'coach_notification')

  beforeEach(() => { finto.supabase.functions.invoke.mockClear() })

  const completa = async (percorso) => {
    apri(percorso)
    await attendi()
    await userEvent.click(await screen.findByRole('button', { name: 'Segna come completato' }))
    await userEvent.click(await screen.findByRole('button', { name: /Fatto!/ }))
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'update')).toHaveLength(1))
  }

  it('segnata fatta: nessuna notifica al coach', async () => {
    await completa('/workout/w-lez?athlete_id=u1&lezione=l1')
    await new Promise(r => setTimeout(r, 50))
    expect(notificheCoach()).toEqual([])
  })

  it('un allenamento del personal, invece, la manda', async () => {
    await completa('/workout/w-lez?athlete_id=u1')
    await waitFor(() => expect(notificheCoach()).toHaveLength(1))
  })

  it('la nota su una lezione fatta: nessuna notifica al coach', async () => {
    ctrl.stato = 'completed'
    apri('/workout/w-lez?athlete_id=u1&lezione=l1')
    await attendi()
    await userEvent.type(screen.getByLabelText('Le tue note'), 'Dura')
    await userEvent.click(screen.getByRole('button', { name: 'Conferma note' }))
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'update')).toHaveLength(1))
    await new Promise(r => setTimeout(r, 50))
    expect(notificheCoach()).toEqual([])
  })

  it('niente «Sposta a un altro giorno»', async () => {
    apri('/workout/w-lez?athlete_id=u1&lezione=l1')
    await attendi()
    await userEvent.click(await screen.findByRole('button', { name: 'Altre azioni' }))
    await screen.findByText('Esporta PDF')
    expect(screen.queryByText('Sposta a un altro giorno')).toBeNull()
  })

  // «Come stai oggi» è del coach personal (spec: «il centro vede … nient'altro
  // (no Come stai)»; l'atleta solo centro non ha nessuno che lo legga).
  it('niente «Come stai oggi?» su una lezione', async () => {
    localStorage.removeItem('pushfit_come_stai_saltato')
    apri('/workout/w-lez?athlete_id=u1&lezione=l1')
    await attendi()
    await screen.findByRole('button', { name: 'Segna come completato' })
    expect(screen.queryByText('Come stai oggi?')).toBeNull()
  })

  it('su un allenamento del personal «Come stai oggi?» c\'è', async () => {
    localStorage.removeItem('pushfit_come_stai_saltato')
    apri('/workout/w-lez?athlete_id=u1')
    await attendi()
    expect(await screen.findByText('Come stai oggi?')).toBeInTheDocument()
  })

  it('un allenamento del personal si sposta', async () => {
    apri('/workout/w-lez?athlete_id=u1')
    await attendi()
    await userEvent.click(await screen.findByRole('button', { name: 'Altre azioni' }))
    expect(await screen.findByText('Sposta a un altro giorno')).toBeInTheDocument()
  })
})
