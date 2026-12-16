import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Il segno degli scheletri (`sections.scheletro`) sta sul workout assegnato.
// Sovrascrivendolo è ancora la stessa copia, e il segno resta; «Salva come
// nuovo» fa un workout diverso, che non è una copia dell'invio.

const SEGNO = { invio: 'i1', giorno: '2026-12-21', seduta: 0, gruppo: 'g1' }
const stato = await vi.hoisted(async () => ({ scritture: [] }))

vi.mock('../../supabaseClient', () => {
  const WORKOUT = {
    id: 'w1', title: 'Motore lungo', date: '2026-12-21', coach_notes: '',
    sections: {
      intensity: '7', category: 'Hyrox',
      blocks: [{ id: 0.11, type: 'EMOM', params: { interval: '1:00', rounds: '12' }, exercises: [
        { id: 0.12, name: 'Wall Balls', reps: '15', kg: '6', intensity: '8' },
      ] }],
      scheletro: { invio: 'i1', giorno: '2026-12-21', seduta: 0, gruppo: 'g1' },
    },
  }
  const catena = (tabella) => {
    let ultima = null
    const c = {
      select: () => c,
      eq: () => c,
      order: () => c,
      limit: () => Promise.resolve({ data: [], error: null }),
      single: () => Promise.resolve({
        data: ultima === 'insert' ? { id: 'nuovo' } : tabella === 'workouts' ? WORKOUT : null, error: null,
      }),
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      insert: (r) => { ultima = 'insert'; stato.scritture.push({ tabella, metodo: 'insert', r }); return c },
      update: (r) => { stato.scritture.push({ tabella, metodo: 'update', r }); return c },
      delete: () => c,
      then: (ok, ko) => Promise.resolve({ data: [], error: null }).then(ok, ko),
    }
    return c
  }
  return {
    supabase: {
      from: (t) => catena(t),
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
      functions: { invoke: () => Promise.resolve({ data: null, error: null }) },
    },
  }
})
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default

const monta = () => render(
  <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
    <MemoryRouter initialEntries={['/create?edit=w1']}>
      <Routes>
        <Route path="/create" element={<CreateWorkout />} />
        <Route path="*" element={<p>altrove</p>} />
      </Routes>
    </MemoryRouter>
  </AuthContext.Provider>
)

const scrittureSu = (tabella, metodo) => stato.scritture.filter(s => s.tabella === tabella && s.metodo === metodo)

async function apriSalvataggio() {
  monta()
  await screen.findByText('Wall Balls')
  await userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
  await screen.findByText('Sovrascrivi esistente')
}

beforeEach(() => { stato.scritture.length = 0; localStorage.clear() })

describe('il segno dello scheletro nel builder', () => {
  it('«Sovrascrivi» tiene il segno del workout caricato', async () => {
    await apriSalvataggio()
    await userEvent.click(screen.getByRole('button', { name: 'Sovrascrivi esistente' }))
    await screen.findByText('altrove')
    const upd = scrittureSu('workouts', 'update')
    expect(upd).toHaveLength(1)
    expect(upd[0].r.sections.scheletro).toEqual(SEGNO)
  })

  it('«Salva come nuovo» non lo porta', async () => {
    await apriSalvataggio()
    await userEvent.click(screen.getByRole('button', { name: 'Salva come nuovo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Conferma' }))
    await screen.findByText('altrove')
    const ins = scrittureSu('workouts', 'insert')
    expect(ins).toHaveLength(1)
    expect('scheletro' in ins[0].r.sections).toBe(false)
  })

  it('«Sovrascrivi» dopo aver ripristinato la bozza tiene il segno', async () => {
    localStorage.setItem('pushfit_workout_draft', JSON.stringify({
      sourceId: 'w1', modo: 'modifica', title: 'Titolo della bozza', date: '2026-12-21', workoutIntensity: '7',
      category: 'Hyrox', coachNotes: '', runningSteps: [], gymGroups: [],
      blocks: [{ id: 0.11, type: 'EMOM', params: { interval: '1:00', rounds: '12' }, exercises: [
        { id: 0.12, name: 'Burpees', reps: '15', kg: '6', intensity: '8' },
      ] }],
    }))
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Conferma' }))
    await screen.findByText('Titolo della bozza')
    await userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sovrascrivi esistente' }))
    await screen.findByText('altrove')
    expect(scrittureSu('workouts', 'update')[0].r.sections.scheletro).toEqual(SEGNO)
  })
})
