import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { registraAvvisoHost } from '../../lib/avviso'

// Perché questi test esistono
// ────────────────────────────
// Scheletri (Task 6): il «Ritocca» del builder vale anche per una seduta dello
// scheletro in modifica (`bozza_scheletro`) e per una casella del mese della
// riproposta (`riproposta`). Tutte e due sono bozze sul dispositivo: salvare
// riscrive UNA voce, senza Supabase e senza toccare la bozza del builder. Si
// romperebbe in silenzio:
//   1. riscrivere la voce sbagliata se la bozza è stata rifatta (o le sedute
//      dello stesso giorno spostate) mentre il builder era aperto;
//   2. perdere i campi della bozza che il builder non conosce;
//   3. bloccare la categoria: la seduta di un giorno può essere di qualsiasi disciplina.

const stato = await vi.hoisted(async () => ({ scritture: [] }))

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
const { DEPOSITO_SCHELETRO } = await import('../../lib/scheletri')
const { DEPOSITO_RIPROPOSTA } = await import('../../lib/riproposta')
const { salvaBozzaWorkout, leggiBozzaWorkout } = await import('../../lib/bozzaWorkout')

const SK = 'sk-1'
const MESE_CAMBIATO = 'Il mese è cambiato nel frattempo: riapri la seduta dal mese.'

function Posizione() {
  const l = useLocation()
  return <p data-testid="posizione">{l.pathname + l.search}</p>
}

/** Il builder aperto da una pagina (dietro c'è `da`), come lo apre la settimana o il mese. */
const monta = (ricerca, da = `/scheletri/${SK}`) => render(
  <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
    <MemoryRouter initialEntries={da ? [da, `/create?${ricerca}`] : [`/create?${ricerca}`]} initialIndex={da ? 1 : 0}>
      <Routes>
        <Route path="/create" element={<CreateWorkout />} />
        <Route path="*" element={<Posizione />} />
      </Routes>
    </MemoryRouter>
  </AuthContext.Provider>
)

const LUNEDI = {
  data: 'g0-0', nome: 'Lento',
  sections: { intensity: '4', category: 'Running', steps: [
    { id: 0.1, type: 'run', duration: '10 km', pace: 'Z2', intensity: '4' },
  ] },
  coachNotes: '',
}
const LUNEDI_BIS = {
  data: 'g0-1', nome: 'Ripetute',
  sections: { intensity: '8', category: 'Running', steps: [
    { id: 0.2, type: 'run', duration: '400m', pace: 'Z4', intensity: '8' },
  ] },
  coachNotes: 'Recupero da fermo',
}
const HYROX = {
  data: 'g2-0', nome: 'Motore',
  sections: { intensity: '7', category: 'Hyrox', blocks: [
    { id: 0.11, type: 'EMOM', params: { interval: '1:00', rounds: '12' }, exercises: [
      { id: 0.12, name: 'Wall Balls', reps: '15', kg: '6', intensity: '8' },
    ] },
  ] },
  coachNotes: '',
}
const BOZZA_SK = {
  id: SK, nome: 'Corsa 6 giorni', creata: '2026-12-16T10:00:00.000Z',
  voci: [LUNEDI, LUNEDI_BIS, HYROX],
  // Campi che la guida aggiunge: il builder non li conosce e li deve lasciare.
  discipline: ['Running'], giorniScelti: [0, 2], passo: 3,
}

const BOZZA_BUILDER = JSON.stringify({
  sourceId: null, modo: 'nuovo', title: 'Workout lasciato a metà', date: '2026-12-01', workoutIntensity: '7',
  category: 'Hyrox', blocks: [], runningSteps: [], gymGroups: [], coachNotes: 'non toccare',
})

async function salva() {
  await userEvent.click(screen.getByRole('button', { name: /Salva seduta/ }))
  await screen.findByTestId('posizione')
}

beforeEach(() => {
  stato.scritture.length = 0
  alert.mostraErrore.mockClear()
  localStorage.clear()
  DEPOSITO_SCHELETRO.salva(SK, structuredClone(BOZZA_SK))
})

