import { describe, it, expect, vi, beforeEach } from 'vitest'
import { waitFor } from '@testing-library/react'
import { montaPagina } from '../test/montaPagina'

// Le lezioni del centro NON entrano nelle schermate personal dell'atleta
// (piano 3, Task 5; spec §9 e anti-obiettivo «sezioni pensate per il
// personal»): Home, Calendario e calendario del telefono leggono le sue righe
// con `lezione_id is null`. Le letture del coach sui suoi atleti NO: il coach
// personal deve vedere «Allenamento al CrossFit X», fatto e RPE.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  return fintoSupabase(() => ({ athlete_workouts: [], notifications: [], workouts: [] }))
})
vi.mock('../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))
vi.mock('../lib/calendarioNativo', () => ({
  statoPermesso: async () => 'granted',
  assicuraCalendario: async () => 'cal1',
  applicaDiff: async () => ({}),
  cancellaCalendario: async () => {},
}))
vi.mock('../lib/calendarioStato', () => ({
  leggiStato: () => ({ acceso: true, calendarioId: 'cal1', eventi: {} }),
  scriviStato: () => {},
  STATO_SPENTO: { acceso: false, calendarioId: null, eventi: {} },
}))

const Home = (await import('../pages/Home')).default
const Calendar = (await import('../pages/Calendar')).default
const { sincronizzaCalendario } = await import('../lib/sincronizzaCalendario')

/** Ogni lettura di athlete_workouts filtrata sull'atleta ha anche `is('lezione_id', null)`. */
function lettureSuSe(uid) {
  // Le chiamate sono in fila: una catena comincia con `select` e finisce alla
  // successiva `select` della stessa tabella.
  const catene = []
  for (const c of finto.chiamateA('athlete_workouts')) {
    if (c.metodo === 'select') catene.push([])
    catene[catene.length - 1]?.push(c)
  }
  return catene.filter(k => k.some(c => c.metodo === 'eq' && c.args[0] === 'athlete_id' && c.args[1] === uid))
}
const senzaLezioni = (catena) => catena.some(c => c.metodo === 'is' && c.args[0] === 'lezione_id' && c.args[1] === null)

beforeEach(() => { finto.chiamate.length = 0; localStorage.clear() })

describe('le lezioni fuori dalle schermate personal', () => {
  it('Home dell\'atleta', async () => {
    montaPagina(<Home />, { role: 'athlete' })
    await waitFor(() => expect(lettureSuSe('u1').length).toBeGreaterThan(1))
    expect(lettureSuSe('u1').every(senzaLezioni)).toBe(true)
  })
  it('Calendario dell\'atleta', async () => {
    montaPagina(<Calendar />, { role: 'athlete' })
    await waitFor(() => expect(lettureSuSe('u1').length).toBeGreaterThan(0))
    expect(lettureSuSe('u1').every(senzaLezioni)).toBe(true)
  })
  it('calendario del telefono', async () => {
    await sincronizzaCalendario('a1')
    expect(lettureSuSe('a1')).toHaveLength(1)
    expect(senzaLezioni(lettureSuSe('a1')[0])).toBe(true)
  })
})
