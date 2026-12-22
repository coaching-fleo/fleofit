import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

// Il segno degli scheletri (`sections.scheletro`) sta sul workout assegnato.
// Sovrascrivendolo è ancora la stessa copia, e il segno resta; «Salva come
// nuovo» fa un workout diverso, che non è una copia dell'invio.

const SEGNO = { invio: 'i1', giorno: '2026-12-21', seduta: 0, gruppo: true }
const stato = await vi.hoisted(async () => ({
  scritture: [],
  // Il workout di base, con il segno di un gruppo.
  base: {
    id: 'w1', title: 'Motore lungo', date: '2026-12-21', coach_notes: '',
    sections: {
      intensity: '7', category: 'Hyrox',
      blocks: [{ id: 0.11, type: 'EMOM', params: { interval: '1:00', rounds: '12' }, exercises: [
        { id: 0.12, name: 'Wall Balls', reps: '15', kg: '6', intensity: '8' },
      ] }],
      scheletro: { invio: 'i1', giorno: '2026-12-21', seduta: 0, gruppo: true },
    },
  },
  // Il workout caricato e riletto prima di sovrascrivere (`null` = quello di base).
  workout: null,
  // La rilettura del segno prima di sovrascrivere fallisce.
  erroreSegno: null,
  // Le liste: (tabella, filtri) → righe. I filtri sono [metodo, colonna, valore].
  righe: () => [],
  // Gli id dei workout il cui update non tocca nessuna riga (la RLS, o un errore).
  updateVuoti: [],
}))

vi.mock('../../supabaseClient', () => {
  const catena = (tabella) => {
    let ultima = null
    let colonne = null
    const filtri = []
    const filtro = (metodo) => (col, val) => { filtri.push([metodo, col, val]); return c }
    const c = {
      select: (cols) => { colonne = cols; return c },
      eq: filtro('eq'),
      neq: filtro('neq'),
      in: filtro('in'),
      order: () => c,
      limit: () => Promise.resolve({ data: [], error: null }),
      single: () => {
        if (ultima === 'insert') return Promise.resolve({ data: { id: 'nuovo' }, error: null })
        if (tabella !== 'workouts') return Promise.resolve({ data: null, error: null })
        if (colonne === 'sections' && stato.erroreSegno) return Promise.resolve({ data: null, error: stato.erroreSegno })
        return Promise.resolve({ data: stato.workout || stato.base, error: null })
      },
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      insert: (r) => { ultima = 'insert'; stato.scritture.push({ tabella, metodo: 'insert', r }); return c },
      update: (r) => { ultima = 'update'; stato.scritture.push({ tabella, metodo: 'update', r, filtri }); return c },
      delete: () => c,
      then: (ok, ko) => {
        if (ultima === 'update') {
          const id = filtri.find(([m, col]) => m === 'eq' && col === 'id')?.[2]
          return Promise.resolve({ data: stato.updateVuoti.includes(id) ? [] : [{ id }], error: null }).then(ok, ko)
        }
        return Promise.resolve({ data: ultima ? null : stato.righe(tabella, filtri), error: null }).then(ok, ko)
      },
    }
    return c
  }
  return {
    supabase: {
      from: (t) => catena(t),
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
      functions: { invoke: (nome) => { stato.scritture.push({ tabella: `fn:${nome}`, metodo: 'invoke' }); return Promise.resolve({ data: null, error: null }) } },
    },
  }
})
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const alert = await import('../../lib/alert')
const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default

const monta = () => render(
  <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
    <MemoryRouter initialEntries={['/create?edit=w1']}>
      <Routes>
        <Route path="/create" element={<CreateWorkout />} />
        <Route path="*" element={<p>altrove</p>} />
      </Routes>
    </MemoryRouter>
  </AuthContext.Provider>
)

const scrittureSu = (tabella, metodo) => stato.scritture.filter(s => s.tabella === tabella && s.metodo === metodo)

async function apriSalvataggio() {
  monta()
  await screen.findByText('Wall Balls')
  await userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
  await screen.findByText('Sovrascrivi esistente')
}

