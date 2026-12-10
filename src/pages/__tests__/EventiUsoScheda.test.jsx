import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Statistiche d'uso (spec §5.1): gli eventi della scheda workout dell'atleta.
// Il patto da difendere: l'evento segue l'ESITO (il salvataggio riuscito, l'export
// finito), mai il tocco, e porta solo categorie e sì/no — mai l'RPE, le note, le
// risposte di «Come stai». `traccia` è finta: qui si guarda cosa dice la scheda.

const ctrl = await vi.hoisted(async () => ({ salvato: null }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{
      id: 'w1', title: 'Scheda di prova', date: '2026-08-26', coach_notes: '', creato_da: 'c1',
      sections: { category: 'Hyrox', blocks: [{ id: 1, type: 'AMRAP', params: { duration: '12:00' }, exercises: [{ name: 'Burpees' }] }] },
    }],
    athlete_workouts: [{ id: 'aw1', athlete_id: 'u1', workout_id: 'w1', completed_date: '2026-08-26', status: 'pending', notes: null,
      athletes: { id: 'u1', name: 'Marco', surname: 'R', photo_url: null } }],
    athletes: [{ id: 'u1', name: 'Marco', surname: 'R' }],
    come_stai: [],
  }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
vi.mock('jspdf', () => {
  class Finto {
    constructor() {
      for (const m of ['setFillColor', 'rect', 'setFontSize', 'setFont', 'setTextColor', 'setDrawColor', 'line', 'addPage', 'addImage', 'text']) this[m] = () => {}
    }
    getTextWidth(t) { return String(t).length }
    splitTextToSize(t) { return String(t).split('\n') }
    output() { return 'data:application/pdf;base64,AA' }
    save(nome) { ctrl.salvato = nome }
  }
  return { default: Finto, jsPDF: Finto }
})
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn(() => Promise.resolve(new Blob(['x'], { type: 'image/png' }))) }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))

const { traccia } = await import('../../lib/avvioStatistiche')
const { AuthContext } = await import('../../App')
const WorkoutDetail = (await import('../WorkoutDetail')).default

function apri() {
  return render(
    <MemoryRouter initialEntries={['/workout/w1?athlete_id=u1']}>
      <AuthContext.Provider value={{ user: { id: 'u1', email: 'a@b.it', user_metadata: {} }, role: 'athlete' }}>
        <Routes><Route path="/workout/:id" element={<WorkoutDetail />} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

const chiamate = (nome) => traccia.mock.calls.filter(c => c[0] === nome)
const completa = async (user) =>
  user.click((await screen.findAllByRole('button', { name: /Segna come completato/i }))[0])
const voceMenu = async (user, nome) => {
  await user.click(await screen.findByRole('button', { name: /Altre azioni/i }))
  await user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: nome }))
}

beforeEach(() => {
  traccia.mockClear()
  finto.chiamate.length = 0
  ctrl.salvato = null
  window.localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
})

describe('timer_avviato', () => {
  it('«Avvia allenamento» dice la categoria del workout', async () => {
    apri()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Avvia allenamento/i }))
    await waitFor(() => expect(chiamate('timer_avviato')).toHaveLength(1))
    expect(chiamate('timer_avviato')[0][1]).toEqual({ categoria: 'Hyrox' })
  })

  it('aprire la scheda non conta: serve il tocco sul timer', async () => {
    apri()
    await screen.findByRole('button', { name: /Avvia allenamento/i })
    expect(chiamate('timer_avviato')).toHaveLength(0)
  })
})