describe('una seduta dello scheletro nel builder', () => {
  it('cambiata la distanza, la bozza ha la voce 1 nuova e il resto identico', async () => {
    localStorage.setItem('pushfit_workout_draft', BOZZA_BUILDER)
    monta(`bozza_scheletro=${SK}&voce=1`)
    expect(await screen.findByText('Stai scrivendo la seduta di lunedì')).toBeInTheDocument()
    expect(screen.queryByText('Riprendere la bozza?')).toBeNull()

    await userEvent.click(screen.getByText('400m'))
    const foglio = screen.getByRole('dialog', { name: 'Modifica fase' })
    await userEvent.click(within(foglio).getByRole('button', { name: '1 km' }))
    await userEvent.click(within(foglio).getByRole('button', { name: 'Salva modifiche' }))
    await salva()

    expect(stato.scritture).toEqual([])
    const b = DEPOSITO_SCHELETRO.leggi(SK)
    expect(b.voci[1]).toMatchObject({ data: 'g0-1', nome: 'Ripetute', coachNotes: 'Recupero da fermo' })
    expect(b.voci[1].sections.category).toBe('Running')
    expect(b.voci[1].sections.steps[0].duration).toBe('1 km')
    expect(b.voci[0]).toEqual(LUNEDI)
    expect(b.voci[2]).toEqual(HYROX)
    expect({ ...b, voci: undefined }).toEqual({ ...BOZZA_SK, voci: undefined })
    // La bozza del builder non si tocca.
    expect(localStorage.getItem('pushfit_workout_draft')).toBe(BOZZA_BUILDER)
    expect(screen.getByTestId('posizione')).toHaveTextContent(`/scheletri/${SK}`)
  })

  it('la data è il giorno della settimana, e non si cambia', async () => {
    monta(`bozza_scheletro=${SK}&voce=1`)
    await screen.findByText('400m')
    await userEvent.click(screen.getByRole('button', { name: 'Modifica nome e data' }))
    const foglio = screen.getByRole('dialog', { name: 'Nome e data' })
    expect(foglio.querySelector('[data-data-fissa]')).toHaveTextContent('Lunedì')
  })

  it('la categoria si cambia: la nuova parte vuota e il nome resta', async () => {
    monta(`bozza_scheletro=${SK}&voce=2`)
    await screen.findByText('Wall Balls')
    await userEvent.click(screen.getByRole('button', { name: /^Cambia categoria/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Cambia categoria' }))
    await userEvent.click(screen.getByRole('button', { name: /Corsa/ }))
    // La corsa parte vuota, come in un workout nuovo.
    await userEvent.click(await screen.findByRole('button', { name: /Aggiungi la prima fase/ }))
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Nuova fase' })).getByRole('button', { name: 'Aggiungi fase' }))
    await salva()

    const v = DEPOSITO_SCHELETRO.leggi(SK).voci[2]
    expect(v.nome).toBe('Motore')
    expect(v.sections.category).toBe('Running')
    expect(v.sections.steps).toHaveLength(1)
    expect(v.sections.blocks).toBeUndefined()
    expect(stato.scritture).toEqual([])
  })

  it('uno scheletro nuovo sta sotto «nuovo»', async () => {
    DEPOSITO_SCHELETRO.salva('nuovo', { ...structuredClone(BOZZA_SK), id: null })
    monta('bozza_scheletro=nuovo&voce=2')
    await screen.findByText('Wall Balls')
    await userEvent.type(screen.getByLabelText('Note coach'), 'Spingi')
    await salva()
    expect(DEPOSITO_SCHELETRO.leggi('nuovo').voci[2].coachNotes).toBe('Spingi')
    expect(DEPOSITO_SCHELETRO.leggi(SK)).toEqual(BOZZA_SK)
  })

  it('la bozza dello scheletro rifatta mentre il builder è aperto: rifiuta col testo dello scheletro', async () => {
    monta(`bozza_scheletro=${SK}&voce=1`)
    await screen.findByText('400m')
    await userEvent.type(screen.getByLabelText('Note coach'), ' e corsetta')
    const rifatta = { ...structuredClone(BOZZA_SK), creata: '2026-12-16T11:00:00.000Z' }
    DEPOSITO_SCHELETRO.salva(SK, rifatta)
    await salva()
    expect(alert.mostraErrore).toHaveBeenCalledWith('La settimana è cambiata nel frattempo: riapri la seduta da lì.')
    expect(DEPOSITO_SCHELETRO.leggi(SK)).toEqual(rifatta)
    expect(stato.scritture).toEqual([])
  })

  it('una voce che non c\'è più: avvisa e torna alla settimana dello scheletro', async () => {
    monta(`bozza_scheletro=${SK}&voce=9`, null)
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/scheletri/${SK}`)
    expect(alert.mostraErrore).toHaveBeenCalledWith('Questo allenamento non è più nella bozza.')
    expect(DEPOSITO_SCHELETRO.leggi(SK)).toEqual(BOZZA_SK)
  })
})

const VOCE_MESE = (data, settimana, giorno, seduta, base) => ({ ...structuredClone(base), data, settimana, giorno, seduta })
const BOZZA_MESE = {
  scheletroId: SK, nomeScheletro: 'Corsa 6 giorni', perChi: { tipo: 'atleta', id: 'at-1' },
  lunedi: '2026-12-21', settimane: 2, creata: '2026-12-16T10:00:00.000Z',
  voci: [
    VOCE_MESE('2026-12-21', 0, 0, 0, LUNEDI),
    VOCE_MESE('2026-12-21', 0, 0, 1, LUNEDI_BIS),
    VOCE_MESE('2026-12-28', 1, 0, 0, LUNEDI),
    VOCE_MESE('2026-12-28', 1, 0, 1, LUNEDI_BIS),
  ],
  fatte: [],
}

describe('una casella del mese della riproposta', () => {
  beforeEach(() => {
    DEPOSITO_RIPROPOSTA.salva(SK, structuredClone(BOZZA_MESE))
  })

  it('la testata dice la settimana e il giorno', async () => {
    monta(`riproposta=${SK}&voce=3`, `/scheletri/${SK}/riproponi`)
    expect(await screen.findByText('Stai ritoccando la settimana 2 · lunedì 28')).toBeInTheDocument()
  })

  it('salvare riscrive solo quella casella, e il resto della bozza è com\'era', async () => {
    monta(`riproposta=${SK}&voce=3`, `/scheletri/${SK}/riproponi`)
    await screen.findByText('400m')
    await userEvent.type(screen.getByLabelText('Note coach'), ' lungo')
    await salva()
    expect(stato.scritture).toEqual([])
    const b = DEPOSITO_RIPROPOSTA.leggi(SK)
    expect(b.voci[3]).toMatchObject({ data: '2026-12-28', settimana: 1, giorno: 0, seduta: 1, coachNotes: 'Recupero da fermo lungo' })
    expect(b.voci.slice(0, 3)).toEqual(BOZZA_MESE.voci.slice(0, 3))
    expect({ ...b, voci: undefined }).toEqual({ ...BOZZA_MESE, voci: undefined })
    expect(DEPOSITO_SCHELETRO.leggi(SK)).toEqual(BOZZA_SK)
    expect(screen.getByTestId('posizione')).toHaveTextContent(`/scheletri/${SK}/riproponi`)
  })

  it('la bozza rifatta («Ricomincia») mentre il builder è aperto: rifiuta e la lascia intatta', async () => {
    monta(`riproposta=${SK}&voce=3`, `/scheletri/${SK}/riproponi`)
    await screen.findByText('400m')
    await userEvent.type(screen.getByLabelText('Note coach'), ' lungo')
    const rifatta = { ...structuredClone(BOZZA_MESE), creata: '2026-12-16T11:00:00.000Z' }
    DEPOSITO_RIPROPOSTA.salva(SK, rifatta)
    await salva()
    expect(alert.mostraErrore).toHaveBeenCalledWith(MESE_CAMBIATO)
    expect(DEPOSITO_RIPROPOSTA.leggi(SK)).toEqual(rifatta)
    expect(stato.scritture).toEqual([])
  })

  it('due sedute dello stesso giorno scambiate: stessa data, altra seduta, rifiuta', async () => {
    monta(`riproposta=${SK}&voce=3`, `/scheletri/${SK}/riproponi`)
    await screen.findByText('400m')
    await userEvent.type(screen.getByLabelText('Note coach'), ' lungo')
    const scambiata = structuredClone(BOZZA_MESE)
    ;[scambiata.voci[2], scambiata.voci[3]] = [scambiata.voci[3], scambiata.voci[2]]
    DEPOSITO_RIPROPOSTA.salva(SK, scambiata)
    await salva()
    expect(alert.mostraErrore).toHaveBeenCalledWith(MESE_CAMBIATO)
    expect(DEPOSITO_RIPROPOSTA.leggi(SK)).toEqual(scambiata)
  })

  it('senza pagina dietro, una voce persa torna al mese', async () => {
    monta(`riproposta=${SK}&voce=9`, null)
    expect(await screen.findByTestId('posizione')).toHaveTextContent(`/scheletri/${SK}/riproponi`)
  })
})

describe('precedenza dei parametri', () => {
  it('`bozza_workout` vince su `bozza_scheletro`, e `bozza_scheletro` su `riproposta`', async () => {
    salvaBozzaWorkout('at-1', { creata: 'x', voci: [structuredClone(HYROX)] })
    DEPOSITO_RIPROPOSTA.salva(SK, structuredClone(BOZZA_MESE))
    const { unmount } = monta(`bozza_workout=at-1&bozza_scheletro=${SK}&voce=0`)
    expect(await screen.findByText('Stai ritoccando la bozza dei workout')).toBeInTheDocument()
    unmount()
    monta(`riproposta=${SK}&bozza_scheletro=${SK}&voce=0`)
    expect(await screen.findByText('Stai scrivendo la seduta di lunedì')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('10 km')).toBeInTheDocument())
    expect(leggiBozzaWorkout('at-1').voci[0]).toEqual(HYROX)
  })
})

// Review UX del 21/12/2026: il builder di una seduta della settimana o del mese.
describe('il builder della seduta', () => {
  it('il bottone dice «Salva seduta», la freccia dice dove torna, e salvando l\'avviso lo conferma', async () => {
    let avviso = null
    const via = registraAvvisoHost((a) => { avviso = a })
    try {
      monta(`bozza_scheletro=${SK}&voce=0`)
      expect(await screen.findByRole('button', { name: 'Torna alla settimana' })).toBeInTheDocument()
      await userEvent.click(screen.getByText('10 km'))
      const foglio = screen.getByRole('dialog', { name: 'Modifica fase' })
      await userEvent.click(within(foglio).getByRole('button', { name: '1 km' }))
      await userEvent.click(within(foglio).getByRole('button', { name: 'Salva modifiche' }))
      await salva()
      expect(avviso?.testo).toBe('Seduta salvata nella settimana')
    } finally { via() }
  })

  it('una seduta aggiunta e lasciata vuota si toglie da sola uscendo', async () => {
    const vuota = { data: 'g4-0', nome: '', sections: { intensity: '5', category: 'Running', steps: [] }, coachNotes: '' }
    DEPOSITO_SCHELETRO.salva(SK, { ...structuredClone(BOZZA_SK), voci: [LUNEDI, LUNEDI_BIS, HYROX, vuota] })
    monta(`bozza_scheletro=${SK}&voce=3`)
    await userEvent.click(await screen.findByRole('button', { name: 'Torna alla settimana' }))
    await screen.findByTestId('posizione')
    const b = DEPOSITO_SCHELETRO.leggi(SK)
    expect(b.voci.map(v => v.data)).toEqual(['g0-0', 'g0-1', 'g2-0'])
    expect(b.discipline).toEqual(['Running'])
  })

  it('anche con «Esci senza salvare» la seduta nata vuota si toglie', async () => {
    const vuota = { data: 'g4-0', nome: '', sections: { intensity: '5', category: 'Running', steps: [] }, coachNotes: '' }
    DEPOSITO_SCHELETRO.salva(SK, { ...structuredClone(BOZZA_SK), voci: [LUNEDI, LUNEDI_BIS, HYROX, vuota] })
    monta(`bozza_scheletro=${SK}&voce=3`)
    await userEvent.type(await screen.findByLabelText('Note coach'), 'Mobilità')
    await userEvent.click(screen.getByRole('button', { name: 'Torna alla settimana' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Esci senza salvare' }))
    await screen.findByTestId('posizione')
    expect(DEPOSITO_SCHELETRO.leggi(SK).voci).toHaveLength(3)
  })

  it('una seduta già scritta, aperta e lasciata com\'era, resta', async () => {
    monta(`bozza_scheletro=${SK}&voce=2`)
    await userEvent.click(await screen.findByRole('button', { name: 'Torna alla settimana' }))
    await screen.findByTestId('posizione')
    expect(DEPOSITO_SCHELETRO.leggi(SK).voci).toHaveLength(3)
  })

  it('una seduta di corsa ancora senza fasi si chiama col suo giorno, non «Allenamento libero»', async () => {
    const vuota = { data: 'g6-0', nome: '', sections: { intensity: '5', category: 'Running', steps: [] }, coachNotes: '' }
    DEPOSITO_SCHELETRO.salva(SK, { ...structuredClone(BOZZA_SK), voci: [LUNEDI, LUNEDI_BIS, HYROX, vuota] })
    monta(`bozza_scheletro=${SK}&voce=3`)
    expect(await screen.findByText('Seduta di domenica')).toBeInTheDocument()
    expect(screen.queryByText('Allenamento libero')).toBeNull()
  })

  it('nel mese la freccia dice «Torna al mese» e salvare dice «Seduta aggiornata nel mese»', async () => {
    DEPOSITO_RIPROPOSTA.salva(SK, structuredClone(BOZZA_MESE))
    let avviso = null
    const via = registraAvvisoHost((a) => { avviso = a })
    try {
      monta(`riproposta=${SK}&voce=3`, `/scheletri/${SK}/riproponi`)
      expect(await screen.findByRole('button', { name: 'Torna al mese' })).toBeInTheDocument()
      await userEvent.type(screen.getByLabelText('Note coach'), ' lungo')
      await salva()
      expect(avviso?.testo).toBe('Seduta aggiornata nel mese')
    } finally { via() }
  })
})
