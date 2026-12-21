import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom'
import { segnaTutorialInCorso } from '../../lib/tutorialEventi'

// Perché questi test esistono
// ────────────────────────────
// «I miei modelli» (16/10/2026) sta dentro fogli che servono ad altro: se si
// vede dove non deve («Cambia tipo di blocco», la modifica di una fase, una
// superserie) o con un errore, rovina un foglio che oggi funziona. E un
// modello inserito deve avere id suoi: con gli id del modello, due
// inserimenti darebbero due blocchi legati fra loro.

let modelli = []
let modelliInErrore = false
// Una promessa che tiene in sospeso la lettura di UN modello (`?da_tipo=`):
// serve a guardare la schermata mentre l'allenamento tipo non è arrivato.
let letturaSospesa = null

const MOD = (id, categoria, nome, contenuto) => ({
  id, coach: 'u1', categoria, nome, contenuto, creato_at: `2026-10-2${id.length}T10:00:00Z`, modificato_at: null,
})

vi.mock('../../supabaseClient', () => {
  const catena = {
    select: () => catena,
    eq: () => catena,
    order: () => catena,
    limit: () => Promise.resolve({ data: [], error: null }),
    single: () => Promise.resolve({ data: null, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
  }
  // `modelli_blocco` si legge con `await` dopo `.eq('categoria', …)`, o uno
  // solo con `.eq('id', …).maybeSingle()` (`/create?da_tipo=`).
  const catenaModelli = () => {
    let categoria = null
    let id = null
    const c = {
      select: () => c,
      eq: (col, v) => { if (col === 'categoria') categoria = v; if (col === 'id') id = v; return c },
      maybeSingle: () => (letturaSospesa ?? Promise.resolve())
        .then(() => ({ data: modelli.find(m => m.id === id) ?? null, error: null })),
      then: (ok, ko) => Promise.resolve(modelliInErrore
        ? { data: null, error: { message: 'rete assente' } }
        : { data: modelli.filter(m => !categoria || m.categoria === categoria), error: null }).then(ok, ko),
    }
    return c
  }
  return {
    supabase: {
      from: (t) => (t === 'modelli_blocco' ? catenaModelli() : catena),
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
      functions: { invoke: () => Promise.resolve({ data: null, error: null }) },
    },
  }
})

vi.mock('../../lib/alert', async (originale) => ({ ...(await originale()), mostraErrore: vi.fn() }))
// Statistiche d'uso: si guarda cosa il builder dice, non cosa PostHog manda.
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))

const alert = await import('../../lib/alert')
const { traccia } = await import('../../lib/avvioStatistiche')
/** `foglio_chiuso_subito` del foglio «Aggiungi» (blocchi Hyrox e fasi di corsa). */
const chiusiSubito = () => traccia.mock.calls.filter(c => c[0] === 'foglio_chiuso_subito' && c[1]?.foglio === 'aggiungi_blocco')
const { AuthContext } = await import('../../App')
const CreateWorkout = (await import('../CreateWorkout')).default

const HYROX_A = MOD('a', 'Hyrox', 'EMOM gambe', {
  type: 'EMOM', params: { interval: '1:00', rounds: '12' }, notes: '',
  exercises: [{ id: 0.77, name: 'Wall Balls', reps: '15', kg: '9' }],
})
const HYROX_B = MOD('bb', 'Hyrox', 'AMRAP corto', {
  type: 'AMRAP', params: { duration: '8:00' }, notes: '', exercises: [{ name: 'Burpees', reps: '10' }],
})
const CORSA = MOD('ccc', 'Running', 'Ripetute 400', {
  type: 'repeat', rounds: '8', runDuration: '400m', runPace: 'Z4', recDuration: '1 min', recPace: 'Z1',
})
const GYM = MOD('dddd', 'Gym', 'Panca 4×8', {
  serie: '4', recupero: '2:00', note: '', esercizi: [{ name: 'Panca piana con bilanciere', reps: '8', kg: '70 kg' }],
})
const ROTTO = MOD('eeeee', 'Hyrox', 'Senza tipo', { exercises: [] })

async function conBozza(bozza) {
  localStorage.setItem('pushfit_workout_draft', JSON.stringify({
    sourceId: null, modo: 'nuovo', title: 'Prova', date: '2026-10-26', workoutIntensity: '7',
    blocks: [], runningSteps: [], gymGroups: [], coachNotes: '', ...bozza,
  }))
  render(
    <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
      <MemoryRouter><CreateWorkout /></MemoryRouter>
    </AuthContext.Provider>
  )
  const bozzaTrovata = await screen.findByRole('dialog', { name: 'Riprendere la bozza?' })
  await userEvent.click(within(bozzaTrovata).getByRole('button', { name: 'Riprendi bozza' }))
}

const EMOM_NEL_WORKOUT = {
  id: 0.11, type: 'EMOM', params: { interval: '1:00', rounds: '10' }, notes: '',
  exercises: [{ id: 0.12, name: 'Row', meters: '200m' }],
}

/** Aspetta che i modelli abbiano avuto il tempo di arrivare. */
const dopoIlCaricamento = () => new Promise(r => setTimeout(r, 30))