beforeEach(() => {
  vi.clearAllMocks()
  stato.scritture.length = 0
  stato.workout = null
  stato.erroreSegno = null
  stato.righe = () => []
  stato.updateVuoti = []
  localStorage.clear()
})

describe('il segno dello scheletro nel builder', () => {
  it('«Sovrascrivi» tiene il segno del workout caricato', async () => {
    await apriSalvataggio()
    await userEvent.click(screen.getByRole('button', { name: 'Sovrascrivi esistente' }))
    await screen.findByText('altrove')
    const upd = scrittureSu('workouts', 'update')
    expect(upd).toHaveLength(1)
    expect(upd[0].r.sections.scheletro).toEqual(SEGNO)
  })

  it('«Salva come nuovo» non lo porta', async () => {
    await apriSalvataggio()
    await userEvent.click(screen.getByRole('button', { name: 'Salva come nuovo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Conferma' }))
    await screen.findByText('altrove')
    const ins = scrittureSu('workouts', 'insert')
    expect(ins).toHaveLength(1)
    expect('scheletro' in ins[0].r.sections).toBe(false)
  })

  it('«Sovrascrivi» dopo aver ripristinato la bozza tiene il segno', async () => {
    localStorage.setItem('pushfit_workout_draft', JSON.stringify({
      sourceId: 'w1', modo: 'modifica', title: 'Titolo della bozza', date: '2026-12-21', workoutIntensity: '7',
      category: 'Hyrox', coachNotes: '', runningSteps: [], gymGroups: [],
      blocks: [{ id: 0.11, type: 'EMOM', params: { interval: '1:00', rounds: '12' }, exercises: [
        { id: 0.12, name: 'Burpees', reps: '15', kg: '6', intensity: '8' },
      ] }],
    }))
    monta()
    // Il bottone del ripristino si chiama «Riprendi bozza» (prima era «Conferma»).
    await userEvent.click(await screen.findByRole('button', { name: 'Riprendi bozza' }))
    await screen.findByText('Titolo della bozza')
    await userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sovrascrivi esistente' }))
    await screen.findByText('altrove')
    expect(scrittureSu('workouts', 'update')[0].r.sections.scheletro).toEqual(SEGNO)
  })
})

describe('la rilettura del segno prima di sovrascrivere', () => {
  it('se fallisce si dice e non si salva: il segno non si perde in silenzio', async () => {
    stato.erroreSegno = { message: 'rete assente' }
    await apriSalvataggio()
    await userEvent.click(screen.getByRole('button', { name: 'Sovrascrivi esistente' }))
    expect(await screen.findByText(/rete assente/)).toBeTruthy()
    expect(scrittureSu('workouts', 'update')).toHaveLength(0)
    expect(screen.queryByText('altrove')).toBeNull()
  })
})

// «Solo per Marco» o «Per tutto il gruppo» (Scheletri §2.4): dopo «Sovrascrivi»
// riuscito, se il workout è la copia di un gruppo e ha una sola assegnazione,
// il coach sceglie se la modifica vale anche per le copie degli altri.
const PER_CHI = 'A chi vale la modifica?'
const segnoSorella = (id) => ({ ...SEGNO, marca: id })
const sorelle = [
  { id: 'w2', title: 'Sorella w2', sections: { category: 'Hyrox', scheletro: segnoSorella('w2') } },
  { id: 'w3', title: 'Sorella w3', sections: { category: 'Hyrox', scheletro: segnoSorella('w3') } },
  { id: 'w4', title: 'Sorella w4', sections: { category: 'Hyrox', scheletro: segnoSorella('w4') } },
]
const conGruppo = ({ assegnazioni = 1, sorelleRotte = false, completateDopo = [], rilettaRotta = false } = {}) => (tabella, filtri) => {
  const f = Object.fromEntries(filtri.map(([m, c, v]) => [`${m}:${c}`, v]))
  if (tabella === 'athlete_workouts' && f['eq:workout_id'] === 'w1') {
    return [{ id: 'aw1', athlete_id: 'a-marco', athletes: { name: 'Marco' } },
      { id: 'aw9', athlete_id: 'a-ugo', athletes: { name: 'Ugo' } }].slice(0, assegnazioni)
  }
  if (tabella === 'workouts' && f['eq:sections->scheletro->>invio'] === 'i1') {
    if (sorelleRotte) throw new Error('rete assente')
    return sorelle
  }
  // La rilettura delle completate, al tocco su «Per tutto il gruppo».
  if (tabella === 'athlete_workouts' && f['eq:status'] === 'completed') {
    if (rilettaRotta) throw new Error('rete assente')
    return completateDopo.map(id => ({ workout_id: id }))
  }
  if (tabella === 'athlete_workouts' && f['in:workout_id']) {
    return [
      { workout_id: 'w2', status: 'pending', athletes: { name: 'Giulia' } },
      { workout_id: 'w3', status: 'completed', athletes: { name: 'Paolo' } },
      { workout_id: 'w4', status: 'pending', athletes: { name: 'Anna' } },
    ].filter(r => f['in:workout_id'].includes(r.workout_id) && (!f['eq:status'] || r.status === f['eq:status']))
  }
  return []
}
const aggiornamentiSorelle = () => scrittureSu('workouts', 'update')
  .filter(s => s.filtri.some(([m, c, v]) => m === 'eq' && c === 'id' && v !== 'w1'))