// Imbuto `timer` (spec §5.2): avviato → finito · oppure chiuso_a_meta con la percentuale.
describe('imbuto timer', () => {
  const passi = () => chiamate('timer').map(c => c[1])

  it('aperto e chiuso senza arrivare in fondo: avviato, poi chiuso_a_meta con la percentuale a decine', async () => {
    apri()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Avvia allenamento/i }))
    await waitFor(() => expect(passi()).toEqual([{ passo: 'avviato' }]))
    await user.click(await screen.findByRole('button', { name: 'Chiudi il timer' }))
    await waitFor(() => expect(passi()).toHaveLength(2), { timeout: 3000 })
    expect(passi()[1]).toEqual({ passo: 'chiuso_a_meta', percentuale: 10 })
  })

  it('arrivato in fondo: finito, e chiudendo dopo niente altro', async () => {
    apri()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Avvia allenamento/i }))
    const avanti = (await screen.findAllByRole('button', { name: 'Passaggio successivo' })).at(-1)
    for (let i = 0; i < 10 && !passi().some(p => p.passo === 'finito'); i++) await user.click(avanti)
    expect(passi()).toEqual([{ passo: 'avviato' }, { passo: 'finito' }])
    await user.click(await screen.findByRole('button', { name: 'Chiudi il timer' }))
    await new Promise(r => setTimeout(r, 700))
    expect(passi()).toEqual([{ passo: 'avviato' }, { passo: 'finito' }])
  })
})

describe('come_stai_risposto', () => {
  it('rispondendo: saltato falso, e NESSUN valore delle risposte', async () => {
    apri()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Rispondi/ }))
    await user.click(await screen.findByRole('radio', { name: 'Energia: Al top' }))
    await user.click(screen.getByRole('button', { name: 'Fatto' }))
    await waitFor(() => expect(chiamate('come_stai_risposto')).toHaveLength(1))
    expect(chiamate('come_stai_risposto')[0][1]).toEqual({ saltato: false })
  })

  it('«Salta»: saltato vero', async () => {
    apri()
    const user = userEvent.setup()
    await completa(user)
    await user.click(await screen.findByRole('button', { name: 'Salta' }))
    await waitFor(() => expect(chiamate('come_stai_risposto')).toHaveLength(1))
    expect(chiamate('come_stai_risposto')[0][1]).toEqual({ saltato: true })
  })

  it('chiudere con la X non è né una risposta né un salto', async () => {
    apri()
    const user = userEvent.setup()
    await completa(user)
    await user.click(await screen.findByRole('button', { name: 'Chiudi' }))
    expect(chiamate('come_stai_risposto')).toHaveLength(0)
  })
})

describe('workout_completato', () => {
  async function finoAlRpe(user) {
    await completa(user)
    await user.click(await screen.findByRole('button', { name: 'Salta' }))
    await screen.findByText("Com'è andata?")
  }

  it('dopo il salvataggio: categoria, con_rpe, con_nota_vocale; mai il voto né le note', async () => {
    apri()
    const user = userEvent.setup()
    await finoAlRpe(user)
    expect(chiamate('workout_completato')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: /Fatto!/ }))
    await waitFor(() => expect(chiamate('workout_completato')).toHaveLength(1))
    expect(chiamate('workout_completato')[0][1]).toEqual({ categoria: 'Hyrox', con_rpe: true, con_nota_vocale: false })
    expect(finto.chiamateA('athlete_workouts', 'update')).toHaveLength(1)
  })

  it('annullare l\'RPE non completa niente', async () => {
    apri()
    const user = userEvent.setup()
    await finoAlRpe(user)
    await user.click(screen.getByRole('button', { name: /Annulla/ }))
    expect(chiamate('workout_completato')).toHaveLength(0)
  })
})

describe('pdf_esportato e story_condivisa', () => {
  it('esportare il PDF lo dice a salvataggio avvenuto', async () => {
    apri()
    const user = userEvent.setup()
    await screen.findByRole('heading', { name: 'Scheda di prova' })
    await voceMenu(user, /Esporta PDF/)
    await waitFor(() => expect(ctrl.salvato).toBe('Scheda_di_prova.pdf'))
    expect(chiamate('pdf_esportato')).toEqual([['pdf_esportato']])
  })

  it('«Salva la scheda (PNG)» (la grafica per Instagram) dice story_condivisa', async () => {
    apri()
    const user = userEvent.setup()
    await screen.findByRole('heading', { name: 'Scheda di prova' })
    await voceMenu(user, /Salva la scheda \(PNG\)/)
    await waitFor(() => expect(chiamate('story_condivisa')).toEqual([['story_condivisa']]))
  })
})