beforeEach(() => {
  modelli = [HYROX_A, HYROX_B, CORSA, GYM, ROTTO]
  modelliInErrore = false
  letturaSospesa = null
  traccia.mockClear()
  localStorage.clear()
})

describe('«I miei modelli» nel foglio dei blocchi Hyrox', () => {
  it('mostra solo i modelli Hyrox validi', async () => {
    await conBozza({ category: 'Hyrox' })
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    expect(await screen.findByText('Blocchi salvati')).toBeInTheDocument()
    expect(screen.getByText('EMOM gambe')).toBeInTheDocument()
    expect(screen.getByText('AMRAP corto')).toBeInTheDocument()
    expect(screen.queryByText('Ripetute 400')).toBeNull()
    expect(screen.queryByText('Senza tipo')).toBeNull()
    expect(screen.getByRole('link', { name: /Gestisci in Modelli/ })).toHaveAttribute('href', '/modelli?categoria=Hyrox')
    // Il segno del tutorial (capitolo 2) sta sulla sezione stessa, senza un contenitore in più.
    const sezione = screen.getByRole('region', { name: 'Blocchi salvati' })
    expect(sezione).toHaveAttribute('data-guida', 'miei-modelli')
    expect(sezione.parentElement.className).toContain('empty:hidden')
  })

  it('toccarne uno aggiunge il blocco in fondo, aperto, con id nuovi e senza chiedere i numeri', async () => {
    await conBozza({ category: 'Hyrox', blocks: [EMOM_NEL_WORKOUT] })
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    await userEvent.click(await screen.findByText('EMOM gambe'))

    await waitFor(() => expect(document.querySelectorAll('[data-blocco-id]')).toHaveLength(2))
    const nuovo = document.querySelectorAll('[data-blocco-id]')[1]
    expect(nuovo.querySelector('[data-tipo-blocco]')).toHaveTextContent('EMOM')
    expect(nuovo.getAttribute('data-blocco-id')).not.toBe(String(EMOM_NEL_WORKOUT.id))
    // Aperto: dentro c'è il suo esercizio, con un id che non è quello del modello.
    expect(within(nuovo).getByText('Wall Balls')).toBeInTheDocument()
    expect(within(nuovo).getByText('Cambia tipo di blocco')).toBeInTheDocument()
    // Nessun foglio dei numeri: il modello li ha già.
    expect(screen.queryByRole('dialog', { name: 'EMOM' })).toBeNull()
    expect(screen.queryByText('Aggiungi Blocco')).toBeNull()
  })

  it('«Cambia tipo di blocco» non mostra i modelli', async () => {
    await conBozza({ category: 'Hyrox', blocks: [EMOM_NEL_WORKOUT] })
    await userEvent.click(document.querySelector('[data-blocco-id] [data-tipo-blocco]'))
    await userEvent.click(screen.getByText('Cambia tipo di blocco'))
    expect(await screen.findByText('Cambia tipo di blocco', { selector: 'h3' })).toBeInTheDocument()
    await dopoIlCaricamento()
    expect(screen.queryByText('Blocchi salvati')).toBeNull()
  })

  it('senza modelli il foglio è quello di sempre', async () => {
    modelli = [CORSA]
    await conBozza({ category: 'Hyrox' })
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    await dopoIlCaricamento()
    expect(screen.queryByText('Blocchi salvati')).toBeNull()
    // Niente segno del tutorial (il passo lo dà per assente e offre di saltare), e il
    // contenitore resta vuoto: `empty:hidden` toglie il suo margine.
    expect(document.querySelector('[data-guida="miei-modelli"]')).toBeNull()
    const sotto = [...document.querySelectorAll('div')].find(d => d.className.includes('empty:hidden') && d.className.includes('mt-5'))
    expect(sotto).toBeTruthy()
    expect(sotto.childElementCount).toBe(0)
  })

  it('con la lettura in errore il foglio è quello di sempre', async () => {
    modelliInErrore = true
    await conBozza({ category: 'Hyrox' })
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    await dopoIlCaricamento()
    expect(screen.queryByText('Blocchi salvati')).toBeNull()
  })
})

