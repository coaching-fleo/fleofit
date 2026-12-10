import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor, fireEvent } from '@testing-library/react'
import { montaPagina, UTENTE } from '../../test/montaPagina'

// Home dell'atleta senza coach (spec registrazione aperta, §7): niente promesse
// false, l'allenamento libero come azione principale, la card «Hai un coach?».
// Dal 10/12/2026 il giorno 1 è la proposta «D» (scelta dal committente): la
// settimana, «Cosa fai oggi?» con quattro tessere, «Si comincia da qui».

const ctrl = vi.hoisted(() => ({ righe: [], workouts: [], garmin: undefined }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athlete_workouts: ctrl.righe, workouts: ctrl.workouts, notifications: [], messaggi_coach: [
    { id: 'm1', testo: 'Ottimo lavoro a tutti oggi', fissato: false, autore: 'x', creato_at: new Date().toISOString(), modificato_at: null },
  ], ...(ctrl.garmin ? { 'rpc:stato_garmin': ctrl.garmin } : {}) }))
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
/** La riga di un passo di «Si comincia da qui» (`data-passo`, `data-fatto`). */
const passo = (id) => document.querySelector(`[data-passo="${id}"]`)
const oggiStr = () => new Date().toISOString().split('T')[0]
const fraGiorni = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().split('T')[0] }

beforeEach(() => {
  window.localStorage.clear()
  globalThis.funzioniSpente = undefined
  ctrl.righe = []; ctrl.workouts = []; ctrl.garmin = undefined
})
afterEach(() => { finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: null })) })

