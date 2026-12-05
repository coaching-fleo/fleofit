import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// Le lezioni del centro nello Storico dell'atleta (piano 3, Task 7).
// La riga di una lezione punta al SEGNAPOSTO («Allenamento al …», Custom
// autonomo): lo Storico mostra invece il workout vero (`workout_lezione`,
// letto a parte), con la pillola del centro, e lo apre sulla riga della lezione.

const dati = await vi.hoisted(async () => ({ centro: null, workouts: [], assegnazioni: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ workouts: dati.workouts, athlete_workouts: dati.assegnazioni }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../useCentroAtleta', () => ({ useCentroAtleta: () => dati.centro }))

const WorkoutsArchive = (await import('../WorkoutsArchive')).default

const SEGNAPOSTO = { id: 'w-seg', title: 'Allenamento al CrossFit Demo', date: '2026-11-01', sections: { category: 'Custom', isAutonomous: true, segnapostoCentro: true } }
const VERO = { id: 'w-lez', title: 'WOD Murph', date: '2026-11-20', centro_id: 'c1', sections: { category: 'Hyrox', blocks: [] } }

const lezione = (extra) => ({
  id: 'aw-l1', completed_date: '2026-11-20', status: 'completed', created_at: '2026-11-19T10:00:00Z',
  lezione_id: 'l1', workout_lezione: 'w-lez', workouts: SEGNAPOSTO, ...extra,
})

function Dove() { const l = useLocation(); return <p>{`qui ${l.pathname}${l.search}`}</p> }
const apri = () => montaPagina(
  <Routes>
    <Route path="/storico" element={<WorkoutsArchive storico />} />
    <Route path="*" element={<Dove />} />
  </Routes>, { percorso: '/storico', rotta: '*', role: 'athlete' })

beforeEach(() => {
  finto.chiamate.length = 0
  dati.centro = { tipo: 'entrambi', centri: [{ id: 'c1', nome: 'CrossFit Demo', stato: 'attivo' }] }
  dati.workouts = [VERO]
  dati.assegnazioni = [lezione()]
})

describe('lo Storico con le lezioni del centro', () => {
  it('mostra il workout vero con la pillola del centro', async () => {
    apri()
    expect(await screen.findByText('WOD Murph')).toBeInTheDocument()
    expect(screen.queryByText('Allenamento al CrossFit Demo')).toBeNull()
    expect(screen.getByText('CrossFit Demo')).toBeInTheDocument()
  })

  it('il centro non è più fra i suoi: la pillola dice «Centro»', async () => {
    dati.centro = { tipo: 'personal', centri: [] }
    apri()
    expect(await screen.findByText('WOD Murph')).toBeInTheDocument()
    expect(screen.getByText('Centro')).toBeInTheDocument()
  })

  it('il tocco apre la scheda sulla riga della lezione', async () => {
    apri()
    await userEvent.click(await screen.findByText('WOD Murph'))
    expect(await screen.findByText('qui /workout/w-lez?athlete_id=u1&lezione=l1')).toBeInTheDocument()
  })

  it('workout della lezione cancellato: resta la riga del segnaposto', async () => {
    dati.workouts = []
    apri()
    expect(await screen.findByText('Allenamento al CrossFit Demo')).toBeInTheDocument()
    expect(screen.getByText('Centro')).toBeInTheDocument()
  })

  it('un allenamento libero resta fuori come sempre', async () => {
    dati.assegnazioni = [lezione(), { id: 'aw-x', completed_date: '2026-11-10', status: 'completed', created_at: '2026-11-10T10:00:00Z',
      lezione_id: null, workout_lezione: null, workouts: { id: 'w-lib', title: 'Corsetta libera', date: '2026-11-10', sections: { category: 'Custom', isAutonomous: true } } }]
    apri()
    await screen.findByText('WOD Murph')
    expect(screen.queryByText('Corsetta libera')).toBeNull()
  })
})
