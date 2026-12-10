import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Statistiche d'uso (spec §5.1): gli eventi del builder. Il perché dei test: un
// evento agganciato al TOCCO invece che all'ESITO conta anche i salvataggi falliti,
// e un `da` sbagliato (o con dentro il titolo) falsa o viola il patto sulla privacy.
// `traccia` è finta: si guarda COSA il builder dice, non cosa PostHog manda.

const ctrl = await vi.hoisted(async () => ({ stato: {} }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ workouts: ctrl.stato.workouts, modelli_blocco: ctrl.stato.modelli }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))

const { traccia } = await import('../../lib/avvioStatistiche')
const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default

const EMOM = {
  category: 'Hyrox', intensity: '5',
  blocks: [{ id: 'b1', type: 'EMOM', params: { interval: '1:00', rounds: '30' },
    exercises: [{ id: 'e1', name: 'Wall Balls', reps: '20', intensity: '8' }] }],
}
const SALVATO = { id: 'w9', title: 'x', date: '2026-12-01', sections: EMOM, coach_notes: '' }

const monta = (percorso = '/create') => render(
  <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
    <MemoryRouter initialEntries={[percorso]}>
      <Routes><Route path="/create" element={<CreateWorkout />} /><Route path="*" element={<p>altrove</p>} /></Routes>
    </MemoryRouter>
  </AuthContext.Provider>
)

async function scegliBlocco(tipo) {
  const fuoriDalFoglio = screen.queryAllByRole('button', { name: /Aggiungi blocco|Scegli il blocco/ }).find(b => !b.closest('[role="dialog"]'))
  await userEvent.click(fuoriDalFoglio)
  await userEvent.click(screen.getByText(tipo))
  const nelFoglio = () => screen.queryAllByRole('button', { name: 'Aggiungi blocco' }).filter(b => b.closest('[role="dialog"]'))
  await userEvent.click(nelFoglio()[0])
  await waitFor(() => expect(nelFoglio()).toHaveLength(0))
}
const salva = () => userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
const fromOriginale = finto.supabase.from.getMockImplementation()
const chiamate = (nome) => traccia.mock.calls.filter(c => c[0] === nome)

beforeEach(() => {
  traccia.mockClear()
  finto.supabase.from.mockImplementation(fromOriginale)
  finto.chiamate.length = 0
  finto.supabase.functions.invoke.mockReset()
  finto.supabase.functions.invoke.mockResolvedValue({ data: null, error: null })
  ctrl.stato.workouts = [SALVATO]
  ctrl.stato.modelli = [{ id: 'm1' }]
  localStorage.clear()
})

describe('workout_creato', () => {
  it('da zero: categoria e da «zero», dopo l\'insert riuscito', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    await scegliBlocco('EMOM')
    expect(chiamate('workout_creato')).toHaveLength(0)
    await salva()
    await waitFor(() => expect(chiamate('workout_creato')).toHaveLength(1))
    expect(chiamate('workout_creato')[0][1]).toEqual({ categoria: 'Hyrox', da: 'zero' })
  })

  it('una copia («duplica») dice da «duplica»', async () => {
    ctrl.stato.workouts = [{ ...SALVATO, id: 'w1', title: 'Wall Ball Burner · EM 30′ @8' }]
    monta('/create?duplicate=w1')
    await waitFor(() => expect(document.querySelector('[data-codice]')).toHaveTextContent('EM 30′ @8'))
    await salva()
    await waitFor(() => expect(chiamate('workout_creato')).toHaveLength(1))
    expect(chiamate('workout_creato')[0][1]).toEqual({ categoria: 'Hyrox', da: 'duplica' })
  })

  it('l\'insert che fallisce NON conta: l\'evento segue l\'esito, non il tocco', async () => {
    // Un'insert in errore: la tabella `workouts` risponde con un errore.
    const { fintoSupabase } = await import('../../test/fintoSupabase')
    const guasto = fintoSupabase({ workouts: [SALVATO] }, { erroreSu: ['workouts'] })
    finto.supabase.from.mockImplementation(guasto.supabase.from)
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    await scegliBlocco('EMOM')
    await salva()
    await waitFor(() => expect(guasto.chiamateA('workouts', 'insert')).toHaveLength(1))
    expect(chiamate('workout_creato')).toHaveLength(0)
  })

  it('in modifica («sovrascrivi») non è un workout creato', async () => {
    ctrl.stato.workouts = [{ ...SALVATO, title: 'Wall Ball Burner · EM 30′ @8' }]
    monta('/create?edit=w9')
    await waitFor(() => expect(document.querySelector('[data-codice]')).toHaveTextContent('EM 30′ @8'))
    await salva()
    await userEvent.click(await screen.findByRole('button', { name: 'Sovrascrivi esistente' }))
    await waitFor(() => expect(finto.chiamateA('workouts', 'update')).toHaveLength(1))
    expect(chiamate('workout_creato')).toHaveLength(0)
  })
})

