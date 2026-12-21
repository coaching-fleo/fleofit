import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'

// Perché questo test esiste
// ──────────────────────────
// La TV riconosce la challenge dal workout (`sections.challenge`) e mostra le
// sue schermate; il tempo arriva nel `timer_state` di sempre, nel campo
// `challenge`. La TV per i browser vecchi delle Smart TV (/tv-vecchia, build
// con VITE_TV_VECCHIA) NON le ha: lì una challenge resta la locandina Hyrox di
// sempre, e il `timer_state` senza i campi del timer guidato non la sposta.

const CHALLENGE = {
  id: 'w1', title: 'PUSHFIT CHALLENGE · 15′ @9', coach_notes: '',
  sections: { category: 'Hyrox', intensity: '9', challenge: 'c1', sesso: 'uomo', blocks: [{ id: 1, type: 'Cash In', params: { rounds: '1' }, notes: '', exercises: [
    { id: 2, name: 'SkiErg', meters: '500m' },
    { id: 3, name: 'Lunges', reps: '50' },
    { id: 4, name: 'Rowing', meters: '500m' },
    { id: 5, name: 'Wall Balls', reps: '50', kg: '6' },
  ] }] },
}

const db = await vi.hoisted(async () => {
  const stato = { handlers: {} }
  const catena = (tabella) => {
    const proxy = new Proxy({}, {
      get(_, prop) {
        if (prop === 'then') return (ok, ko) => Promise.resolve({ data: null, error: null }).then(ok, ko)
        if (prop === 'maybeSingle') return () => Promise.resolve({ data: tabella === 'workouts' ? stato.workout : null, error: null })
        return () => proxy
      },
    })
    return proxy
  }
  const canale = () => {
    const c = {
      on: (tipo, filtro, fn) => { stato.handlers[filtro.event === '*' ? 'db' : filtro.event] = fn; return c },
      subscribe: () => c,
    }
    return c
  }
  return { stato, catena, canale }
})

// La TV legge con `clientTV()` (senza la sessione del browser, 15/12/2026).
vi.mock('../../supabaseClient', () => ({
  clientTV: () => ({ from: (t) => db.catena(t), channel: () => db.canale(), removeChannel: () => {} }),
}))
vi.mock('qrcode', () => ({ default: { toDataURL: () => Promise.resolve('data:image/png;base64,xx') } }))

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  globalThis.Audio = class { constructor(src) { this.src = src } play() { suonati.push(this.src); return Promise.resolve() } pause() {} }
})
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

async function montaTV() {
  db.stato.workout = CHALLENGE
  db.stato.handlers = {}
  const TVDashboard = (await import('../TVDashboard')).default
  render(<TVDashboard />)
  await vi.waitFor(() => expect(db.stato.handlers.db).toBeTypeOf('function'))
  await act(async () => { await db.stato.handlers.db({ eventType: 'UPDATE', new: { workout_id: 'w1' } }) })
}

const suonati = []
const manda = (payload) => act(() => { db.stato.handlers.timer_state({ payload }) })

