import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Note aggiuntive e glossario del PDF nel builder (22/12/2026): partono dalla
// base del coach, e ciò che cambia finisce in `sections.pdf` di quel workout.
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const w = (id, pdf) => ({ id, title: 'Prova · EM 30′ @8', date: '2026-12-01', coach_notes: '', creato_da: 'u1',
    sections: { category: 'Hyrox', intensity: '5', ...(pdf ? { pdf } : {}), blocks: [{ id: 'b1', type: 'EMOM', params: { interval: '1:00', rounds: '30' },
      exercises: [{ id: 'e1', name: 'Wall Balls', reps: '20', intensity: '8' }] }] } })
  const stato = { workout: 'w9' }
  const finto = fintoSupabase(() => ({
    workouts: [stato.workout === 'w-note' ? w('w-note', { note: 'Per Sara', glossario: false }) : w('w9')],
    pdf_coach: [{ coach_id: 'u1', nome_firma: 'Mario', note_finali: 'La mia base' }],
  }))
  return { ...finto, stato }
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default

async function apri(percorso) {
  finto.stato.workout = percorso.split('=')[1]
  render(
    <AuthContext.Provider value={{ user: { id: 'u1', email: 'c@x.it' }, role: 'coach' }}>
      <MemoryRouter initialEntries={[percorso]}>
        <Routes><Route path="/create" element={<CreateWorkout />} /><Route path="*" element={<p>altrove</p>} /></Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
  await screen.findByText('Wall Balls')
  return screen.findByRole('button', { name: 'Note aggiuntive e glossario' })
}
const sovrascrivi = async () => {
  await userEvent.click(screen.getByRole('button', { name: /^Salva workout/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Sovrascrivi esistente' }))
  await waitFor(() => expect(screen.getByText('altrove')).toBeInTheDocument())
  return finto.chiamateA('workouts', 'update')[0].args[0].sections
}

beforeEach(() => { localStorage.clear(); finto.chiamate.length = 0 })

describe('note aggiuntive e glossario del singolo workout', () => {
  it('trova la base già scritta, la cambia, e si salva in sections.pdf', async () => {
    const card = await apri('/create?edit=w9')
    await waitFor(() => expect(card).toHaveTextContent('La mia base'))
    expect(card).toHaveTextContent('La tua base')
    await userEvent.click(card)
    await userEvent.type(await screen.findByLabelText('Note aggiuntive'), ' e oggi piano')
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(card).toHaveTextContent('Solo per questo'))
    expect((await sovrascrivi()).pdf).toEqual({ note: 'La mia base e oggi piano' })
  })

  it('senza toccare niente non salva scelte: il workout segue la base', async () => {
    await apri('/create?edit=w9')
    expect(await sovrascrivi()).not.toHaveProperty('pdf')
  })

  it('la modifica di un workout conserva le sue note', async () => {
    const card = await apri('/create?edit=w-note')
    await waitFor(() => expect(card).toHaveTextContent('Per Sara'))
    expect((await sovrascrivi()).pdf).toEqual({ note: 'Per Sara', glossario: false })
  })

  it('la copia riparte dalla base, con il suo glossario', async () => {
    const card = await apri('/create?duplicate=w-note')
    await waitFor(() => expect(card).toHaveTextContent('La mia base'))
    expect(card).toHaveTextContent('Senza glossario')
  })
})
