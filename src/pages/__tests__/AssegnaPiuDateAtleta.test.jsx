import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'

// Assegna su più date anche dalla scheda dell'atleta (14/12/2026): si scelgono
// i workout, poi i giorni. Una riga per workout e per data; una notifica per
// workout, sulla sua prima data.

const dati = await vi.hoisted(async () => ({ libreria: [], assegnazioni: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [{ id: 'a1', name: 'Marco', surname: 'Ferrero', photo_url: null, notes: null }],
    athlete_workouts: dati.assegnazioni,
    workouts: dati.libreria,
    personal_records: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))

const AthleteDetail = (await import('../AthleteDetail')).default

const comeCoach = () => montaPagina(<AthleteDetail />, {
  role: 'admin', user: { id: 'coach', email: 'c@f.it' },
  percorso: '/athletes/a1', rotta: '/athletes/:id',
})

beforeEach(() => {
  vi.setSystemTime(new Date('2026-09-01T09:00:00'))
  dati.assegnazioni = []
  dati.libreria = [{ id: 'lib1', title: 'Lento con bici', date: '2026-09-01', created_at: '2026-09-01', sections: {
    category: 'Running', steps: [{ type: 'run', duration: '5 km', pace: 'Z2' }] } }]
  finto.supabase.functions.invoke.mockClear()
})

describe('Assegna su più date dalla scheda atleta', () => {
  it('un workout su due giorni: due righe, una notifica', async () => {
    comeCoach()
    await waitFor(() => expect(screen.getByRole('heading', { name: /Marco Ferrero/ })).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /^Assegna$/ }))
    await userEvent.click(await screen.findByText('Lento con bici'))
    await userEvent.click(screen.getByRole('button', { name: /Procedi \(1\)/ }))

    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi un altro giorno' }))
    await userEvent.click(screen.getByRole('button', { name: '4' }))
    expect(screen.getByRole('button', { name: /Togli mar 1 set/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Togli ven 4 set/ })).toBeInTheDocument()

    // Ciò che il finto restituisce all'insert: le due righe create.
    dati.assegnazioni = [
      { id: 'n4', athlete_id: 'a1', workout_id: 'lib1', completed_date: '2026-09-04', status: 'pending' },
      { id: 'n1', athlete_id: 'a1', workout_id: 'lib1', completed_date: '2026-09-01', status: 'pending' },
    ]
    await userEvent.click(screen.getByRole('button', { name: 'Conferma (2 date)' }))

    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(1))
    const righe = finto.chiamateA('athlete_workouts', 'insert')[0].args[0]
    expect(righe.map(r => r.completed_date)).toEqual(['2026-09-01', '2026-09-04'])
    expect(righe.every(r => r.athlete_id === 'a1' && r.workout_id === 'lib1' && r.status === 'pending')).toBe(true)

    const immediate = finto.supabase.functions.invoke.mock.calls
      .filter(([nome, opz]) => nome === 'send-reminders' && opz?.body?.mode === 'immediate')
    expect(immediate).toHaveLength(1)
    expect(immediate[0][1].body.record_id).toBe('n1')
  })
})
