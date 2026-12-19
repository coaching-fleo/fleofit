import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'
import { nascondiEsempio } from '../../lib/atletaEsempio'
import { Routes, Route } from 'react-router-dom'

// Marco, l'atleta di esempio, sta in cima alla lista ma solo sul dispositivo:
// non entra nei conteggi e al tocco apre /athletes/esempio.

const dati = await vi.hoisted(async () => ({ atleti: [], assegnazioni: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athletes: dati.atleti, athlete_workouts: dati.assegnazioni }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const Athletes = (await import('../Athletes')).default

const atleta = (id, name, surname) =>
  ({ id, name, surname, weight: 78, height: 182, birth_date: '1995-01-10', notes: '', deleted_at: null })

const monta = () => montaPagina(
  <Routes>
    <Route path="/" element={<Athletes />} />
    <Route path="/athletes/:id" element={<p>Scheda aperta</p>} />
  </Routes>,
  { role: 'coach' })

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(new Date('2026-08-26T10:00:00'))
  dati.atleti = [atleta('a', 'Andrea', 'Bianchi'), atleta('b', 'Chiara', 'Donati')]
  dati.assegnazioni = []
  nascondiEsempio('u1', false)
})
afterEach(() => { vi.useRealTimers() })

describe('Lista atleti con Marco', () => {
  it('Marco è la prima riga, con la pillola Esempio', async () => {
    monta()
    const riga = await screen.findByRole('button', { name: /Marco/ })
    expect(riga).toHaveAttribute('data-guida', 'atleta-esempio')
    expect(within(riga).getByText('Esempio')).toBeInTheDocument()
    const righe = screen.getAllByRole('button').filter(b => /Marco|Andrea|Chiara/.test(b.textContent))
    expect(righe[0]).toBe(riga)
  })

  it('con Marco nascosto non compare', async () => {
    nascondiEsempio('u1', true)
    monta()
    expect(await screen.findByText('Andrea Bianchi')).toBeInTheDocument()
    expect(screen.queryByText('Marco')).not.toBeInTheDocument()
  })

  it('non entra nel conteggio della testata', async () => {
    monta()
    expect(await screen.findByText('2 atleti')).toBeInTheDocument()
  })

  it('con la ricerca di un altro nome sparisce', async () => {
    monta()
    await screen.findByRole('button', { name: /Marco/ })
    await userEvent.type(screen.getByPlaceholderText('Cerca nome o cognome'), 'chiara')
    expect(screen.queryByText('Marco')).not.toBeInTheDocument()
  })

  it('al tocco apre /athletes/esempio', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: /Marco/ }))
    expect(await screen.findByText('Scheda aperta')).toBeInTheDocument()
  })

  it('un coach senza atleti vede Marco e non il vuoto', async () => {
    dati.atleti = []
    monta()
    expect(await screen.findByRole('button', { name: /Marco/ })).toBeInTheDocument()
    expect(screen.queryByText('Nessun atleta ancora')).not.toBeInTheDocument()
  })
})