describe('Home senza coach', () => {
  it('iscritto libero senza coach: niente promesse false, «Cosa fai oggi?», i passi, «Hai un coach?»', async () => {
    risposta({ haCoach: false, nome: null })
    monta()
    expect(await screen.findByText('Hai un coach?')).toBeInTheDocument()
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Il coach ti assegna gli allenamenti sul calendario.')).not.toBeInTheDocument()
    expect(screen.getByText('Cosa fai oggi?')).toBeInTheDocument()
    for (const t of ['Hyrox', 'Corsa', 'Palestra', 'Altro allenamento']) expect(screen.getByLabelText(`Registra: ${t}`)).toBeInTheDocument()
    expect(screen.getByText('Si comincia da qui')).toBeInTheDocument()
    // La prima medaglia «Allenamenti» è a 10 (medaglie.js), non al primo.
    expect(screen.getByText(/A 10 allenamenti arriva la tua/)).toBeInTheDocument()
    // La card della gara del coach non c'è: la domanda è il secondo passo.
    expect(screen.queryByText(/La data serve al coach/)).not.toBeInTheDocument()
    expect(screen.queryByText('Come funziona')).not.toBeInTheDocument()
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

  it('niente «ti segue da oggi»: la Home D, con «Hai un coach?»', async () => {
    monta(UTENTE)
    expect(await screen.findByText('Hai un coach?')).toBeInTheDocument()
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Il coach ti assegna gli allenamenti sul calendario.')).not.toBeInTheDocument()
    expect(screen.getByText('Cosa fai oggi?')).toBeInTheDocument()
    expect(screen.getByText('Si comincia da qui')).toBeInTheDocument()
  })

  it('in anteprima Garmin non si legge (lo staff non lo collega)', async () => {
    ctrl.garmin = [{ stato: 'attivo', collegato_at: '2026-12-01T10:00:00Z', permessi: [] }]
    monta(UTENTE)
    await screen.findByText('Si comincia da qui')
    expect(finto.supabase.rpc).not.toHaveBeenCalledWith('stato_garmin', expect.anything())
    expect(passo('orologio').dataset.fatto).toBe('no')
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
    expect(await screen.findByText('Cosa fai oggi?')).toBeInTheDocument()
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

// 10/12/2026, proposta D: le tessere portano la disciplina nel foglio del libero.
describe('Home senza coach · le tessere', () => {
  it('«Corsa» apre il libero con la pillola Corsa e il titolo «Corsa · …»', async () => {
    risposta({ haCoach: false, nome: null })
    ctrl.workouts = [{ id: 'w-nuovo' }]
    monta()
    fireEvent.click(await screen.findByLabelText('Registra: Corsa'))
    const titolo = await screen.findByPlaceholderText(/^Corsa · /)
    expect(screen.getByText('Allenamento Libero')).toBeInTheDocument()
    expect(titolo).toBeInTheDocument()
    // La pillola del foglio, oltre alla tessera.
    expect(screen.getAllByText('Corsa')).toHaveLength(2)
    fireEvent.click(screen.getByText('Conferma'))
    await waitFor(() => expect(finto.chiamateA('workouts', 'insert').length).toBe(1))
    const [riga] = finto.chiamateA('workouts', 'insert').at(-1).args
    expect(riga.title).toMatch(/^Corsa · /)
    // Il libero resta Custom: tutta l'app lo legge così (primiPassi.js).
    expect(riga.sections).toEqual({ category: 'Custom', isAutonomous: true })
  })

  it('«Altro allenamento» è il libero di sempre', async () => {
    risposta({ haCoach: false, nome: null })
    monta()
    fireEvent.click(await screen.findByLabelText('Registra: Altro allenamento'))
    expect(await screen.findByPlaceholderText(/^Allenamento libero · /)).toBeInTheDocument()
  })
})

// 10/12/2026: i passi di «Si comincia da qui» si leggono dai dati, mai fissi.
describe('Home senza coach · i passi veri', () => {
  it('giorno 1 senza niente: «3 passi», mai «0 di 3»; il primo è il prossimo', async () => {
    risposta({ haCoach: false, nome: null })
    monta()
    await screen.findByText('Si comincia da qui')
    expect(screen.getByText('3 passi')).toBeInTheDocument()
    expect(screen.queryByText(/0 di 3/)).not.toBeInTheDocument()
    for (const id of ['primo', 'obiettivo', 'orologio']) expect(passo(id).dataset.fatto).toBe('no')
  })

  it('Garmin collegato: il passo dell\'orologio è spuntato, «1 di 3»', async () => {
    risposta({ haCoach: false, nome: null })
    ctrl.garmin = [{ stato: 'attivo', collegato_at: '2026-12-01T10:00:00Z', permessi: [] }]
    monta()
    expect(await screen.findByText('1 di 3')).toBeInTheDocument()
    expect(passo('orologio').dataset.fatto).toBe('si')
    expect(passo('primo').dataset.fatto).toBe('no')
  })

  it('prima settimana: un libero fatto e una gara in calendario, «2 di 3»', async () => {
    risposta({ haCoach: false, nome: null })
    ctrl.righe = [
      { id: 'aw-1', completed_date: oggiStr(), status: 'completed', notes: '',
        workouts: { id: 'w-1', title: 'Corsa · oggi', sections: { category: 'Custom', isAutonomous: true } } },
      { id: 'aw-2', completed_date: fraGiorni(20), status: 'pending', notes: '',
        workouts: { id: 'w-2', title: 'Hyrox Milano', sections: { category: 'Event', isEvent: true, isAutonomous: true } } },
    ]
    monta()
    expect(await screen.findByText('2 di 3')).toBeInTheDocument()
    expect(passo('primo').dataset.fatto).toBe('si')
    expect(passo('obiettivo').dataset.fatto).toBe('si')
    expect(passo('orologio').dataset.fatto).toBe('no')
    // Non è più il giorno 1: niente tessere.
    expect(screen.queryByText('Cosa fai oggi?')).not.toBeInTheDocument()
  })

  it('prima settimana senza gara: i passi fanno la domanda, niente «Non l\'hai ancora fissato» doppio', async () => {
    risposta({ haCoach: false, nome: null })
    ctrl.righe = [
      { id: 'aw-1', completed_date: oggiStr(), status: 'completed', notes: '',
        workouts: { id: 'w-1', title: 'Libero', sections: { category: 'Custom', isAutonomous: true } } },
    ]
    monta()
    expect(await screen.findByText('1 di 3')).toBeInTheDocument()
    expect(screen.queryByText("Non l'hai ancora fissato")).not.toBeInTheDocument()
  })

  it('atleta con coach nella prima settimana: niente passi, resta «Non l\'hai ancora fissato»', async () => {
    risposta({ haCoach: true, nome: 'Giulia Bianchi' })
    ctrl.righe = [
      { id: 'aw-1', completed_date: oggiStr(), status: 'completed', notes: '',
        workouts: { id: 'w-1', title: 'Libero', sections: { category: 'Custom', isAutonomous: true } } },
    ]
    monta(UTENTE)
    expect(await screen.findByText("Non l'hai ancora fissato")).toBeInTheDocument()
    expect(screen.queryByText('Si comincia da qui')).not.toBeInTheDocument()
  })
})
