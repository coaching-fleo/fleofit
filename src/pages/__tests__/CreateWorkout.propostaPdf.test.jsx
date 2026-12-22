import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Il builder prepara la proposta del PDF (src/lib/propostaPdf.js) solo quando
// nasce un workout, e solo la prima volta (22/12/2026).
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase({ athlete_workouts: [{ id: 'aw1' }], workouts: [{ id: 'w9', title: 'Prova · EM 30′ @8', date: '2026-12-01', coach_notes: '',
    sections: { category: 'Hyrox', intensity: '5', blocks: [{ id: 'b1', type: 'EMOM', params: { interval: '1:00', rounds: '30' },
      exercises: [{ id: 'e1', name: 'Wall Balls', reps: '20', intensity: '8' }] }] } }] })
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))
vi.mock('../../lib/permessoNotifiche', async (o) => ({ ...(await o()), segnalaMomentoNotifiche: vi.fn() }))

const { segnalaMomentoNotifiche } = await import('../../lib/permessoNotifiche')
const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default
const { haPropostaPdf, segnaPropostaPdf, chiudiPropostaPdf } = await import('../../lib/propostaPdf')

async function salvaDa(percorso) {
  render(
    <AuthContext.Provider value={{ user: { id: 'u1', email: 'c@x.it' }, role: 'coach' }}>
      <MemoryRouter initialEntries={[percorso]}>
        <Routes><Route path="/create" element={<CreateWorkout />} /><Route path="*" element={<p>altrove</p>} /></Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
  await screen.findByText('Wall Balls')
  await userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
}

beforeEach(() => {
  localStorage.clear()
  segnaPropostaPdf(null)
  finto.chiamate.length = 0
  vi.clearAllMocks()
})

describe('la proposta del PDF dal builder', () => {
  it('un workout nuovo per un atleta: proposta pronta, e l’invito alle notifiche aspetta', async () => {
    await salvaDa('/create?duplicate=w9&athlete_id=a1')
    await screen.findByText('altrove')
    expect(haPropostaPdf('w9')).toBe(true)
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(1)
    expect(segnalaMomentoNotifiche).not.toHaveBeenCalled()
  })

  it('chi ha già risposto non la rivede, e le notifiche tornano come prima', async () => {
    chiudiPropostaPdf('u1')
    await salvaDa('/create?duplicate=w9&athlete_id=a1')
    await screen.findByText('altrove')
    expect(haPropostaPdf('w9')).toBe(false)
    expect(segnalaMomentoNotifiche).toHaveBeenCalledWith('coach')
  })

  it('sovrascrivere un workout non è crearlo', async () => {
    await salvaDa('/create?edit=w9')
    await userEvent.click(await screen.findByRole('button', { name: 'Sovrascrivi esistente' }))
    await waitFor(() => expect(screen.getByText('altrove')).toBeInTheDocument())
    expect(haPropostaPdf('w9')).toBe(false)
  })
})