describe('la TV con un workout challenge', () => {
  it('mostra la locandina della challenge e poi il cronometro che arriva dal telefono', async () => {
    await montaTV()
    expect(await screen.findByText(/Avvia dal telefono/)).toBeInTheDocument()
    expect(screen.getByText('50 · 6 kg')).toBeInTheDocument()
    // Il codice della TV in alto: con più TV il telefono le elenca per codice (21/12/2026).
    expect(screen.getByText(/^TV \d{4}$/)).toBeInTheDocument()

    manda({ challenge: { fase: 'corsa', stazione: 2, trascorsoMs: 125_000, parziali: [60_000, 65_000], sesso: 'uomo' } })
    expect(screen.getByLabelText('Tempo')).toHaveTextContent(/^2:05/)
    expect(screen.getByRole('group', { name: 'Stazione in corso' })).toHaveTextContent('Rowing')
  })

  it('la classifica: titolo, nessun beep, e dopo 8 secondi la pagina 2', async () => {
    globalThis.URL.createObjectURL ??= () => ''
    const crea = vi.spyOn(globalThis.URL, 'createObjectURL').mockImplementation(() => 'blob:beep')
    await montaTV()
    expect(await screen.findByText(/Premi «OK» sul telecomando/)).toBeInTheDocument()
    await act(async () => { screen.getByText(/Avvia dal telefono/).click() })
    const righe = Array.from({ length: 12 }, (_, i) => ({ posizione: i + 1, chiave: `k${i + 1}`, nome: `Atleta ${i + 1}`, tempo_ms: 300_000 + i * 1000, ospite: false }))
    manda({ challenge: { fase: 'corsa', stazione: 3, trascorsoMs: 399_000, parziali: [], sesso: 'uomo' } })
    suonati.length = 0
    manda({ challenge: { fase: 'fine', stazione: 3, trascorsoMs: 400_000, tempoMs: 400_000, parziali: [], sesso: 'uomo', posizione: 2 } })
    expect(suonati).toEqual(['blob:beep'])  // il finale, una volta, passando dalla corsa alla fine
    suonati.length = 0
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    try {
      manda({ challenge: { fase: 'classifica', variante: 'globale', sesso: 'uomo', righe, evidenzia: 'k3' } })
      expect(screen.getByText('Classifica · Uomini')).toBeInTheDocument()
      expect(suonati).toEqual([])
      expect(screen.getByText('1 / 2')).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(8000) })
      expect(screen.getByText('2 / 2')).toBeInTheDocument()
      expect(screen.getByText('Atleta 11')).toBeInTheDocument()
    } finally { vi.useRealTimers(); crea.mockRestore() }
  })

  it('la classifica: un ridisegno della TV senza un payload nuovo non riavvia il giro delle pagine', async () => {
    const righe = Array.from({ length: 12 }, (_, i) => ({ posizione: i + 1, chiave: `k${i + 1}`, nome: `Atleta ${i + 1}`, tempo_ms: 300_000 + i * 1000, ospite: false }))
    await montaTV()
    expect(await screen.findByText(/Premi «OK» sul telecomando/)).toBeInTheDocument()
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    try {
      manda({ challenge: { fase: 'classifica', variante: 'globale', sesso: 'uomo', righe, evidenzia: 'k3' } })
      expect(screen.getByText('1 / 2')).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(2000) })
      // Lo sblocco dell'audio (il primo «OK») è l'unico stato di TVDashboard che
      // si può cambiare senza un payload: la TV si ridisegna e ClassificaTV
      // riceve un oggetto `stato` nuovo, con gli stessi dati.
      act(() => { window.dispatchEvent(new Event('click')) })
      expect(screen.queryByText(/Premi «OK» sul telecomando/)).not.toBeInTheDocument()
      expect(screen.getByText('1 / 2')).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(6000) })
      expect(screen.getByText('2 / 2')).toBeInTheDocument()
    } finally { vi.useRealTimers() }
  })

  it('sulla TV vecchia resta la locandina Hyrox di sempre', async () => {
    vi.stubEnv('VITE_TV_VECCHIA', '1')
    await montaTV()
    expect(await screen.findByText('Avvia il timer dal telefono per cominciare.')).toBeInTheDocument()
    expect(screen.getAllByText(/^TV \d{4}$/).length).toBeGreaterThan(0)
    manda({ challenge: { fase: 'corsa', stazione: 2, trascorsoMs: 125_000, parziali: [60_000, 65_000], sesso: 'uomo' } })
    expect(screen.getByText('Avvia il timer dal telefono per cominciare.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Tempo')).not.toBeInTheDocument()
  })

  it('suona come il telefono: ultimi tre secondi, via e fine; e dice di premere OK finché l\'audio è spento', async () => {
    globalThis.URL.createObjectURL ??= () => ''
    let n = 0
    const crea = vi.spyOn(globalThis.URL, 'createObjectURL').mockImplementation(() => `blob:beep-${++n}`)
    await montaTV()
    expect(await screen.findByText(/Premi «OK» sul telecomando/)).toBeInTheDocument()
    await act(async () => { screen.getByText(/Avvia dal telefono/).click() })
    expect(screen.queryByText(/Premi «OK» sul telecomando/)).not.toBeInTheDocument()
    suonati.length = 0
    const pronto = (preparazione) => ({ challenge: { fase: 'pronto', stazione: 0, trascorsoMs: 0, parziali: [], sesso: 'uomo', preparazione } })
    manda(pronto(5)); manda(pronto(4))
    expect(suonati).toEqual([])
    manda(pronto(3)); manda(pronto(2)); manda(pronto(1))
    manda({ challenge: { fase: 'corsa', stazione: 0, trascorsoMs: 0, parziali: [], sesso: 'uomo' } })
    manda({ challenge: { fase: 'corsa', stazione: 1, trascorsoMs: 60_000, parziali: [60_000], sesso: 'uomo' } })
    manda({ challenge: { fase: 'fine', stazione: 3, trascorsoMs: 300_000, tempoMs: 300_000, parziali: [1, 2, 3, 4], sesso: 'uomo' } })
    manda({ challenge: { fase: 'fine', stazione: 3, trascorsoMs: 300_000, tempoMs: 300_000, parziali: [1, 2, 3, 4], sesso: 'uomo', posizione: 2 } })
    // I tre beep sono tre file: corto (600 Hz), lungo, finale — nell'ordine in cui TVDashboard li crea.
    const [corto, lungo, finale] = ['blob:beep-1', 'blob:beep-2', 'blob:beep-3']
    expect(suonati).toEqual([corto, corto, corto, lungo, finale])
    crea.mockRestore()
  })
})
