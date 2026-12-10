import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

// Il cancello dell'app e il link del centro (piano 4, Task 3). Il codice del
// centro viaggia in `pushfit_invite_code` come quello dei coach: senza riga
// `athletes` lascia entrare se il centro lo accoglie; con la riga, chi ha
// detto sì dalla card del login entra nel centro prima che il codice si butti.

const ctrl = await vi.hoisted(async () => ({ atleta: [], membri: [], riscatto: null }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({
    athletes: ctrl.atleta,
    invitation_codes: [],
    centro_membri: ctrl.membri,
    'rpc:riscatta_codice_invito': false,
    'rpc:riscatta_invito_centro': ctrl.riscatto,
    athlete_workouts: [],
    notifications: [],
  }))
  const utente = { id: 'u9', email: 'nuovo@fleofit.it', user_metadata: { consenso: { versione: 1, il: '2026-11-02T10:00:00.000Z' } } }
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: { user: utente } } }))
  f.supabase.auth.onAuthStateChange = v.fn(() => ({ data: { subscription: { unsubscribe: v.fn() } } }))
  return f
})

vi.mock('../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))

const App = (await import('../App')).default
const rpcChiamate = (nome) => finto.supabase.rpc.mock.calls.filter(c => c[0] === nome)

beforeEach(() => {
  window.history.pushState({}, '', '/')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  localStorage.clear()
  ctrl.atleta = []
  ctrl.membri = []
  ctrl.riscatto = null
  finto.chiamate.length = 0
  finto.supabase.rpc.mockClear()
  finto.supabase.auth.signOut.mockClear()
})

describe('Il cancello e il link del centro', () => {
  it('account nuovo col codice del centro: entra (profilo da completare), senza coach personal', async () => {
    localStorage.setItem('pushfit_invite_code', 'ABCD2345')
    ctrl.riscatto = 'c1'
    render(<App />)
    expect(await screen.findByRole('progressbar', { name: /quanto manca/i })).toBeInTheDocument()
    expect(rpcChiamate('riscatta_invito_centro')[0][1]).toEqual({ p_codice: 'ABCD2345' })
    expect(finto.chiamateA('coach_atleti')).toEqual([])
    expect(finto.supabase.auth.signOut).not.toHaveBeenCalled()
  })

  it('ha chiuso l\'app prima del profilo: già atleta del centro, entra anche senza codice', async () => {
    ctrl.membri = [{ centro_id: 'c1' }]
    render(<App />)
    expect(await screen.findByRole('progressbar', { name: /quanto manca/i })).toBeInTheDocument()
  })

  it('senza codice e senza centro: fuori come oggi (registrazione chiusa)', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    render(<App />)
    await waitFor(() => expect(finto.supabase.auth.signOut).toHaveBeenCalled())
  })

  it('con il profilo e un codice in attesa: entra nel centro, poi il codice si butta', async () => {
    ctrl.atleta = [{ id: 'u9', name: 'Ugo', surname: 'Neri' }]
    localStorage.setItem('pushfit_invite_code', 'ABCD2345')
    ctrl.riscatto = 'c1'
    render(<App />)
    await waitFor(() => expect(localStorage.getItem('pushfit_invite_code')).toBeNull())
    expect(rpcChiamate('riscatta_invito_centro')).toHaveLength(1)
  })

  it('con il profilo e nessun codice: nessuna chiamata in più', async () => {
    ctrl.atleta = [{ id: 'u9', name: 'Ugo', surname: 'Neri' }]
    // Interruttore spento: qui il profilo non ha un ruolo, e con la registrazione
    // aperta il cancello chiede apposta se è atleta di un centro prima di offrire
    // le tre scelte (M6, provato in OnboardingScelta.test.jsx).
    globalThis.funzioniSpente = ['registrazione_aperta']
    render(<App />)
    await waitFor(() => expect(finto.chiamateA('athletes', 'select').length).toBeGreaterThan(0))
    await new Promise(r => setTimeout(r, 50))
    expect(rpcChiamate('riscatta_invito_centro')).toHaveLength(0)
    expect(finto.chiamateA('centro_membri').filter(c => c.metodo === 'eq' && c.args[0] === 'ruolo' && c.args[1] === 'atleta' )).toHaveLength(0)
  })
})
