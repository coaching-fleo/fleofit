import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'
import { formatNotePausa } from '../../lib/pausa'

// Perché questi test esistono
// ────────────────────────────
// La logica dei numeri è coperta da src/lib/__tests__/statisticheCoach.test.js.
// Qui si verifica l'altra metà, quella che i test unitari non vedono: che
// Home.jsx passi al ramo coach i dati GIUSTI, e che le cose uscite dalla
// pagina il 27/08/2026 restino fuori.
//
// La rimozione è la parte fragile. «Calendario» e «Atleti» sono uscite dalla
// Home coach perché sono già due voci della navbar (corollario della Regola
// dell'Eroe Unico): senza un test, la prima persona che vuole "rendere più
// comodo" raggiungere gli atleti le rimette, e nessuno se ne accorge.
//
// ⚠️ Dal 14/10/2026 la Home coach è un cruscotto (src/lib/cruscottoCoach.js):
// polso del team, oggi, da rivedere, da smaltire, prossimi giorni, gare.
// Feedback, fermi e scaduti stanno tutti in «Da smaltire»: i test su di loro
// restano — è il dato, non la posizione, a dover sopravvivere.

const OGGI = new Date()
const giorno = (scarto) => new Date(OGGI.getTime() + scarto * 86400000).toISOString().split('T')[0]

const ctrl = await vi.hoisted(async () => ({ atleti: { valore: [] }, assegnazioni: { valore: [] }, comeStai: { valore: [] } }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: ctrl.atleti.valore,
    athlete_workouts: ctrl.assegnazioni.valore,
    workouts: [{ id: 'w1' }, { id: 'w2' }],
    notifications: [],
    come_stai: ctrl.comeStai.valore,
    note_estratte: [],
  }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))

const Home = (await import('../Home')).default

const atleta = (id, name) => ({ id, name, surname: 'Rossi', photo_url: null })
const riga = (id, athlete_id, scarto, extra = {}) => ({
  id, athlete_id, completed_date: giorno(scarto), status: 'pending',
  notes: null, voice_note_url: null,
  athletes: { id: athlete_id, name: nomeDi(athlete_id), surname: 'Rossi', photo_url: null },
  workouts: { id: `w-${id}`, title: `Scheda ${id}`, sections: { category: 'Hyrox' } },
  ...extra,
})
const fatta = (id, athlete_id, scarto, extra = {}) => riga(id, athlete_id, scarto, { status: 'completed', ...extra })
/** Il nome dell'atleta nella rubrica corrente, così il join non contraddice la lista. */
const nomeDi = (id) => ctrl.atleti.valore.find(a => a.id === id)?.name || 'Nome'

const montaCoach = () => montaPagina(<Home />, { role: 'coach' })
const attendi = (testo) => waitFor(() => expect(screen.getByText(testo)).toBeInTheDocument())

