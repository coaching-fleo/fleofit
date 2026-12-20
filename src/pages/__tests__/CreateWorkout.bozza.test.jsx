import { describe, it, expect, vi, beforeEach } from 'vitest'
import { StrictMode } from 'react'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// Perché questi test esistono
// ────────────────────────────
// «Ritocca» (Duplica settimana con IA, Task 6) apre il builder su UNA voce
// della bozza della settimana, che vive solo sul dispositivo finché il coach
// non la assegna. Tre cose si romperebbero in silenzio:
//   1. salvare scrivendo su `workouts` (o assegnando): il workout comparirebbe
//      all'atleta prima che il coach abbia assegnato la settimana, e poi una
//      seconda volta all'assegnazione;
//   2. toccare la bozza del builder (`pushfit_workout_draft`): il coach perde
//      il workout lasciato a metà;
//   3. riscrivere più della voce ritoccata: le altre voci, le mosse fatte e
//      scartate e gli avvisi del foglio sparirebbero o cambierebbero.

const stato = await vi.hoisted(async () => ({ scritture: [], letture: [] }))

vi.mock('../../supabaseClient', () => {
  const catena = (tabella) => {
    const c = {
      select: () => c,
      eq: () => c,
      order: () => c,
      limit: () => Promise.resolve({ data: [], error: null }),
      single: () => Promise.resolve({ data: null, error: null }),
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      insert: (r) => { stato.scritture.push({ tabella, metodo: 'insert', r }); return c },
      update: (r) => { stato.scritture.push({ tabella, metodo: 'update', r }); return c },
      delete: () => { stato.scritture.push({ tabella, metodo: 'delete' }); return c },
      then: (ok, ko) => Promise.resolve({ data: [], error: null }).then(ok, ko),
    }
    return c
  }
  return {
    supabase: {
      from: (t) => { stato.letture.push(t); return catena(t) },
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
      functions: { invoke: (nome) => { stato.scritture.push({ tabella: `fn:${nome}`, metodo: 'invoke' }); return Promise.resolve({ data: null, error: null }) } },
    },
  }
})
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const alert = await import('../../lib/alert')
const { candidatiNome } = await import('../../lib/nomeCasuale')
const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default
const { leggiBozza, salvaBozza } = await import('../../lib/bozzaSettimana')
const { leggiBozzaWorkout, salvaBozzaWorkout } = await import('../../lib/bozzaWorkout')

const ATLETA = 'at-1'

function Posizione() {
  const l = useLocation()
  return <p data-testid="posizione">{l.pathname + l.search}|{JSON.stringify(l.state)}</p>
}

/** Il builder aperto dalla scheda dell'atleta, come fa «Ritocca»: c'è una pagina dietro. */
const monta = (voce, ricerca = `bozza_settimana=${ATLETA}&voce=${voce}`) => render(
  <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
    <MemoryRouter
      initialEntries={[
        { pathname: `/athletes/${ATLETA}`, state: { duplicaSettimana: ATLETA } },
        `/create?${ricerca}`,
      ]}
      initialIndex={1}>
      <Routes>
        <Route path="/create" element={<CreateWorkout />} />
        <Route path="*" element={<Posizione />} />
      </Routes>
    </MemoryRouter>
  </AuthContext.Provider>
)

const HYROX = {
  giorno: 1, data: '2026-12-08', nome: 'Motore lungo',
  sections: {
    intensity: '7', category: 'Hyrox', durataStimata: 30,
    blocks: [{ id: 0.11, type: 'EMOM', params: { interval: '1:00', rounds: '12' }, exercises: [
      { id: 0.12, name: 'Wall Balls', reps: '15', kg: '6', intensity: '8' },
    ] }],
  },
  coachNotes: '',
}
const CORSA = {
  giorno: 3, data: '2026-12-10', nome: 'Ripetute del giovedì',
  sections: { intensity: '8', category: 'Running', steps: [
    { id: 0.21, type: 'warmup', duration: '15 min', pace: 'Z2', intensity: '4' },
  ] },
  coachNotes: '',
}
const GYM = {
  giorno: 4, data: '2026-12-11', nome: 'Forza',
  sections: { intensity: '6', category: 'Gym', gym: [
    { id: 0.31, fase: 'principale', serie: '4', recupero: '1:30', note: '', esercizi: [
      { id: 0.32, name: 'Panca piana con bilanciere', reps: '8', kg: '60 kg' },
    ] },
  ] },
  coachNotes: '',
}
const LIBERO = {
  giorno: 5, data: '2026-12-12', nome: 'Mobilità',
  sections: { category: 'Custom', isAutonomous: true },
  coachNotes: '20 minuti di mobilità delle anche',
}