describe('«Genera con IA»', () => {
  async function genera(risposta) {
    finto.supabase.functions.invoke.mockImplementation(() => risposta)
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    await userEvent.click(screen.getByRole('button', { name: /Genera con IA/ }))
    const foglio = screen.getByRole('dialog', { name: 'Genera con IA' })
    await userEvent.type(within(foglio).getByRole('textbox'), 'emom da 12')
    await userEvent.click(screen.getByRole('button', { name: /Genera workout/ }))
  }

  it('riuscita: ia_generata ok, e il workout salvato dopo dice da «ia»', async () => {
    await genera(Promise.resolve({
      data: { blocks: [{ type: 'EMOM', params: { interval: '1:00', rounds: '12' }, exercises: [{ name: 'Burpees', reps: '15' }] }] },
      error: null,
    }))
    await waitFor(() => expect(chiamate('ia_generata')).toHaveLength(1))
    expect(chiamate('ia_generata')[0][1]).toEqual({ categoria: 'Hyrox', esito: 'ok' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Genera con IA' })).toBeNull())
    await salva()
    await waitFor(() => expect(chiamate('workout_creato')).toHaveLength(1))
    expect(chiamate('workout_creato')[0][1]).toEqual({ categoria: 'Hyrox', da: 'ia' })
  })

  it('fallita: ia_generata errore, senza il testo dell\'errore', async () => {
    await genera(Promise.resolve({ data: null, error: { message: 'quota finita con testo privato' } }))
    await waitFor(() => expect(chiamate('ia_generata')).toHaveLength(1))
    expect(chiamate('ia_generata')[0][1]).toEqual({ categoria: 'Hyrox', esito: 'errore' })
  })
})

describe('modello_salvato', () => {
  it('dopo il salvataggio del modello, con la sua categoria e niente altro', async () => {
    monta('/create?modello=nuovo&categoria=Hyrox')
    await scegliBlocco('EMOM')
    await userEvent.click(screen.getByRole('button', { name: 'Salva modello' }))
    await waitFor(() => expect(chiamate('modello_salvato')).toHaveLength(1))
    expect(chiamate('modello_salvato')[0][1]).toEqual({ categoria: 'Hyrox' })
  })
})

// Statistiche d'uso, imbuto `crea_workout` (spec §5.2) e fogli chiusi subito (§5.3).
describe('imbuto crea_workout', () => {
  const passi = () => chiamate('crea_workout').map(c => c[1].passo)

  it('nuovo: aperto → primo_blocco → salvato, e uscendo poi niente altro', async () => {
    const { unmount } = monta()
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    expect(passi()).toEqual(['aperto'])
    await scegliBlocco('EMOM')
    expect(passi()).toEqual(['aperto', 'primo_blocco'])
    await salva()
    await waitFor(() => expect(passi()).toEqual(['aperto', 'primo_blocco', 'salvato']))
    unmount()
    expect(passi()).toEqual(['aperto', 'primo_blocco', 'salvato'])
  })

  it('uscito senza salvare: abbandonato', async () => {
    const { unmount } = monta()
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    unmount()
    expect(passi()).toEqual(['aperto', 'abbandonato'])
  })

  it('un salvataggio fallito, poi l\'uscita: abbandonato, mai salvato', async () => {
    const { fintoSupabase } = await import('../../test/fintoSupabase')
    const guasto = fintoSupabase({ workouts: [SALVATO] }, { erroreSu: ['workouts'] })
    finto.supabase.from.mockImplementation(guasto.supabase.from)
    const { unmount } = monta()
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    await scegliBlocco('EMOM')
    await salva()
    await waitFor(() => expect(guasto.chiamateA('workouts', 'insert')).toHaveLength(1))
    unmount()
    expect(passi()).toEqual(['aperto', 'primo_blocco', 'abbandonato'])
  })

  it('in modifica e in modalità modello l\'imbuto non c\'è', async () => {
    ctrl.stato.workouts = [{ ...SALVATO, title: 'Wall Ball Burner · EM 30′ @8' }]
    const modifica = monta('/create?edit=w9')
    await waitFor(() => expect(document.querySelector('[data-codice]')).toHaveTextContent('EM 30′ @8'))
    modifica.unmount()
    const modello = monta('/create?modello=nuovo&categoria=Hyrox')
    await scegliBlocco('EMOM')
    modello.unmount()
    expect(chiamate('crea_workout')).toEqual([])
  })

  it('«Aggiungi blocco» chiuso subito con la X: foglio_chiuso_subito; scelto un blocco no', async () => {
    monta()
    await userEvent.click(screen.getByRole('button', { name: /Hyrox/ }))
    await scegliBlocco('EMOM')
    expect(chiamate('foglio_chiuso_subito')).toEqual([])
    const fuoriDalFoglio = screen.queryAllByRole('button', { name: /Aggiungi blocco/ }).find(b => !b.closest('[role="dialog"]'))
    await userEvent.click(fuoriDalFoglio)
    await userEvent.click(screen.getByRole('button', { name: 'Chiudi' }))
    expect(chiamate('foglio_chiuso_subito')).toEqual([['foglio_chiuso_subito', { foglio: 'aggiungi_blocco' }]])
  })
})
