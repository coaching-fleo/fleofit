import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// Il builder aperto da una lezione del centro (piano 2 del Centro, Task 6):
// il workout nasce del centro (`centro_id`), si assegna alle lezioni e si
// torna alla settimana. Se l'assegnazione fallisce il workout è già salvato:
// lo si dice, e si torna lo stesso.

const EMOM = {
  category: 'Hyrox', intensity: '5',
  blocks: [{
    id: 'b1', type: 'EMOM', params: { interval: '1:00', rounds: '30' },
    exercises: [{ id: 'e1', name: 'Wall Balls', reps: '20', intensity: '8' }],
  }],
}

const ctrl = await vi.hoisted(async () => ({ workouts: [], errori: [], assegna: null }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ workouts: ctrl.workouts, athlete_workouts: [] }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/centroDb', () => ({
  assegna: (...a) => ctrl.assegna(...a),
  leggiCentro: async () => ({ disponibile: true, centro: { id: 'c1', nome: 'CrossFit Torino' } }),
}))
vi.mock('../../lib/alert', () => ({ mostraErrore: (m) => ctrl.errori.push(m), mostraSuccesso: () => {}, mostraAlert: () => {} }))

const CreateWorkout = (await import('../CreateWorkout')).default

function Dove() { const l = useLocation(); return <p>{`qui ${l.pathname}${l.search}`}</p> }

const apri = (query) => render(
  <MemoryRouter initialEntries={[`/create?${query}`]}>
    <Routes>
      <Route path="/create" element={<CreateWorkout />} />
      <Route path="*" element={<Dove />} />
    </Routes>
  </MemoryRouter>,
)

beforeEach(() => {
  ctrl.workouts = [{ id: 'w1', title: 'Wall Ball Burner · EM 30′ @8', date: '2026-10-01', sections: EMOM, coach_notes: '' }]
  ctrl.errori = []
  ctrl.assegna = vi.fn(async (ids) => ids.length)
  finto.chiamate.length = 0
  localStorage.clear()
})

const salva = async () => {
  await waitFor(() => expect(document.querySelector('[data-codice]')).toHaveTextContent('EM 30′ @8'))
  await userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
  await waitFor(() => expect(finto.chiamateA('workouts', 'insert')).toHaveLength(1))
  return finto.chiamateA('workouts', 'insert')[0].args[0]
}

describe('il builder per le lezioni del centro', () => {
  it('dice per chi si sta creando', async () => {
    apri('duplicate=w1&centro=c1&lezioni=l1,l2&date=2026-12-10')
    expect(await screen.findByText(/Per CrossFit Torino · 2 lezioni/)).toBeInTheDocument()
  })

  it('salva con centro_id, assegna alle lezioni e torna alla settimana', async () => {
    apri('duplicate=w1&centro=c1&lezioni=l1,l2&date=2026-12-10')
    const riga = await salva()
    expect(riga.centro_id).toBe('c1')
    await waitFor(() => expect(ctrl.assegna).toHaveBeenCalledWith(['l1', 'l2'], 'w1'))
    expect(await screen.findByText('qui /centro/c1?giorno=2026-12-10')).toBeInTheDocument()
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(0)
  })

  it('partito dalla Home del centro (da=home) torna alla Home, non alla settimana', async () => {
    apri('duplicate=w1&centro=c1&lezioni=l1&date=2026-12-10&da=home')
    await salva()
    await waitFor(() => expect(ctrl.assegna).toHaveBeenCalledWith(['l1'], 'w1'))
    expect(await screen.findByText('qui /')).toBeInTheDocument()
  })

  it('assegnazione fallita: lo dice e torna lo stesso alla settimana', async () => {
    ctrl.assegna = vi.fn(async () => { throw new Error('rete') })
    apri('duplicate=w1&centro=c1&lezioni=l1&date=2026-12-10')
    await salva()
    expect(await screen.findByText('qui /centro/c1?giorno=2026-12-10')).toBeInTheDocument()
    expect(ctrl.errori).toEqual(['Workout salvato, ma non assegnato: riprova dalla lezione.'])
  })

  // Revisione finale, Important 1: una lezione sparita nel frattempo (classe
  // cambiata) fa tornare `centro_assegna` con meno righe, senza errore.
  it('lezioni sparite nel frattempo: lo dice, non vibra il successo', async () => {
    ctrl.assegna = vi.fn(async () => 0)
    apri('duplicate=w1&centro=c1&lezioni=l1,l2&date=2026-12-10')
    await salva()
    expect(await screen.findByText('qui /centro/c1?giorno=2026-12-10')).toBeInTheDocument()
    expect(ctrl.errori).toEqual(['Workout salvato, ma alcune lezioni non ci sono più: controlla la settimana.'])
  })

  // Revisione finale, Important 2: mentre si assegna, «Salva» non torna
  // cliccabile (un secondo tocco farebbe un secondo workout).
  it('mentre assegna, il salvataggio resta bloccato', async () => {
    ctrl.assegna = vi.fn(() => new Promise(() => {}))
    apri('duplicate=w1&centro=c1&lezioni=l1&date=2026-12-10')
    await salva()
    await waitFor(() => expect(ctrl.assegna).toHaveBeenCalled())
    const cta = screen.getByRole('button', { name: /Salva workout|Salvato|Salvo/ })
    expect(cta).toBeDisabled()
    await userEvent.click(cta).catch(() => {})
    expect(finto.chiamateA('workouts', 'insert')).toHaveLength(1)
  })

  it('con un atleta i parametri del centro si ignorano', async () => {
    apri('duplicate=w1&athlete_id=a1&centro=c1&lezioni=l1&date=2026-12-10')
    const riga = await salva()
    expect(riga.centro_id).toBeUndefined()
    expect(ctrl.assegna).not.toHaveBeenCalled()
    expect(screen.queryByText(/Per CrossFit Torino/)).toBeNull()
  })
})