const BOZZA = {
  daLunedi: '2026-12-07',
  voci: [CORSA, HYROX, GYM, LIBERO],
  fatte: [{ mossa: { tipo: 'sposta' }, testo: 'Spostato il fartlek a giovedì' }],
  scartate: [{ mossa: { tipo: 'togli' }, motivo: 'blocco inesistente', testo: 'Togli il blocco 9' }],
  troncate: 0,
  avvisi: ['Un avviso del foglio'],
}

const BOZZA_BUILDER = JSON.stringify({
  sourceId: null, modo: 'nuovo', title: 'Workout lasciato a metà', date: '2026-12-01', workoutIntensity: '7',
  category: 'Hyrox', blocks: [{ id: 0.5, type: 'AMRAP', params: { duration: '12:00' }, exercises: [] }],
  runningSteps: [], gymGroups: [], coachNotes: 'non toccare',
})

const scritture = () => stato.scritture

async function salva() {
  const lettePrima = stato.letture.length
  await userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
  await screen.findByTestId('posizione')
  return stato.letture.slice(lettePrima)
}

beforeEach(() => {
  stato.scritture.length = 0
  stato.letture.length = 0
  alert.mostraErrore.mockClear()
  localStorage.clear()
  salvaBozza(ATLETA, structuredClone(BOZZA))
})

