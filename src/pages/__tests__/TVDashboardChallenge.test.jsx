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
    { id: 3, name: 'Sandbag Lunges', reps: '50', kg: '20' },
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

vi.mock('../../supabaseClient', () => ({
  supabase: { from: (t) => db.catena(t), channel: () => db.canale(), removeChannel: () => {} },
}))
vi.mock('qrcode', () => ({ default: { toDataURL: () => Promise.resolve('data:image/png;base64,xx') } }))

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  globalThis.Audio = class { play() { return Promise.resolve() } pause() {} }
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

const manda = (payload) => act(() => { db.stato.handlers.timer_state({ payload }) })

describe('la TV con un workout challenge', () => {
  it('mostra la locandina della challenge e poi il cronometro che arriva dal telefono', async () => {
    await montaTV()
    expect(await screen.findByText(/Avvia dal telefono/)).toBeInTheDocument()
    expect(screen.getByText('50 · 20 kg')).toBeInTheDocument()

    manda({ challenge: { fase: 'corsa', stazione: 2, trascorsoMs: 125_000, parziali: [60_000, 65_000], sesso: 'uomo' } })
    expect(screen.getByLabelText('Tempo')).toHaveTextContent(/^2:05/)
    expect(screen.getByRole('group', { name: 'Stazione in corso' })).toHaveTextContent('Rowing')
  })

  it('sulla TV vecchia resta la locandina Hyrox di sempre', async () => {
    vi.stubEnv('VITE_TV_VECCHIA', '1')
    await montaTV()
    expect(await screen.findByText('Avvia il timer dal telefono per cominciare.')).toBeInTheDocument()
    manda({ challenge: { fase: 'corsa', stazione: 2, trascorsoMs: 125_000, parziali: [60_000, 65_000], sesso: 'uomo' } })
    expect(screen.getByText('Avvia il timer dal telefono per cominciare.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Tempo')).not.toBeInTheDocument()
  })
})
