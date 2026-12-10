import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Perché questi test esistono
// ────────────────────────────
// Segnalazione del 02/11/2026: confermato «Completiamo il profilo!» (la schermata
// unica di allora; dal 10/12/2026 è l'iscrizione guidata), l'app
// tornava indietro sulla stessa schermata. Era una gara: `updateUser` fa
// partire USER_UPDATED, e `ProtectedRoute` rileggeva la riga atleta PRIMA che
// l'upsert del profilo fosse arrivato — la trovava vuota e rimetteva
// l'onboarding, dopo che la conferma l'aveva già tolto. Qui il finto client si
// comporta come supabase-js: avvisa gli ascoltatori dentro `updateUser`.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  // La riga atleta esiste solo DOPO l'upsert del profilo, come nel database vero.
  const f = fintoSupabase(() => ({
    athletes: f.chiamateA('athletes', 'upsert').map((c) => c.args[0]).slice(-1),
    // Il riscatto del codice torna una riga: l'invito è valido.
    invitation_codes: [{ id: 'c1', code: 'ABCD1234' }],
    athlete_workouts: [],
    notifications: [],
  }))
  // Il riscatto del codice è lento come la rete vera (due giri in più della
  // conferma): senza, tutto risponde nello stesso istante e la gara non si vede.
  const lento = (catena) => new Proxy(catena, {
    get(t, prop) {
      if (prop === 'then') return (ok, ko) => new Promise((r) => setTimeout(r, 20)).then(() => t.then(ok, ko))
      return (...args) => lento(t[prop](...args))
    },
  })
  const fromVero = f.supabase.from
  f.supabase.from = (tabella) => tabella === 'invitation_codes' ? lento(fromVero(tabella)) : fromVero(tabella)
  const utente = {
    id: 'u9', email: 'nuovo@fleofit.it',
    user_metadata: { consenso: { versione: 1, il: '2026-11-02T10:00:00.000Z' } },
  }
  const ascoltatori = []
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: { user: utente } } }))
  f.supabase.auth.onAuthStateChange = v.fn((cb) => {
    ascoltatori.push(cb)
    return { data: { subscription: { unsubscribe: v.fn() } } }
  })
  f.supabase.auth.updateUser = v.fn(async ({ data }) => {
    utente.user_metadata = { ...utente.user_metadata, ...data }
    ascoltatori.forEach((cb) => cb('USER_UPDATED', { user: { ...utente } }))
    return { data: { user: { ...utente } }, error: null }
  })
  return f
})

vi.mock('../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))

const P = await import('../test/percorsoIscrizione')
const App = (await import('../App')).default

beforeEach(() => {
  window.history.pushState({}, '', '/')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  localStorage.setItem('pushfit_invite_code', 'ABCD1234')
})

describe("L'iscrizione dell'atleta nuovo (invitato da un coach)", () => {
  it('chiede nome, cognome e data di nascita prima di salvare', async () => {
    const utente = userEvent.setup()
    render(<App />)
    // Col codice di un coach il ruolo non si chiede: si parte dal nome.
    await P.titolo('Come ti chiami?')

    await utente.click(P.continua())
    expect(await screen.findByRole('alert')).toHaveTextContent(/nome/i)

    await utente.type(screen.getByLabelText('Nome'), '   ')
    await utente.type(screen.getByLabelText('Cognome'), 'Bianchi')
    await utente.click(P.continua())
    expect(screen.getByRole('alert')).toHaveTextContent(/nome/i)

    await utente.clear(screen.getByLabelText('Nome'))
    await utente.type(screen.getByLabelText('Nome'), 'Luca')
    await utente.click(P.continua())
    await P.titolo('La tua data di nascita')
    await utente.click(P.continua())
    expect(screen.getByRole('alert')).toHaveTextContent(/data di nascita/i)
    expect(finto.chiamateA('athletes', 'upsert')).toHaveLength(0)
  })

  it('🔴 dopo la conferma entra nell\'app e NON torna al profilo', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await P.compilaFinoAlRiepilogo(utente)
    await P.entraDalRiepilogo(utente)

    await waitFor(() => expect(document.querySelector('nav')).toBeInTheDocument())
    // Si lascia finire ogni lettura in volo: se una rimette l'iscrizione, si vede qui.
    await new Promise((r) => setTimeout(r, 150))
    expect(screen.queryByRole('progressbar', { name: /quanto manca/i })).not.toBeInTheDocument()
    expect(document.querySelector('nav')).toBeInTheDocument()
  })
})
