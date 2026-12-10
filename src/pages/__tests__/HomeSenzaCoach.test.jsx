import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor, fireEvent } from '@testing-library/react'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// Home dell'atleta senza coach (spec registrazione aperta, §7): niente promesse
// false, l'allenamento libero come azione principale, la card «Hai un coach?».

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athlete_workouts: [], notifications: [], messaggi_coach: [
    { id: 'm1', testo: 'Ottimo lavoro a tutti oggi', fissato: false, autore: 'x', creato_at: new Date().toISOString(), modificato_at: null },
  ] }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))
vi.mock('../../lib/iscrizione', async (orig) => ({
  ...(await orig()),
  leggiCodiceCoach: vi.fn(async () => ({ stato: 'non_valido' })),
}))

const Home = (await import('../Home')).default

const libero = { ...UTENTE, user_metadata: { first_name: 'Marco', iscrizione: 'libera' } }
const risposta = (r) => finto.supabase.functions.invoke.mockImplementation((nome) =>
  Promise.resolve(nome === 'mio-coach' ? { data: r, error: null } : { data: null, error: null }))
const monta = (user = libero) => montaPagina(<Home />, { role: 'athlete', user })

beforeEach(() => {
  window.localStorage.clear()
  globalThis.funzioniSpente = undefined
})
afterEach(() => { finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: null })) })

describe('Home senza coach', () => {
  it('iscritto libero senza coach: niente promesse false, card «Hai un coach?» e allenamento libero', async () => {
    risposta({ haCoach: false, nome: null })
    monta()
    expect(await screen.findByText('Hai un coach?')).toBeInTheDocument()
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Il coach ti assegna gli allenamenti sul calendario.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Registra il primo allenamento')).toBeInTheDocument()
    // La card della gara non nomina un coach che non c'è (M3).
    expect(screen.queryByText(/La data serve al coach/)).not.toBeInTheDocument()
    expect(screen.getByText(/Con la data in calendario/)).toBeInTheDocument()
  })

  it('la card apre il foglio con le caselle del codice', async () => {
    risposta({ haCoach: false, nome: null })
    monta()
    fireEvent.click(await screen.findByLabelText('Hai un coach?'))
    expect(await screen.findByLabelText(/codice/i, { exact: false })).toBeTruthy()
  })

  it('collegato adesso (evento): la card sparisce', async () => {
    risposta({ haCoach: false, nome: null })
    monta()
    await screen.findByText('Hai un coach?')
    risposta({ haCoach: true, nome: 'Giulia Bianchi' })
    window.dispatchEvent(new Event('pushfit:coach-collegato'))
    await waitFor(() => expect(screen.queryByText('Hai un coach?')).not.toBeInTheDocument())
    expect(await screen.findByText(/ti segue da oggi/i)).toBeInTheDocument()
  })

  it('risposta incerta (rete giù): resta la Home di oggi', async () => {
    finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: { message: 'x' } }))
    monta()
    expect(await screen.findByText(/ti segue da oggi/i)).toBeInTheDocument()
    expect(screen.queryByText('Hai un coach?')).not.toBeInTheDocument()
  })

  it('atleta di oggi (senza iscrizione libera): Home invariata', async () => {
    risposta({ haCoach: false, nome: null })
    monta(UTENTE)
    expect(await screen.findByText(/ti segue da oggi/i)).toBeInTheDocument()
    expect(screen.getByText(/La data serve al coach/)).toBeInTheDocument()
    expect(screen.queryByText('Hai un coach?')).not.toBeInTheDocument()
  })

  it('interruttore spento: Home di oggi', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    risposta({ haCoach: false, nome: null })
    monta()
    expect(await screen.findByText(/ti segue da oggi/i)).toBeInTheDocument()
    expect(screen.queryByText('Hai un coach?')).not.toBeInTheDocument()
  })
})