beforeEach(() => {
  window.localStorage.clear()
  // Dal 05/12/2026 la Home coach è solo la «Riepilogo»: i test del cruscotto di
  // prima («Home classica») sono stati tolti con lui. I numeri e le liste della
  // Riepilogo stanno in HomeRiepilogo.test.jsx.
  ctrl.atleti.valore = [atleta('a1', 'Luca'), atleta('a2', 'Giulia'), atleta('a3', 'Marco')]
  ctrl.assegnazioni.valore = []
  ctrl.comeStai.valore = []
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('Gli atleti in pausa', () => {
  // Restano nella rubrica ma escono dalla Home: è la richiesta del committente
  // («mi hanno detto che vogliono essere messi in pausa, ma voglio continuare a
  // tenerli nella lista atleti»). Vedi docs/memoria/home-coach.md.
  const conPausa = (a) => ({ ...a, notes: formatNotePausa('2026-08-20', 'Ha chiesto una sosta') })

  beforeEach(() => {
    ctrl.atleti.valore = [conPausa(atleta('a1', 'Luca')), atleta('a2', 'Giulia'), atleta('a3', 'Marco')]
  })


  it('dal 02/12/2026 la testata non conta più atleti e pause: solo logo e «Coach»', async () => {
    montaCoach()
    await attendi('In allenamento oggi')
    expect(screen.queryByText(/1 in pausa/)).not.toBeInTheDocument()
    expect(screen.queryByText(/3 atleti/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Coach')
  })

  it('la query degli atleti si porta `notes`, dove vive la pausa', async () => {
    // ⚠️ Test sulla FORMA della query: `fintoSupabase` restituisce le righe
    // qualunque `select` riceva, quindi togliere `notes` non farebbe fallire
    // nessun altro test — e in produzione spegnerebbe tutte le pause.
    montaCoach()
    await attendi('In allenamento oggi')
    const select = finto.chiamateA('athletes', 'select').map(c => String(c.args[0]))
    expect(select.some(s => s.includes('notes'))).toBe(true)
  })

})

describe('Cosa è uscito dalla Home coach', () => {
  it('l\'archivio non è più una riga in Home: ha la sua voce nella tab bar', async () => {
    montaCoach()
    expect(screen.queryByLabelText("Apri l'archivio dei workout")).not.toBeInTheDocument()
    expect(screen.queryByText(/riusa e duplica/)).not.toBeInTheDocument()
  })
})

// ⚠️ Questi montano con role 'admin', non 'coach': il ruolo che esiste davvero
// nell'app è `admin`, e fino al 28/08/2026 era l'unico che vedeva in fondo alla
// Home coach anche il proprio ramo atleta.
describe('La Home dell\'admin non è anche la Home di un atleta', () => {
  const montaAdmin = () => montaPagina(<Home />, { role: 'admin' })

  it('non mostra il proprio allenamento di oggi né lo stato «senza storico»', async () => {
    montaAdmin()
    await attendi('In allenamento oggi')
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Oggi non ti alleni/i)).not.toBeInTheDocument()
  })

  it('non mostra le celle settimana, serie e volume/RPE', async () => {
    montaAdmin()
    await attendi('In allenamento oggi')
    expect(screen.queryByLabelText(/allenamenti completati su/)).not.toBeInTheDocument()
    expect(screen.queryByText('Serie')).not.toBeInTheDocument()
    expect(screen.queryByText('Volume · RPE')).not.toBeInTheDocument()
  })

  it('non ha più la riga «Profilo»', async () => {
    montaAdmin()
    await attendi('In allenamento oggi')
    expect(screen.queryByText('Profilo')).not.toBeInTheDocument()
  })


  it('la testata è quella del coach, non il saluto dell\'atleta', async () => {
    montaAdmin()
    await attendi('In allenamento oggi')
    const testata = screen.getByRole('heading', { level: 1 })
    expect(testata).toHaveTextContent('Coach')
    expect(within(testata).getByAltText('PUSHFIT')).toBeInTheDocument()
  })

  it('la testata non ha data né numero di atleti, e la settimana ISO non c\'è più', async () => {
    montaAdmin()
    await attendi('In allenamento oggi')
    expect(screen.queryByText(/· 3 atleti/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Settimana \d+/)).not.toBeInTheDocument()
  })
})

describe('«Cerca con l\'IA» (09/10/2026)', () => {
  // Il bottone è solo del coach: la ricerca scorre TUTTI gli atleti, e lato
  // atleta per decisione del committente non c'è ancora niente.
  it('il coach ha il bottone, e apre il foglio', async () => {
    const utente = userEvent.setup()
    montaPagina(<Home />, { role: 'admin' })
    await utente.click(await screen.findByRole('button', { name: "Cerca con l'IA" }))
    expect(await screen.findByRole('dialog', { name: "Cerca con l'IA" })).toBeInTheDocument()
  })

  it('l\'atleta non ce l\'ha', async () => {
    montaPagina(<Home />, { role: 'athlete' })
    await screen.findByRole('button', { name: /centro notifiche/i })
    expect(screen.queryByRole('button', { name: "Cerca con l'IA" })).not.toBeInTheDocument()
  })
})

describe('Desktop: il centro notifiche', () => {
  it('si apre come pannello a destra e si chiude con Esc', async () => {
    const prima = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    try {
      montaCoach()
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: /^Notifiche/ }))
      const pannello = await screen.findByRole('dialog', { name: 'Notifiche' })
      expect(pannello.dataset.pannello).toBe('destra')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notifiche' })).toBeNull())
    } finally {
      window.matchMedia = prima
    }
  })
})

describe('Live Coach Cam: solo gli atleti del coach', () => {
  // La presenza «global_live_workouts» è un canale UNICO per tutta l'app: ci
  // finiscono tutti gli atleti che si allenano, di qualunque coach. Senza un
  // filtro, un coach vedeva (e poteva guardare in diretta) gli atleti di un altro.
  const presenza = (stato) => {
    const canale = finto.supabase.channel()
    canale.presenceState.mockReturnValue(stato)
    canale.on.mockImplementation((tipo, _filtro, cb) => {
      if (tipo === 'presence') cb()
      return canale
    })
  }
  const STATO = {
    a1: [{ athleteWorkoutId: 'aw-mio', athleteName: 'Luca Rossi', workoutTitle: 'Mio' }],
    zz: [{ athleteWorkoutId: 'aw-altro', athleteName: 'Estraneo Bianchi', workoutTitle: 'Altro' }],
  }

  it('un coach vede in diretta solo il suo atleta', async () => {
    ctrl.assegnazioni.valore = [riga('aw-mio', 'a1', 0)]
    presenza(STATO)
    montaPagina(<Home />, { role: 'coach' })
    await screen.findByRole('button', { name: 'Guarda Luca Rossi in allenamento' })
    expect(screen.queryByRole('button', { name: /Guarda Estraneo/ })).toBeNull()
  })

  it('un admin li vede tutti', async () => {
    ctrl.assegnazioni.valore = [riga('aw-mio', 'a1', 0)]
    presenza(STATO)
    montaPagina(<Home />, { role: 'admin' })
    await screen.findByRole('button', { name: 'Guarda Luca Rossi in allenamento' })
    expect(screen.getByRole('button', { name: 'Guarda Estraneo Bianchi in allenamento' })).toBeInTheDocument()
  })
})
