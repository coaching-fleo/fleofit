import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// Il «+» del calendario dell'atleta (23/12/2026): prima apriva solo «Nuovo
// evento», e un allenamento libero si aggiungeva solo dalla Home.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ workouts: [{ id: 'w-nuovo' }], athlete_workouts: [] }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const Calendar = (await import('../Calendar')).default

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(new Date(2026, 11, 23, 10))
  localStorage.clear()
  finto.chiamate.length = 0
  finto.supabase.functions.invoke.mockClear()
})
afterEach(() => vi.useRealTimers())

const avvisi = () => finto.supabase.functions.invoke.mock.calls.filter(([nome]) => nome === 'send-reminders')

async function aggiungiIlGiorno28(user) {
  const u = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  montaPagina(<Calendar />, { role: 'athlete', user })
  await u.click(await screen.findByRole('button', { name: /28 dicembre/i }))
  await u.click(screen.getByRole('button', { name: 'Aggiungi un allenamento o un evento' }))
  await u.click(await screen.findByRole('button', { name: /^Allenamento libero/ }))
  await u.click(await screen.findByRole('button', { name: 'Conferma' }))
  await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(1))
  return finto.chiamateA('athlete_workouts', 'insert')[0].args[0]
}

it('aggiunge il libero al giorno scelto, da fare, e avvisa il coach', async () => {
  const riga = await aggiungiIlGiorno28(UTENTE)
  expect(riga).toMatchObject({ workout_id: 'w-nuovo', completed_date: '2026-12-28', status: 'pending' })
  await waitFor(() => expect(avvisi()).toHaveLength(1))
  expect(avvisi()[0][1].body).toMatchObject({ action: 'custom_workout', programmato: true })
  // Salvato, il foglio si chiude.
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Conferma' })).not.toBeInTheDocument())
})

it('chi non ha un coach lo aggiunge lo stesso, senza avvisare nessuno', async () => {
  const libero = { ...UTENTE, user_metadata: { first_name: 'Lia', iscrizione: 'libera' } }
  localStorage.setItem(`pushfit_coach_${UTENTE.id}`, JSON.stringify({ haCoach: false, nome: null }))
  const riga = await aggiungiIlGiorno28(libero)
  expect(riga.completed_date).toBe('2026-12-28')
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Conferma' })).not.toBeInTheDocument())
  expect(avvisi()).toHaveLength(0)
})

it('per il coach il «+» resta l\'evento', async () => {
  montaPagina(<Calendar />, { role: 'coach' })
  expect(await screen.findByRole('button', { name: 'Aggiungi un evento o una gara' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Aggiungi un allenamento o un evento' })).not.toBeInTheDocument()
})
