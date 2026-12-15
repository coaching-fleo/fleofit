import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { fintoSupabase } from '../../test/fintoSupabase'

const stato = { risposte: {} }
vi.mock('../../supabaseClient', async () => {
  const { fintoSupabase: f } = await import('../../test/fintoSupabase')
  return { supabase: f(() => stato.risposte).supabase }
})
vi.mock('../ResocontoAnno', () => ({ default: ({ resoconto, onChiudi }) => (
  <div role="dialog" aria-label={`Il tuo ${resoconto.anno}`}><button onClick={onChiudi}>chiudi foglio</button></div>
) }))

import FestaAtleta from '../FestaAtleta'

const fatto = (d) => ({ status: 'completed', completed_date: d, notes: '', workouts: { sections: { category: 'Hyrox', blocks: [] } } })
const cinque = ['2026-01-10', '2026-02-10', '2026-03-10', '2026-04-10', '2026-05-10'].map(fatto)

function Dove() { return <p data-testid="dove">{useLocation().search}</p> }
// `scheda` è la riga `athletes` già letta all'avvio da App.jsx: FestaAtleta non la rilegge.
const stato2 = { scheda: null }
const monta = (url = '/') => render(<MemoryRouter initialEntries={[url]}><FestaAtleta userId="u1" scheda={stato2.scheda} /><Dove /></MemoryRouter>)

describe('FestaAtleta', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); void fintoSupabase })
  afterEach(() => { vi.useRealTimers() })

  it('il compleanno usa il nome della scheda, non quello di ripiego', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 3, 12, 10) })
    stato.risposte = { athlete_workouts: [] }
    stato2.scheda = { birth_date: '1995-04-12', name: 'Mario' }
    monta()
    expect(await screen.findByText('Buon compleanno, Mario!')).toBeTruthy()
  })

  it('senza la riga (rete giù all\'avvio) niente card, e nessuna lettura di athletes', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 3, 12, 10) })
    stato.risposte = { athletes: [{ birth_date: '1995-04-12', name: 'Mario' }], athlete_workouts: [] }
    stato2.scheda = null
    monta()
    await act(async () => {})
    expect(screen.queryByText(/Buon compleanno/)).toBeNull()
  })

  it('il compleanno chiuso resta chiuso per tutta la sessione', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 3, 12, 10) })
    stato.risposte = { athlete_workouts: [] }
    stato2.scheda = { birth_date: '1995-04-12', name: 'Mario' }
    const { unmount } = monta()
    fireEvent.click(await screen.findByLabelText('Chiudi'))
    unmount()
    monta()
    await act(async () => {})
    expect(screen.queryByText(/Buon compleanno/)).toBeNull()
  })

  it('la X sull\'anno scrive la chiave, e la card non torna', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 3, 10) })
    stato.risposte = { athlete_workouts: cinque }
    stato2.scheda = { birth_date: null, name: null }
    const { unmount } = monta()
    fireEvent.click(await screen.findByLabelText('Chiudi'))
    expect(JSON.parse(localStorage.getItem('pushfit_anno_visto_u1'))).toBe(2026)
    expect(screen.queryByText('Il tuo 2026')).toBeNull()
    unmount()
    monta()
    await act(async () => {})
    expect(screen.queryByText('Il tuo 2026')).toBeNull()
  })

  it('?anno= apre il foglio; chiudendolo il parametro sparisce e, se la card era chiusa, non resta', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 15, 10) })
    localStorage.setItem('pushfit_anno_visto_u1', '2026')
    stato.risposte = { athlete_workouts: cinque }
    stato2.scheda = { birth_date: null, name: null }
    monta('/?anno=2026')
    fireEvent.click(await screen.findByText('chiudi foglio'))
    await act(async () => {})
    expect(screen.getByTestId('dove').textContent).toBe('')
    expect(screen.queryByText('Il tuo 2026')).toBeNull()
  })

  it('sotto i 5 allenamenti niente card', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 29, 10) })
    stato.risposte = { athlete_workouts: cinque.slice(0, 4) }
    stato2.scheda = { birth_date: null, name: null }
    monta()
    await act(async () => {})
    expect(screen.queryByText('Il tuo 2026')).toBeNull()
  })
})