describe('«Ritocca» apre la voce della bozza nel builder', () => {
  it('mostra i blocchi, il nome e l\'avviso della bozza, senza proporre la bozza del builder', async () => {
    localStorage.setItem('pushfit_workout_draft', BOZZA_BUILDER)
    monta(1)
    expect(await screen.findByText('Wall Balls')).toBeInTheDocument()
    expect(screen.getByText('Stai ritoccando la bozza della settimana')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Modifica nome e data' })).toHaveTextContent('Motore lungo')
    expect(screen.queryByText('Riprendere la bozza?')).toBeNull()
    expect(screen.queryByText('Che tipo di')).toBeNull()
  })

  it('salvare senza cambiare niente: nessuna scrittura, la voce resta quella, si torna alla scheda', async () => {
    monta(1)
    await screen.findByText('Wall Balls')
    const dopo = await salva()
    expect(scritture()).toEqual([])
    expect(dopo).not.toContain('workouts')
    expect(dopo).not.toContain('athlete_workouts')
    expect(screen.getByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}|{"duplicaSettimana":"${ATLETA}"}`)

    const b = leggiBozza(ATLETA)
    expect(b.voci[1].nome).toBe('Motore lungo')
    expect(b.voci[1].data).toBe('2026-12-08')
    expect(b.voci[1].giorno).toBe(1)
    expect(b.voci[1].sections.blocks).toEqual(HYROX.sections.blocks)
    expect(b.voci[1].sections.category).toBe('Hyrox')
    expect(b.voci[1].sections.intensity).toBe('7')
  })

  it('salvare dopo un ritocco riscrive SOLO quella voce, e non tocca la bozza del builder', async () => {
    localStorage.setItem('pushfit_workout_draft', BOZZA_BUILDER)
    monta(1)
    await screen.findByText('Wall Balls')
    await userEvent.click(screen.getByRole('button', { name: 'Modifica nome e data' }))
    const campo = screen.getByLabelText('Nome del workout')
    await userEvent.clear(campo)
    await userEvent.type(campo, 'Motore corto')
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Nome e data' })).getByRole('button', { name: 'Fatto' }))
    await userEvent.type(screen.getByLabelText('Note coach'), 'Spingi')
    expect(localStorage.getItem('pushfit_workout_draft')).toBe(BOZZA_BUILDER)

    await salva()
    expect(scritture()).toEqual([])
    const b = leggiBozza(ATLETA)
    expect(b.voci[1]).toMatchObject({ nome: 'Motore corto', data: '2026-12-08', coachNotes: 'Spingi' })
    expect(b.voci[1].sections.blocks).toEqual(HYROX.sections.blocks)
    // Il resto della bozza è com'era.
    expect(b.voci[0]).toEqual(CORSA)
    expect(b.voci[2]).toEqual(GYM)
    expect(b.voci[3]).toEqual(LIBERO)
    expect(b.daLunedi).toBe(BOZZA.daLunedi)
    expect(b.fatte).toEqual(BOZZA.fatte)
    expect(b.scartate).toEqual(BOZZA.scartate)
    expect(b.avvisi).toEqual(BOZZA.avvisi)
    expect(b.troncate).toBe(0)
    expect(localStorage.getItem('pushfit_workout_draft')).toBe(BOZZA_BUILDER)
  })

  it('togliere un blocco e salvare lo toglie dalla voce', async () => {
    const due = structuredClone(BOZZA)
    due.voci[1].sections.blocks.push({ id: 0.13, type: 'AMRAP', params: { duration: '10:00' }, exercises: [
      { id: 0.14, name: 'Burpees', reps: '10', intensity: '8' },
    ] })
    salvaBozza(ATLETA, due)
    monta(1)
    await screen.findByText('Burpees')
    const elimina = screen.getAllByRole('button', { name: 'Elimina il blocco' })
    await userEvent.click(elimina[elimina.length - 1])
    await waitFor(() => expect(screen.queryByText('Burpees')).toBeNull())
    await salva()
    expect(leggiBozza(ATLETA).voci[1].sections.blocks).toEqual(HYROX.sections.blocks)
  })

  it('la data resta quella della voce: nel foglio non si cambia', async () => {
    monta(1)
    await screen.findByText('Wall Balls')
    await userEvent.click(screen.getByRole('button', { name: 'Modifica nome e data' }))
    const foglio = screen.getByRole('dialog', { name: 'Nome e data' })
    expect(within(foglio).queryByRole('button', { name: 'Scegli una data' })).toBeNull()
    expect(foglio.querySelector('[data-data-fissa]')).toHaveTextContent(/8 dic/i)
  })

  it('una corsa: carica le fasi e le risalva', async () => {
    monta(0)
    expect(await screen.findByText('Riscaldamento')).toBeInTheDocument()
    await salva()
    expect(scritture()).toEqual([])
    const v = leggiBozza(ATLETA).voci[0]
    expect(v.sections.category).toBe('Running')
    expect(v.sections.steps).toEqual(CORSA.sections.steps)
    expect(v.sections.blocks).toBeUndefined()
    expect(v.nome).toBe('Ripetute del giovedì')
  })

  it('una scheda Gym: carica i gruppi e li risalva', async () => {
    monta(2)
    expect(await screen.findByText('Panca piana con bilanciere')).toBeInTheDocument()
    await salva()
    expect(scritture()).toEqual([])
    const v = leggiBozza(ATLETA).voci[2]
    expect(v.sections.category).toBe('Gym')
    expect(v.sections.gym).toEqual(GYM.sections.gym)
  })

  it('un allenamento libero: la descrizione si ritocca, e resta un libero', async () => {
    monta(3)
    const campo = await screen.findByLabelText('Descrizione per l\'atleta')
    expect(campo).toHaveValue('20 minuti di mobilità delle anche')
    await userEvent.type(campo, ' e delle spalle')
    await salva()
    expect(scritture()).toEqual([])
    const v = leggiBozza(ATLETA).voci[3]
    expect(v.coachNotes).toBe('20 minuti di mobilità delle anche e delle spalle')
    expect(v.sections).toMatchObject({ category: 'Custom', isAutonomous: true })
    expect(v.nome).toBe('Mobilità')
  })

  it('uscire senza cambiare niente non chiede conferma; dopo un ritocco sì, e la bozza resta com\'era', async () => {
    localStorage.setItem('pushfit_workout_draft', BOZZA_BUILDER)
    const { unmount } = monta(1)
    await screen.findByText('Wall Balls')
    await userEvent.click(screen.getByRole('button', { name: 'Torna al passo 1' }))
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}`)
    unmount()

    monta(1)
    await screen.findByText('Wall Balls')
    await userEvent.type(screen.getByLabelText('Note coach'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Torna al passo 1' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Uscire senza salvare?' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Esci senza salvare' }))
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}`)
    expect(leggiBozza(ATLETA)).toEqual(BOZZA)
    expect(localStorage.getItem('pushfit_workout_draft')).toBe(BOZZA_BUILDER)
    expect(scritture()).toEqual([])
  })

  it('una voce che non c\'è più: avvisa e torna indietro, senza toccare niente', async () => {
    localStorage.setItem('pushfit_workout_draft', BOZZA_BUILDER)
    monta(9)
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}`)
    expect(alert.mostraErrore).toHaveBeenCalledTimes(1)
    expect(alert.mostraErrore).toHaveBeenCalledWith('Questo allenamento non è più nella bozza.')
    expect(leggiBozza(ATLETA)).toEqual(BOZZA)
    expect(localStorage.getItem('pushfit_workout_draft')).toBe(BOZZA_BUILDER)
    expect(scritture()).toEqual([])
  })

  it.each([
    ['senza il parametro voce', `bozza_settimana=${ATLETA}`],
    ['con voce vuota', `bozza_settimana=${ATLETA}&voce=`],
    ['con voce negativa', `bozza_settimana=${ATLETA}&voce=-1`],
    ['con voce non intera', `bozza_settimana=${ATLETA}&voce=0.5`],
    ['con voce non numerica', `bozza_settimana=${ATLETA}&voce=abc`],
  ])('%s: non apre la voce 0, avvisa e torna indietro', async (_, ricerca) => {
    monta(null, ricerca)
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}`)
    expect(screen.queryByText('Riscaldamento')).toBeNull()
    expect(alert.mostraErrore).toHaveBeenCalledTimes(1)
    expect(leggiBozza(ATLETA)).toEqual(BOZZA)
    expect(scritture()).toEqual([])
  })

  it.each([
    ['un\'altra settimana', (b) => ({ ...b, daLunedi: '2026-12-14' })],
    ['le voci spostate', (b) => ({ ...b, voci: [b.voci[0], b.voci[2], b.voci[3]] })],
  ])('la bozza cambiata mentre si ritocca (%s): avvisa, non scrive e torna alla scheda', async (_, cambia) => {
    monta(1)
    await screen.findByText('Wall Balls')
    await userEvent.type(screen.getByLabelText('Note coach'), 'Spingi')
    const altra = cambia(structuredClone(BOZZA))
    salvaBozza(ATLETA, altra)
    await salva()
    expect(alert.mostraErrore).toHaveBeenCalledWith('La bozza è cambiata: riapri dalla scheda dell\'atleta.')
    expect(leggiBozza(ATLETA)).toEqual(altra)
    expect(scritture()).toEqual([])
    expect(screen.getByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}`)
  })

  it('in StrictMode l\'effetto doppio torna indietro UNA volta sola, con un avviso solo', async () => {
    render(
      <StrictMode>
        <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
          <MemoryRouter
            initialEntries={['/athletes', `/athletes/${ATLETA}`, `/create?bozza_settimana=${ATLETA}&voce=9`]}
            initialIndex={2}>
            <Routes>
              <Route path="/create" element={<CreateWorkout />} />
              <Route path="*" element={<Posizione />} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </StrictMode>
    )
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}|`)
    await new Promise(r => setTimeout(r, 50))
    expect(screen.getByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}|`)
    expect(alert.mostraErrore).toHaveBeenCalledTimes(1)
  })

  it('senza nessuna bozza: avvisa e torna indietro', async () => {
    localStorage.clear()
    monta(0)
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}`)
    expect(alert.mostraErrore).toHaveBeenCalledTimes(1)
  })
})

// «Prepara workout con IA» (08/12/2026): la Ritocca vale anche sulla bozza
// nuova, che sta sotto una chiave sua e non ha `daLunedi` ma `creata`.
describe('«Ritocca» sulla bozza di Prepara workout', () => {
  const BOZZA_W = {
    frase: 'martedì motore, giovedì forza', creata: '2026-12-08T10:00:00.000Z',
    voci: [GYM, HYROX], avvisi: ['Un avviso'], scartate: [{ frase: 'x', motivo: 'y' }],
  }
  const montaW = (voce) => monta(voce, `bozza_workout=${ATLETA}&voce=${voce}`)

  beforeEach(() => {
    salvaBozzaWorkout(ATLETA, structuredClone(BOZZA_W))
  })

  it('salvare riscrive solo la voce ritoccata e non tocca la bozza della settimana', async () => {
    montaW(1)
    expect(await screen.findByText('Wall Balls')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Note coach'), 'Spingi')
    await salva()
    expect(scritture()).toEqual([])
    const b = leggiBozzaWorkout(ATLETA)
    expect(b.voci[1]).toMatchObject({ nome: 'Motore lungo', data: '2026-12-08', coachNotes: 'Spingi' })
    expect(b.voci[0]).toEqual(GYM)
    expect({ ...b, voci: undefined }).toEqual({ ...BOZZA_W, voci: undefined })
    expect(leggiBozza(ATLETA)).toEqual(BOZZA)
    expect(screen.getByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}`)
  })

  // 09/12/2026: il nome che `vociDaRisposta` sceglie dal contenuto NON è un nome
  // scritto. Toccato il contenuto, Ritocca ne sceglie uno nuovo, come il builder.
  describe('il nome generato dal contenuto', () => {
    const AMRAP = { id: 0.13, type: 'AMRAP', params: { duration: '10:00' }, exercises: [
      { id: 0.14, name: 'Burpees', reps: '10', intensity: '8' },
    ] }
    const due = { ...structuredClone(HYROX), sections: { ...structuredClone(HYROX.sections), blocks: [...structuredClone(HYROX.sections.blocks), AMRAP] } }
    const soloPrimo = { category: 'Hyrox', blocks: HYROX.sections.blocks }
    // Un nome dei due blocchi che col solo primo blocco non sarebbe più pertinente.
    const vecchio = candidatiNome(due.sections).find(n => !candidatiNome(soloPrimo).includes(n))

    it('c\'è un nome che vale solo per i due blocchi (premessa del test)', () => {
      expect(vecchio).toBeTruthy()
    })

    it('toccato il contenuto, il nome generato si rifà dal contenuto nuovo', async () => {
      salvaBozzaWorkout(ATLETA, { ...structuredClone(BOZZA_W), voci: [GYM, { ...due, nome: vecchio }] })
      montaW(1)
      await screen.findByText('Burpees')
      const elimina = screen.getAllByRole('button', { name: 'Elimina il blocco' })
      await userEvent.click(elimina[elimina.length - 1])
      await waitFor(() => expect(screen.queryByText('Burpees')).toBeNull())
      await salva()
      const nome = leggiBozzaWorkout(ATLETA).voci[1].nome
      expect(nome).not.toBe(vecchio)
      expect(candidatiNome(soloPrimo)).toContain(nome)
    })

    it('a contenuto fermo il nome generato resta quello', async () => {
      salvaBozzaWorkout(ATLETA, { ...structuredClone(BOZZA_W), voci: [GYM, { ...due, nome: vecchio }] })
      montaW(1)
      await screen.findByText('Burpees')
      expect(screen.getByRole('button', { name: 'Modifica nome e data' })).toHaveTextContent(vecchio)
      await userEvent.type(screen.getByLabelText('Note coach'), 'Spingi')
      await salva()
      expect(leggiBozzaWorkout(ATLETA).voci[1]).toMatchObject({ nome: vecchio, coachNotes: 'Spingi' })
    })
  })

  it('se `creata` è cambiata: avvisa, non scrive e torna alla scheda', async () => {
    montaW(1)
    await screen.findByText('Wall Balls')
    await userEvent.type(screen.getByLabelText('Note coach'), 'Spingi')
    const altra = { ...structuredClone(BOZZA_W), creata: '2026-12-08T11:00:00.000Z' }
    salvaBozzaWorkout(ATLETA, altra)
    await salva()
    expect(alert.mostraErrore).toHaveBeenCalledWith('La bozza è cambiata: riapri dalla scheda dell\'atleta.')
    expect(leggiBozzaWorkout(ATLETA)).toEqual(altra)
    expect(scritture()).toEqual([])
  })

  it('una voce che non c\'è più: avvisa e torna indietro', async () => {
    montaW(9)
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/athletes/${ATLETA}`)
    expect(alert.mostraErrore).toHaveBeenCalledTimes(1)
    // Testo generico: la voce persa può essere di Prepara, non solo di Duplica.
    expect(alert.mostraErrore).toHaveBeenCalledWith('Questo allenamento non è più nella bozza.')
    expect(leggiBozzaWorkout(ATLETA)).toEqual(BOZZA_W)
  })
})