async function sovrascrivi() {
  await apriSalvataggio()
  await userEvent.click(screen.getByRole('button', { name: 'Sovrascrivi esistente' }))
}

describe('«Solo per Marco» o «Per tutto il gruppo»', () => {
  it('dopo «Sovrascrivi» chiede a chi vale; «Solo per Marco» non tocca le sorelle', async () => {
    stato.righe = conGruppo()
    await sovrascrivi()
    expect(await screen.findByRole('dialog', { name: PER_CHI })).toBeTruthy()
    // La sovrascrittura è già fatta, la pagina aspetta la scelta.
    expect(scrittureSu('workouts', 'update')).toHaveLength(1)
    expect(screen.queryByText('altrove')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Solo per Marco' }))
    await screen.findByText('altrove')
    expect(aggiornamentiSorelle()).toHaveLength(0)
  })

  it('le copie di un team si chiamano team, non gruppo', async () => {
    stato.righe = conGruppo()
    stato.workout = { ...stato.base, sections: { ...stato.base.sections, scheletro: { ...SEGNO, team: true } } }
    await sovrascrivi()
    const foglio = await screen.findByRole('dialog', { name: PER_CHI })
    expect(within(foglio).getByRole('button', { name: 'Per tutto il team' })).toBeTruthy()
    expect(foglio.textContent).not.toMatch(/gruppo/)
  })

  it('la X vale «Solo per Marco»', async () => {
    stato.righe = conGruppo()
    await sovrascrivi()
    const foglio = await screen.findByRole('dialog', { name: PER_CHI })
    await userEvent.click(within(foglio).getByRole('button', { name: 'Chiudi' }))
    await screen.findByText('altrove')
    expect(aggiornamentiSorelle()).toHaveLength(0)
  })

  it('«Per tutto il gruppo» aggiorna le non completate, ognuna col suo segno, senza notifiche', async () => {
    stato.righe = conGruppo()
    await sovrascrivi()
    await userEvent.click(await screen.findByRole('button', { name: 'Per tutto il gruppo' }))
    await screen.findByText('altrove')
    const scritte = aggiornamentiSorelle()
    const per = Object.fromEntries(scritte.map(s => [s.filtri.find(([, c]) => c === 'id')[2], s.r]))
    expect(Object.keys(per).sort()).toEqual(['w2', 'w4'])
    expect(per.w2.sections.scheletro).toEqual(segnoSorella('w2'))
    expect(per.w4.sections.scheletro).toEqual(segnoSorella('w4'))
    expect(per.w2.sections.blocks[0].exercises[0].name).toBe('Wall Balls')
    expect(per.w2.title).toBe(scrittureSu('workouts', 'update')[0].r.title)
    expect('date' in per.w2).toBe(false)
    expect(stato.scritture.some(s => s.tabella.startsWith('fn:'))).toBe(false)
    expect(alert.mostraSuccesso).toHaveBeenCalledWith(
      "Aggiornati 2 workout. Paolo l'aveva già fatto: il suo resta com'era.")
  })

  it('se una non si aggiorna il messaggio lo dice', async () => {
    stato.righe = conGruppo()
    stato.updateVuoti = ['w4']
    await sovrascrivi()
    await userEvent.click(await screen.findByRole('button', { name: 'Per tutto il gruppo' }))
    await screen.findByText('altrove')
    expect(alert.mostraSuccesso).not.toHaveBeenCalled()
    expect(alert.mostraErrore).toHaveBeenCalledWith(
      "Aggiornato 1 workout. Paolo l'aveva già fatto: il suo resta com'era. 1 non si è aggiornato: riprova dal suo workout.",
      'Non tutti aggiornati')
  })

  it('chi ha finito mentre il foglio era aperto non si tocca, e il messaggio lo dice', async () => {
    stato.righe = conGruppo({ completateDopo: ['w4'] })
    await sovrascrivi()
    await userEvent.click(await screen.findByRole('button', { name: 'Per tutto il gruppo' }))
    await screen.findByText('altrove')
    expect(aggiornamentiSorelle().map(s => s.filtri.find(([, c]) => c === 'id')[2])).toEqual(['w2'])
    expect(alert.mostraSuccesso).toHaveBeenCalledWith(
      "Aggiornato 1 workout. Paolo e Anna l'avevano già fatto: i loro restano com'erano.")
  })

  it('se la rilettura delle completate fallisce non si scrive niente e si dice', async () => {
    stato.righe = conGruppo({ rilettaRotta: true })
    await sovrascrivi()
    await userEvent.click(await screen.findByRole('button', { name: 'Per tutto il gruppo' }))
    await screen.findByText('altrove')
    expect(aggiornamentiSorelle()).toHaveLength(0)
    expect(alert.mostraErrore).toHaveBeenCalledWith('Il workout di Marco è salvato, quelli del gruppo no: rete assente')
  })

  it('con un nome generato le sorelle tengono il loro', async () => {
    stato.righe = conGruppo()
    await apriSalvataggio()
    await userEvent.clear(screen.getByLabelText('Nome al salvataggio'))
    await userEvent.click(screen.getByRole('button', { name: 'Sovrascrivi esistente' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Per tutto il gruppo' }))
    await screen.findByText('altrove')
    const per = Object.fromEntries(aggiornamentiSorelle().map(s => [s.filtri.find(([, c]) => c === 'id')[2], s.r]))
    expect(per.w2.title.startsWith('Sorella w2')).toBe(true)
    expect(per.w4.title.startsWith('Sorella w4')).toBe(true)
    expect(scrittureSu('workouts', 'update')[0].r.title.startsWith('Sorella')).toBe(false)
  })

  it('con «gruppo» spento nessun foglio', async () => {
    stato.workout = { ...stato.base, sections: { ...stato.base.sections, scheletro: { ...SEGNO, gruppo: false } } }
    stato.righe = conGruppo()
    await sovrascrivi()
    await screen.findByText('altrove')
    expect(screen.queryByRole('dialog', { name: PER_CHI })).toBeNull()
  })

  it('con «Salva come nuovo» nessun foglio', async () => {
    stato.righe = conGruppo()
    await apriSalvataggio()
    await userEvent.click(screen.getByRole('button', { name: 'Salva come nuovo' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Conferma' }))
    await screen.findByText('altrove')
    expect(screen.queryByRole('dialog', { name: PER_CHI })).toBeNull()
    expect(aggiornamentiSorelle()).toHaveLength(0)
  })

  it('con due assegnazioni sullo stesso workout nessun foglio', async () => {
    stato.righe = conGruppo({ assegnazioni: 2 })
    await sovrascrivi()
    await screen.findByText('altrove')
    expect(screen.queryByRole('dialog', { name: PER_CHI })).toBeNull()
  })

  it('se le sorelle non si leggono nessun foglio: la sovrascrittura resta', async () => {
    const avviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    stato.righe = conGruppo({ sorelleRotte: true })
    await sovrascrivi()
    await screen.findByText('altrove')
    expect(screen.queryByRole('dialog', { name: PER_CHI })).toBeNull()
    expect(scrittureSu('workouts', 'update')).toHaveLength(1)
    expect(avviso).toHaveBeenCalled()
    avviso.mockRestore()
  })
})
