import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

// Perché questo test esiste
// ────────────────────────────
// Due difetti della PUSHFIT CHALLENGE che si vedono solo montando App.jsx
// intera (i test delle pagine le montano da sole, con un AuthContext loro):
//   · /challenge/staff stava DOPO `<Route path="*">` e fuori dal gruppo di
//     <ProtectedRoute>: `useAuth()` tornava null e la pagina rimandava sempre
//     altrove. È la rotta della notifica «Tempo da controllare».
//   · la coda dei tempi salvati senza rete (`pushfit_challenge_attesa`) non la
//     rimandava nessuno: «lo mandiamo appena c'è rete» era una promessa vuota.
//     Si rimanda all'avvio dell'app e quando la rete torna.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase({
    athletes: [{ id: 'u1', name: 'Ada', surname: 'Neri' }],
    staff: [{ email: 'admin@pushfit.it', ruolo: 'admin' }],
    athlete_workouts: [],
    notifications: [],
    challenge_risultati: [],
    challenge_persone: [],
    'rpc:challenge_salva': [{ risultato_id: 'r1', sospetto: false, nuovo: true }],
  })
  const { datiConsenso } = await import('../lib/consenso')
  const sessione = {
    user: { id: 'u1', email: 'admin@pushfit.it', user_metadata: { first_name: 'Ada', consenso: datiConsenso() } },
  }
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: sessione } }))
  f.supabase.auth.onAuthStateChange = v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } }))
  return f
})

// Il listener della rete: il test lo chiama a mano per dire «la rete è tornata».
const rete = vi.hoisted(() => ({ ascoltatori: [] }))
vi.mock('../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn((evento, fn) => {
      if (evento === 'networkStatusChange') rete.ascoltatori.push(fn)
      return Promise.resolve({ remove: vi.fn() })
    }),
  },
}))

const App = (await import('../App')).default
const CODA = 'pushfit_challenge_attesa'
const salvataggi = () => finto.supabase.rpc.mock.calls.filter(c => c[0] === 'challenge_salva')

beforeEach(() => {
  localStorage.clear()
  rete.ascoltatori.length = 0
  finto.supabase.rpc.mockClear()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

describe('PUSHFIT CHALLENGE dentro App', () => {
  it('/challenge/staff si apre per un admin (la rotta della notifica)', async () => {
    window.history.pushState({}, '', '/challenge/staff')
    render(<App />)
    expect(await screen.findByRole('region', { name: 'Da controllare' }, { timeout: 4000 })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/challenge/staff')
  })

  it('all\'avvio rimanda i tempi in coda di chi è entrato, e solo i suoi', async () => {
    localStorage.setItem(CODA, JSON.stringify([
      { uid: 'u1', athleteWorkoutId: 'aw-mio', tempoMs: 400000, parziali: [] },
      { uid: 'altro', athleteWorkoutId: 'aw-altro', tempoMs: 410000, parziali: [] },
    ]))
    window.history.pushState({}, '', '/')
    render(<App />)
    await waitFor(() => expect(salvataggi()).toHaveLength(1), { timeout: 4000 })
    expect(salvataggi()[0][1]).toMatchObject({ p_athlete_workout: 'aw-mio', p_tempo_ms: 400000 })
    await waitFor(() => expect(JSON.parse(localStorage.getItem(CODA))).toEqual([
      { uid: 'altro', athleteWorkoutId: 'aw-altro', tempoMs: 410000, parziali: [] },
    ]))
  })

  it('quando la rete torna rimanda la coda', async () => {
    window.history.pushState({}, '', '/')
    render(<App />)
    await waitFor(() => expect(rete.ascoltatori.length).toBeGreaterThan(0), { timeout: 4000 })
    // A sessione aperta, uno STOP senza rete mette un tempo in coda...
    localStorage.setItem(CODA, JSON.stringify([{ uid: 'u1', athleteWorkoutId: 'aw-2', tempoMs: 390000, parziali: [] }]))
    expect(salvataggi()).toHaveLength(0)
    // ...e la rete torna.
    rete.ascoltatori.forEach(fn => fn({ connected: true }))
    await waitFor(() => expect(salvataggi()).toHaveLength(1))
    expect(salvataggi()[0][1]).toMatchObject({ p_athlete_workout: 'aw-2' })
  })
})