describe('Home senza coach · prima risposta', () => {
  it('finché le letture sono in corso, «ti segue da oggi» NON compare per chi è iscritto libero', async () => {
    let rispondi
    finto.supabase.functions.invoke.mockImplementation((nome) => nome === 'mio-coach'
      ? new Promise(r => { rispondi = () => r({ data: { haCoach: false, nome: null }, error: null }) })
      : Promise.resolve({ data: null, error: null }))
    monta()
    await new Promise(r => setTimeout(r, 300))
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Come funziona')).not.toBeInTheDocument()
    rispondi()
    expect(await screen.findByText('Hai un coach?')).toBeInTheDocument()
  })

  it('mio-coach risponde «non so» (haCoach null): la Home di oggi, niente scheletro infinito', async () => {
    risposta({ haCoach: null, nome: null })
    monta()
    expect(await screen.findByText(/ti segue da oggi/i)).toBeInTheDocument()
  })

  it('atleta non libero: nessuna attesa in più, «ti segue da oggi» subito', async () => {
    finto.supabase.functions.invoke.mockImplementation(() => new Promise(() => {}))
    monta(UTENTE)
    expect(await screen.findByText(/ti segue da oggi/i)).toBeInTheDocument()
  })
})

// 10/12/2026: lo staff in «Anteprima come atleta» non è seguito da nessuno.
// Vedeva «Il tuo coach ti segue da oggi»: ora vede la Home senza coach.
describe('Home senza coach · anteprima come atleta', () => {
  beforeEach(() => window.localStorage.setItem('adminRoleOverride', 'athlete'))

  it('niente «ti segue da oggi», card «Hai un coach?» e allenamento libero', async () => {
    monta(UTENTE)
    expect(await screen.findByText('Hai un coach?')).toBeInTheDocument()
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Il coach ti assegna gli allenamenti sul calendario.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Registra il primo allenamento')).toBeInTheDocument()
  })

  it('senza aspettare mio-coach (non viene nemmeno chiesto)', async () => {
    finto.supabase.functions.invoke.mockImplementation(() => new Promise(() => {}))
    monta(UTENTE)
    expect(await screen.findByText('Hai un coach?')).toBeInTheDocument()
    expect(finto.supabase.functions.invoke).not.toHaveBeenCalledWith('mio-coach', expect.anything())
  })

  it('la card non apre le caselle del codice: spiega che è un\'anteprima', async () => {
    monta(UTENTE)
    fireEvent.click(await screen.findByLabelText('Hai un coach?'))
    expect(await screen.findByText(/Sei in anteprima/)).toBeInTheDocument()
  })

  it('interruttore della registrazione spento: niente card, ma nemmeno «ti segue da oggi»', async () => {
    globalThis.funzioniSpente = ['registrazione_aperta']
    monta(UTENTE)
    expect(await screen.findByLabelText('Registra il primo allenamento')).toBeInTheDocument()
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Hai un coach?')).not.toBeInTheDocument()
  })
})

// 10/12/2026: chi non ha un coach (anteprima o iscritto libero) non vede la card
// «Dal coach» in Home: nessuno lo segue, e il messaggio non è per lui.
describe('Home senza coach · niente «Dal coach»', () => {
  it('anteprima come atleta: la card «Dal coach» non c\'è', async () => {
    window.localStorage.setItem('adminRoleOverride', 'athlete')
    monta(UTENTE)
    await screen.findByText('Hai un coach?')
    await new Promise(r => setTimeout(r, 200))
    expect(screen.queryByText('Ottimo lavoro a tutti oggi')).not.toBeInTheDocument()
  })

  it('iscritto libero senza coach: la card «Dal coach» non c\'è', async () => {
    risposta({ haCoach: false, nome: null })
    monta()
    await screen.findByText('Hai un coach?')
    await new Promise(r => setTimeout(r, 200))
    expect(screen.queryByText('Ottimo lavoro a tutti oggi')).not.toBeInTheDocument()
  })

  it('atleta con coach: la card «Dal coach» resta', async () => {
    risposta({ haCoach: true, nome: 'Giulia Bianchi' })
    monta(UTENTE)
    expect(await screen.findByText('Ottimo lavoro a tutti oggi')).toBeInTheDocument()
  })
})
