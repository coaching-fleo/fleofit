import { describe, it, expect, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'

// «Duplica settimana con IA» dalla scheda atleta (06/12/2026): il bottone del
// calendario apre il foglio sulla settimana del giorno scelto. Il foglio è
// pigro: se l'aggancio si rompe, il bottone c'è e non succede niente.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [{ id: 'a1', name: 'Sara', surname: 'Rossi', photo_url: null, notes: null }],
    athlete_workouts: [{
      id: 'aw1', completed_date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), status: 'pending', notes: null, voice_note_url: null, athlete_id: 'a1',
      workouts: { id: 'w1', title: 'Lungo', sections: { category: 'Running', steps: [] }, coach_notes: '' },
    }],
    personal_records: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const AthleteDetail = (await import('../AthleteDetail')).default

describe('Duplica settimana dalla scheda atleta', () => {
  it('il coach apre il foglio dal calendario', async () => {
    montaPagina(<AthleteDetail />, {
      role: 'admin', user: { id: 'coach', email: 'c@f.it' }, percorso: '/athletes/a1', rotta: '/athletes/:id',
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /^Calendario/ }))
    await user.click(screen.getByRole('button', { name: /Duplica settimana con IA/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Duplica settimana' })
    expect(within(foglio).getByText('Lungo')).toBeInTheDocument()
  })
})