describe('«I miei modelli» nel foglio delle fasi di corsa', () => {
  it('in aggiunta mostra i modelli Running, e toccarne uno aggiunge la fase', async () => {
    await conBozza({ category: 'Running', runningSteps: [{ id: 0.21, type: 'run', duration: '5 km', pace: 'Z2', intensity: '5' }] })
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi fase/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Nuova fase' })
    await userEvent.click(await within(foglio).findByText('Ripetute 400'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nuova fase' })).toBeNull())
    expect(screen.getAllByRole('button', { name: 'Salva fase' })).toHaveLength(2)
  })

  it('non mescola gli allenamenti tipo ai Blocchi', async () => {
    modelli = [...modelli, MOD('tipo1', 'Running', 'Lungo domenicale', {
      tipo: 'allenamento', pezzi: [{ type: 'run', duration: '10 km', pace: 'Z2', intensity: '5' }],
    })]
    await conBozza({ category: 'Running', runningSteps: [{ id: 0.21, type: 'run', duration: '5 km', pace: 'Z2', intensity: '5' }] })
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi fase/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Nuova fase' })
    const sezione = await within(foglio).findByRole('region', { name: 'Fasi salvate' })
    expect(within(sezione).getByText('Ripetute 400')).toBeInTheDocument()
    expect(within(sezione).queryByText('Lungo domenicale')).toBeNull()
  })

  it('in modifica di una fase non mostra i modelli', async () => {
    await conBozza({ category: 'Running', runningSteps: [{ id: 0.21, type: 'run', duration: '5 km', pace: 'Z2', intensity: '5' }] })
    await userEvent.click(screen.getByText('5 km'))
    const foglio = await screen.findByRole('dialog', { name: 'Modifica fase' })
    await dopoIlCaricamento()
    expect(within(foglio).queryByText('Fasi salvate')).toBeNull()
  })
})

describe('«I miei modelli» nel foglio degli esercizi Gym', () => {
  const SUPERSERIE = {
    id: 0.41, fase: 'principale', serie: '3', recupero: '1:30', note: '',
    esercizi: [{ id: 0.42, name: 'Trazioni', reps: '8' }, { id: 0.43, name: 'Dip', reps: '10' }],
  }

  it('aggiungendo alla fase principale mostra i modelli Gym, e toccarne uno aggiunge il gruppo', async () => {
    await conBozza({ category: 'Gym' })
    await userEvent.click(await screen.findByRole('button', { name: /Aggiungi il primo esercizio/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Aggiungi esercizi' })
    await userEvent.click(await within(foglio).findByText('Panca 4×8'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Aggiungi esercizi' })).toBeNull())
    const gruppo = document.querySelector('[data-gruppo-gym]')
    expect(gruppo).not.toBeNull()
    expect(within(gruppo).getByText(/Panca piana con bilanciere/)).toBeInTheDocument()
    // È nella fase principale: la barra della card è piena (4px), non quella delle altre fasi.
    expect(gruppo.querySelector('.bg-gym').style.width).toBe('4px')
  })

  it('dentro una superserie non mostra i modelli', async () => {
    await conBozza({ category: 'Gym', gymGroups: [SUPERSERIE] })
    await userEvent.click(await screen.findByRole('button', { name: /Aggiungi un esercizio qui/ }))
    const foglio = await screen.findByRole('dialog', { name: /Aggiungi alla/ })
    await dopoIlCaricamento()
    expect(within(foglio).queryByText('Gruppi salvati')).toBeNull()
  })
})

describe('la testata del builder', () => {
  // L'icona «Modelli» in alto è stata tolta il 18/12/2026: non deve tornare.
  it('non ha più l\'icona «Modelli»', async () => {
    render(
      <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
        <MemoryRouter initialEntries={['/create']}>
          <Routes>
            <Route path="/create" element={<CreateWorkout />} />
            <Route path="/modelli" element={<p>pagina dei modelli</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    )
    await screen.findByRole('button', { name: /Hyrox/ })
    expect(screen.queryByRole('button', { name: 'Modelli' })).toBeNull()
  })
})

describe('andare ai modelli dal builder', () => {
  // La spec: «se il workout ha modifiche non salvate, la bozza le conserva già».
  // Il collegamento del foglio chiedeva «Sei sicuro?» e, confermando, cancellava
  // la bozza; l'icona della testata invece usciva e la teneva. Ora tutti e due
  // escono senza chiedere e la bozza resta.
  const montaConModelli = () => render(
    <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
      <MemoryRouter initialEntries={['/create']}>
        <Routes>
          <Route path="/create" element={<CreateWorkout />} />
          <Route path="/modelli" element={<p>pagina dei modelli</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
  const conBozzaRipresa = async () => {
    localStorage.setItem('pushfit_workout_draft', JSON.stringify({
      sourceId: null, modo: 'nuovo', title: 'A metà', date: '2026-10-26', workoutIntensity: '7',
      category: 'Hyrox', blocks: [EMOM_NEL_WORKOUT], runningSteps: [], gymGroups: [], coachNotes: '',
    }))
    montaConModelli()
    const d = await screen.findByRole('dialog', { name: 'Riprendere la bozza?' })
    await userEvent.click(within(d).getByRole('button', { name: 'Riprendi bozza' }))
  }

  it('«Gestisci in Modelli» esce senza chiedere e la bozza resta', async () => {
    await conBozzaRipresa()
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    await userEvent.click((await screen.findAllByRole('link', { name: /Gestisci in Modelli/ }))[0])
    expect(await screen.findByText('pagina dei modelli')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Uscire senza salvare?' })).toBeNull()
    expect(JSON.parse(localStorage.getItem('pushfit_workout_draft')).blocks).toHaveLength(1)
  })
})


// ── «Allenamenti tipo» nei fogli di aggiunta (16/12/2026) ──────────────────
// Un allenamento tipo porta più pezzi in un tocco: in un workout vuoto entrano
// e basta, in uno con dei contenuti si chiede «Aggiungi in coda» o
// «Sostituisci tutto». Tre cose si romperebbero in silenzio: due inserimenti
// dello stesso modello con gli stessi id (pezzi legati fra loro); in Gym i
// gruppi messi nella fase da cui si è aperto il picker invece che nella loro;
// e un `?da_tipo=` che non c'è più, con una schermata vuota senza un perché.

const PROGRESSIVO = MOD('tipo-run', 'Running', 'Progressivo 10 km', {
  tipo: 'allenamento',
  pezzi: [
    { type: 'run', duration: '8 km', pace: 'Z2', intensity: '5' },
    { type: 'run', duration: '2 km', pace: 'Z4', intensity: '7' },
  ],
})
const GAMBE = MOD('tipo-gym', 'Gym', 'Gambe complete', {
  tipo: 'allenamento',
  pezzi: [
    { fase: 'riscaldamento', serie: '2', recupero: '1:00', note: '', esercizi: [{ name: 'Squat a corpo libero', reps: '15' }] },
    { fase: 'principale', serie: '4', recupero: '2:00', note: '', esercizi: [{ name: 'Stacco rumeno', reps: '8', kg: '60 kg' }] },
  ],
})
const STAZIONI = MOD('tipo-hy', 'Hyrox', 'Seduta stazioni', {
  tipo: 'allenamento',
  pezzi: [
    { type: 'WarmUp', params: { duration: '5:00' }, notes: 'Corsa leggera', exercises: [] },
    { type: 'AMRAP', params: { duration: '12:00' }, notes: '', exercises: [{ name: 'Burpees', reps: '10' }] },
  ],
})
const FASE_5KM = { id: 0.21, type: 'run', duration: '5 km', pace: 'Z2', intensity: '5' }
const SCELTA = "Usa l'allenamento"

/** Le fasi di corsa nel workout, nell'ordine in cui si vedono. */
const fasiCorsa = () => [...document.querySelectorAll('[data-drag-item]')]

/** Apre «Nuova fase» e tocca l'allenamento tipo «Progressivo 10 km». */
async function usaProgressivo() {
  await userEvent.click(screen.getByRole('button', { name: 'Aggiungi una fase di corsa' }))
  const foglio = await screen.findByRole('dialog', { name: 'Nuova fase' })
  const sezione = await within(foglio).findByRole('region', { name: 'Allenamenti salvati' })
  await userEvent.click(within(sezione).getByText('Progressivo 10 km'))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nuova fase' })).toBeNull())
}

describe('«Allenamenti tipo» nei fogli di aggiunta', () => {
  beforeEach(() => {
    modelli = [HYROX_A, CORSA, GYM, PROGRESSIVO, GAMBE, STAZIONI]
    alert.mostraErrore.mockClear()
  })

  it('in un workout di corsa vuoto le fasi entrano senza chiedere niente', async () => {
    await conBozza({ category: 'Running' })
    await usaProgressivo()
    await waitFor(() => expect(fasiCorsa()).toHaveLength(2))
    expect(screen.queryByRole('dialog', { name: SCELTA })).toBeNull()
    expect(fasiCorsa()[0]).toHaveTextContent('8 km')
    expect(fasiCorsa()[1]).toHaveTextContent('2 km')
  })

  it('la sezione «Allenamenti tipo» sta sotto i Blocchi e non li mescola', async () => {
    await conBozza({ category: 'Running' })
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi una fase di corsa' }))
    const foglio = await screen.findByRole('dialog', { name: 'Nuova fase' })
    const tipi = await within(foglio).findByRole('region', { name: 'Allenamenti salvati' })
    const blocchi = within(foglio).getByRole('region', { name: 'Fasi salvate' })
    expect(within(tipi).queryByText('Ripetute 400')).toBeNull()
    expect(within(blocchi).queryByText('Progressivo 10 km')).toBeNull()
    // Sotto: nel documento la sezione dei Blocchi viene prima.
    expect(blocchi.compareDocumentPosition(tipi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  describe('in un workout con una fase chiede cosa fare', () => {
    it('«Aggiungi in coda»: tre fasi, la prima è quella di prima', async () => {
      await conBozza({ category: 'Running', runningSteps: [FASE_5KM] })
      await usaProgressivo()
      const scelta = await screen.findByRole('dialog', { name: SCELTA })
      expect(within(scelta).getByRole('button', { name: 'Sostituisci tutto' })).toBeInTheDocument()
      expect(within(scelta).getByRole('button', { name: 'Annulla' })).toBeInTheDocument()
      await userEvent.click(within(scelta).getByRole('button', { name: 'Aggiungi in coda' }))
      await waitFor(() => expect(fasiCorsa()).toHaveLength(3))
      expect(fasiCorsa()[0]).toHaveTextContent('5 km')
      expect(fasiCorsa()[1]).toHaveTextContent('8 km')
      expect(screen.queryByRole('dialog', { name: SCELTA })).toBeNull()
    })

    it('«Sostituisci tutto»: restano le due fasi del modello, titolo compreso', async () => {
      await conBozza({ category: 'Running', runningSteps: [FASE_5KM] })
      await usaProgressivo()
      const scelta = await screen.findByRole('dialog', { name: SCELTA })
      await userEvent.click(within(scelta).getByRole('button', { name: 'Sostituisci tutto' }))
      await waitFor(() => expect(fasiCorsa()).toHaveLength(2))
      expect(screen.queryByText('5 km')).toBeNull()
      // Il titolo del workout non si tocca: lo dice la bozza riscritta.
      await waitFor(() => expect(JSON.parse(localStorage.getItem('pushfit_workout_draft')).runningSteps).toHaveLength(2))
      expect(JSON.parse(localStorage.getItem('pushfit_workout_draft')).title).toBe('Prova')
    })

    it('«Annulla»: la fase di prima, sola', async () => {
      await conBozza({ category: 'Running', runningSteps: [FASE_5KM] })
      await usaProgressivo()
      const scelta = await screen.findByRole('dialog', { name: SCELTA })
      await userEvent.click(within(scelta).getByRole('button', { name: 'Annulla' }))
      await waitFor(() => expect(screen.queryByRole('dialog', { name: SCELTA })).toBeNull())
      expect(fasiCorsa()).toHaveLength(1)
    })

    // Statistiche d'uso: il foglio «Aggiungi» conta come usato solo quando i
    // pezzi entrano davvero. Prima il tocco sull'allenamento tipo lo segnava
    // subito, e un «Annulla» nel foglio di scelta sembrava una scelta fatta.
    describe('le statistiche del foglio «Aggiungi»', () => {
      it('«Annulla»: il foglio conta come chiuso senza sceglierci niente', async () => {
        await conBozza({ category: 'Running', runningSteps: [FASE_5KM] })
        await usaProgressivo()
        expect(chiusiSubito()).toHaveLength(0)
        const scelta = await screen.findByRole('dialog', { name: SCELTA })
        await userEvent.click(within(scelta).getByRole('button', { name: 'Annulla' }))
        await waitFor(() => expect(screen.queryByRole('dialog', { name: SCELTA })).toBeNull())
        expect(chiusiSubito()).toHaveLength(1)
      })

      it('«Aggiungi in coda»: una scelta fatta, nessun foglio chiuso a vuoto', async () => {
        await conBozza({ category: 'Running', runningSteps: [FASE_5KM] })
        await usaProgressivo()
        const scelta = await screen.findByRole('dialog', { name: SCELTA })
        await userEvent.click(within(scelta).getByRole('button', { name: 'Aggiungi in coda' }))
        await waitFor(() => expect(fasiCorsa()).toHaveLength(3))
        expect(chiusiSubito()).toHaveLength(0)
      })

      it('Hyrox, «Annulla» dopo il foglio dei blocchi: conta come chiuso a vuoto', async () => {
        await conBozza({ category: 'Hyrox', blocks: [EMOM_NEL_WORKOUT] })
        await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
        const sezione = await screen.findByRole('region', { name: 'Allenamenti salvati' })
        await userEvent.click(within(sezione).getByText('Seduta stazioni'))
        const scelta = await screen.findByRole('dialog', { name: SCELTA })
        expect(chiusiSubito()).toHaveLength(0)
        await userEvent.click(within(scelta).getByRole('button', { name: 'Annulla' }))
        await waitFor(() => expect(screen.queryByRole('dialog', { name: SCELTA })).toBeNull())
        expect(chiusiSubito()).toHaveLength(1)
      })

      it('Hyrox, «Sostituisci tutto»: nessun foglio chiuso a vuoto', async () => {
        await conBozza({ category: 'Hyrox', blocks: [EMOM_NEL_WORKOUT] })
        await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
        const sezione = await screen.findByRole('region', { name: 'Allenamenti salvati' })
        await userEvent.click(within(sezione).getByText('Seduta stazioni'))
        await userEvent.click(within(await screen.findByRole('dialog', { name: SCELTA })).getByRole('button', { name: 'Sostituisci tutto' }))
        await waitFor(() => expect(document.querySelectorAll('[data-blocco-id]')).toHaveLength(2))
        expect(chiusiSubito()).toHaveLength(0)
      })
    })
  })

  it('usato due volte: quattro fasi, ciascuna con un id suo', async () => {
    await conBozza({ category: 'Running' })
    await usaProgressivo()
    await waitFor(() => expect(fasiCorsa()).toHaveLength(2))
    await usaProgressivo()
    await userEvent.click(within(await screen.findByRole('dialog', { name: SCELTA })).getByRole('button', { name: 'Aggiungi in coda' }))
    await waitFor(() => expect(fasiCorsa()).toHaveLength(4))
    await waitFor(() => expect(JSON.parse(localStorage.getItem('pushfit_workout_draft')).runningSteps).toHaveLength(4))
    const ids = JSON.parse(localStorage.getItem('pushfit_workout_draft')).runningSteps.map(s => s.id)
    expect(ids.every(id => typeof id === 'number')).toBe(true)
    expect(new Set(ids).size).toBe(4)
  })

  it('Hyrox vuoto: i blocchi entrano, si apre il primo', async () => {
    await conBozza({ category: 'Hyrox' })
    await userEvent.click(screen.getByRole('button', { name: /Aggiungi blocco/i }))
    const sezione = await screen.findByRole('region', { name: 'Allenamenti salvati' })
    await userEvent.click(within(sezione).getByText('Seduta stazioni'))
    await waitFor(() => expect(document.querySelectorAll('[data-blocco-id]')).toHaveLength(2))
    expect(screen.queryByText('Aggiungi Blocco')).toBeNull()
    // Nessun foglio dei numeri (9-blocco-confermato): il dialogo porta il nome
    // del tipo di blocco e il bottone di conferma «Aggiungi blocco».
    await dopoIlCaricamento()
    expect(screen.queryByRole('dialog', { name: 'WarmUp' })).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'AMRAP' })).toBeNull()
    expect(screen.queryAllByRole('dialog').filter(d => within(d).queryByRole('button', { name: 'Aggiungi blocco' }))).toHaveLength(0)
    const [primo, secondo] = document.querySelectorAll('[data-blocco-id]')
    expect(within(primo).getByText('Cambia tipo di blocco')).toBeInTheDocument()
    expect(within(secondo).queryByText('Cambia tipo di blocco')).toBeNull()
  })

  it('Gym, «Sostituisci tutto»: via i gruppi di tutte le fasi, quelli del modello nella loro', async () => {
    await conBozza({
      category: 'Gym',
      gymGroups: [{ id: 0.51, fase: 'principale', serie: '3', recupero: '1:30', note: '', esercizi: [{ id: 0.52, name: 'Trazioni', reps: '8' }] }],
    })
    // Aperto dal defaticamento: i gruppi del modello NON vanno lì.
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi al defaticamento' }))
    const foglio = await screen.findByRole('dialog', { name: 'Aggiungi al defaticamento' })
    const sezione = await within(foglio).findByRole('region', { name: 'Allenamenti salvati' })
    await userEvent.click(within(sezione).getByText('Gambe complete'))
    await userEvent.click(within(await screen.findByRole('dialog', { name: SCELTA })).getByRole('button', { name: 'Sostituisci tutto' }))

    await waitFor(() => expect(document.querySelectorAll('[data-gruppo-gym]')).toHaveLength(2))
    expect(screen.queryByText(/Trazioni/)).toBeNull()
    const nella = (fase) => document.querySelectorAll(`[data-fase-gym="${fase}"] [data-gruppo-gym]`)
    expect(nella('riscaldamento')).toHaveLength(1)
    expect(nella('riscaldamento')[0]).toHaveTextContent('Squat a corpo libero')
    expect(nella('principale')).toHaveLength(1)
    expect(nella('principale')[0]).toHaveTextContent('Stacco rumeno')
    expect(nella('defaticamento')).toHaveLength(0)
  })

  describe('dove la sezione non c\'è', () => {
    it('nel «Cambia tipo di blocco»', async () => {
      await conBozza({ category: 'Hyrox', blocks: [EMOM_NEL_WORKOUT] })
      await userEvent.click(document.querySelector('[data-blocco-id] [data-tipo-blocco]'))
      await userEvent.click(screen.getByText('Cambia tipo di blocco'))
      expect(await screen.findByText('Cambia tipo di blocco', { selector: 'h3' })).toBeInTheDocument()
      await dopoIlCaricamento()
      expect(screen.queryByRole('region', { name: 'Allenamenti salvati' })).toBeNull()
    })

    it('nella modifica di una fase', async () => {
      await conBozza({ category: 'Running', runningSteps: [FASE_5KM] })
      await userEvent.click(screen.getByText('5 km'))
      await screen.findByRole('dialog', { name: 'Modifica fase' })
      await dopoIlCaricamento()
      expect(screen.queryByRole('region', { name: 'Allenamenti salvati' })).toBeNull()
    })

    it('dentro una superserie', async () => {
      await conBozza({
        category: 'Gym',
        gymGroups: [{ id: 0.41, fase: 'principale', serie: '3', recupero: '1:30', note: '',
          esercizi: [{ id: 0.42, name: 'Trazioni', reps: '8' }, { id: 0.43, name: 'Dip', reps: '10' }] }],
      })
      await userEvent.click(await screen.findByRole('button', { name: /Aggiungi un esercizio qui/ }))
      await screen.findByRole('dialog', { name: /Aggiungi alla/ })
      await dopoIlCaricamento()
      expect(screen.queryByRole('region', { name: 'Allenamenti salvati' })).toBeNull()
    })

    it('nel builder di un allenamento tipo', async () => {
      render(
        <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
          <MemoryRouter initialEntries={['/create?modello=nuovo&categoria=Running&tipo=allenamento']}>
            <Routes><Route path="/create" element={<CreateWorkout />} /></Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      )
      await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi una fase di corsa' }))
      await screen.findByRole('dialog', { name: 'Nuova fase' })
      await dopoIlCaricamento()
      expect(screen.queryByRole('region', { name: 'Allenamenti salvati' })).toBeNull()
    })
  })
})

describe('«Usa in un workout nuovo»: /create?da_tipo=', () => {
  const montaDaTipo = (id) => render(
    <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
      <MemoryRouter initialEntries={[`/create?da_tipo=${id}`]}>
        <Routes><Route path="/create" element={<CreateWorkout />} /></Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )

  beforeEach(() => {
    modelli = [CORSA, PROGRESSIVO]
    alert.mostraErrore.mockClear()
  })

  it('un id valido: il builder di corsa con le due fasi dentro', async () => {
    montaDaTipo('tipo-run')
    await waitFor(() => expect(fasiCorsa()).toHaveLength(2))
    expect(screen.getByRole('button', { name: 'Cambia categoria: Corsa' })).toBeInTheDocument()
    expect(fasiCorsa()[0]).toHaveTextContent('8 km')
    expect(alert.mostraErrore).not.toHaveBeenCalled()
  })

  it('un id che non c\'è: avviso e builder vuoto, nessuna schermata bianca', async () => {
    montaDaTipo('nonesiste')
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalledWith('Questo allenamento non c\'è più.'))
    expect(await screen.findByRole('button', { name: /Aggiungi blocco/i })).toBeInTheDocument()
    expect(document.querySelectorAll('[data-blocco-id]')).toHaveLength(0)
    expect(fasiCorsa()).toHaveLength(0)
  })

  it('un Blocco (non un allenamento tipo) conta come assente', async () => {
    montaDaTipo('ccc')
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalledWith('Questo allenamento non c\'è più.'))
    expect(fasiCorsa()).toHaveLength(0)
  })

  // Una bozza a metà di un altro workout non si perde in silenzio: si chiede
  // prima, come aprendo /create. Saltare la domanda la faceva cancellare dalla
  // prima modifica, da «Sì, esci» o dal salvataggio.
  const BOZZA_A_META = {
    sourceId: null, modo: 'nuovo', title: 'A metà', date: '2026-10-26', workoutIntensity: '7',
    category: 'Hyrox', blocks: [EMOM_NEL_WORKOUT], runningSteps: [], gymGroups: [], coachNotes: '',
  }
  const bozzaSalvata = () => JSON.parse(localStorage.getItem('pushfit_workout_draft'))

  it('con una bozza a metà la propone prima', async () => {
    localStorage.setItem('pushfit_workout_draft', JSON.stringify(BOZZA_A_META))
    montaDaTipo('tipo-run')
    expect(await screen.findByRole('dialog', { name: 'Riprendere la bozza?' })).toBeInTheDocument()
    await dopoIlCaricamento()
    expect(fasiCorsa()).toHaveLength(0)
  })

  it('«Conferma»: torna la bozza, l\'allenamento tipo non entra e la bozza resta', async () => {
    localStorage.setItem('pushfit_workout_draft', JSON.stringify(BOZZA_A_META))
    montaDaTipo('tipo-run')
    const d = await screen.findByRole('dialog', { name: 'Riprendere la bozza?' })
    await userEvent.click(within(d).getByRole('button', { name: 'Riprendi bozza' }))
    await waitFor(() => expect(document.querySelectorAll('[data-blocco-id]')).toHaveLength(1))
    expect(document.querySelector('[data-blocco-id]').getAttribute('data-blocco-id')).toBe(String(EMOM_NEL_WORKOUT.id))
    await dopoIlCaricamento()
    // Nessuna fase di corsa: l'unica riga trascinabile è il blocco della bozza.
    expect(screen.queryAllByRole('button', { name: 'Salva fase' })).toHaveLength(0)
    expect(screen.queryByText('8 km')).toBeNull()
    expect(bozzaSalvata()).toMatchObject({ title: 'A metà', category: 'Hyrox', runningSteps: [] })
    expect(bozzaSalvata().blocks.map(b => b.id)).toEqual([EMOM_NEL_WORKOUT.id])
  })

  it('«Annulla»: si parte dall\'allenamento tipo', async () => {
    localStorage.setItem('pushfit_workout_draft', JSON.stringify(BOZZA_A_META))
    montaDaTipo('tipo-run')
    const d = await screen.findByRole('dialog', { name: 'Riprendere la bozza?' })
    await userEvent.click(within(d).getByRole('button', { name: 'Ricomincia' }))
    await waitFor(() => expect(fasiCorsa()).toHaveLength(2))
    expect(fasiCorsa()[0]).toHaveTextContent('8 km')
    expect(document.querySelectorAll('[data-blocco-id]')).toHaveLength(0)
    // La bozza scartata lascia il posto al workout dell'allenamento tipo.
    await waitFor(() => expect(bozzaSalvata()?.runningSteps).toHaveLength(2))
    expect(bozzaSalvata()).toMatchObject({ title: '', category: 'Running', blocks: [] })
    expect(bozzaSalvata().runningSteps.map(s => s.duration)).toEqual(['8 km', '2 km'])
  })

  // Un workout aperto da un allenamento tipo è un lavoro da tenere, come uno
  // nuovo con dei contenuti: le uscite con `data-tiene-bozza` («Gestisci i
  // modelli», l'icona Modelli) escono senza chiedere, quindi la bozza deve
  // esserci già. Prima non c'era, e il workout appena aperto si perdeva.
  it('senza bozza: appena arrivato, la bozza tiene i pezzi dell\'allenamento tipo', async () => {
    montaDaTipo('tipo-run')
    await waitFor(() => expect(fasiCorsa()).toHaveLength(2))
    await waitFor(() => expect(bozzaSalvata()).not.toBeNull())
    expect(bozzaSalvata()).toMatchObject({ sourceId: null, modo: 'nuovo', category: 'Running' })
    expect(bozzaSalvata().runningSteps.map(s => s.duration)).toEqual(['8 km', '2 km'])
  })

  it('«Gestisci in Modelli» esce senza chiedere e il workout resta nella bozza', async () => {
    render(
      <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
        <MemoryRouter initialEntries={['/create?da_tipo=tipo-run']}>
          <Routes>
            <Route path="/create" element={<CreateWorkout />} />
            <Route path="/modelli" element={<p>pagina dei modelli</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    )
    await waitFor(() => expect(fasiCorsa()).toHaveLength(2))
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi una fase di corsa' }))
    await userEvent.click((await screen.findAllByRole('link', { name: /Gestisci in Modelli/ }))[0])
    expect(await screen.findByText('pagina dei modelli')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Uscire senza salvare?' })).toBeNull()
    expect(bozzaSalvata().runningSteps).toHaveLength(2)
  })

  // Capitolo 2 del tutorial (21/12/2026): il coach riapre il workout del capitolo 1 solo
  // per salvarne dei modelli, poi la guida gli fa toccare Libreria. «Uscire senza
  // salvare?» con un bottone rosso lo spaventava a vuoto: il workout resta com'è apposta.
  it('col tutorial aperto, la voce della barra che la guida fa toccare esce senza chiedere', async () => {
    segnaTutorialInCorso(true)
    try {
      render(
        <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
          <MemoryRouter initialEntries={['/create?da_tipo=tipo-run']}>
            <Routes>
              <Route path="/create" element={<><CreateWorkout />
                <Link to="/libreria" data-guida="nav-libreria">Libreria</Link>
                <Link to="/modelli">Senza guida</Link></>} />
              <Route path="/libreria" element={<p>pagina della libreria</p>} />
              <Route path="/modelli" element={<p>pagina dei modelli</p>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      )
      // Un workout con dentro due fasi di corsa: col tutorial la bozza non si scrive.
      await waitFor(() => expect(fasiCorsa()).toHaveLength(2))
      // Un collegamento qualsiasi chiede ancora.
      await userEvent.click(screen.getByRole('link', { name: 'Senza guida' }))
      const d = await screen.findByRole('dialog', { name: 'Uscire senza salvare?' })
      await userEvent.click(within(d).getByRole('button', { name: 'Annulla' }))
      await userEvent.click(screen.getByRole('link', { name: 'Libreria' }))
      expect(await screen.findByText('pagina della libreria')).toBeInTheDocument()
      expect(screen.queryByRole('dialog', { name: 'Uscire senza salvare?' })).toBeNull()
    } finally {
      segnaTutorialInCorso(false)
    }
  })

  it('un id che non c\'è: nessuna bozza scritta', async () => {
    montaDaTipo('nonesiste')
    await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalled())
    await dopoIlCaricamento()
    expect(bozzaSalvata()).toBeNull()
  })

  // Sul desktop la colonna delle impostazioni (categoria Hyrox, «Salva
  // workout») si vedeva per un attimo prima che l'allenamento tipo arrivasse.
  describe('sul desktop', () => {
    const vera = window.matchMedia
    beforeEach(() => {
      window.matchMedia = (q) => ({
        matches: true, media: q, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {},
        addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
      })
      document.documentElement.classList.add('desktop')
    })
    afterEach(() => {
      window.matchMedia = vera
      document.documentElement.classList.remove('desktop')
    })

    it('finché l\'allenamento tipo non arriva c\'è solo il segnaposto, poi la colonna', async () => {
      let arriva
      letturaSospesa = new Promise(r => { arriva = r })
      montaDaTipo('tipo-run')
      expect(await screen.findByLabelText('Carico il modello')).toBeInTheDocument()
      await dopoIlCaricamento()
      expect(screen.queryByRole('complementary', { name: 'Impostazioni del workout' })).toBeNull()
      expect(screen.queryByRole('button', { name: /Salva workout/ })).toBeNull()
      arriva()
      expect(await screen.findByRole('complementary', { name: 'Impostazioni del workout' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Corsa', pressed: true })).toBeInTheDocument()
      expect(screen.queryByLabelText('Carico il modello')).toBeNull()
    })

    it('se la lettura fallisce: avviso e il builder di sempre, con la colonna', async () => {
      let fallisce
      letturaSospesa = new Promise((_, ko) => { fallisce = ko })
      montaDaTipo('tipo-run')
      expect(await screen.findByLabelText('Carico il modello')).toBeInTheDocument()
      fallisce(new Error('rete assente'))
      await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalledWith('Non riesco a caricare l\'allenamento. Controlla la connessione e riprova.'))
      expect(await screen.findByRole('complementary', { name: 'Impostazioni del workout' })).toBeInTheDocument()
      expect(screen.queryByLabelText('Carico il modello')).toBeNull()
    })
  })
})
