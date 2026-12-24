import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, within, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { addDays, format, startOfWeek } from 'date-fns'
import { AuthContext } from '../../App'
import SoloSeAccesa from '../../components/SoloSeAccesa'
import { DEPOSITO_RIPROPOSTA, nuovaBozza } from '../../lib/riproposta'
import { giorniVuoti } from '../../lib/scheletri'
import { assegnazioneInCorso } from '../../lib/assegnaRiproposta'
import { AvvisoHost } from '../../components/AvvisoAnnulla'

// Perché questi test esistono
// ────────────────────────────
// «Riproponi» è il cuore degli scheletri: il coach sceglie per chi, da quando
// e per quante settimane, vede il mese e lo corregge, e SOLO con «Assegna» i
// workout arrivano agli atleti. Le cose che non devono sfuggire: prima di
// «Assegna» non parte niente verso il database né verso le notifiche; il conto
// è voci × persone; dopo, un workout per persona per seduta e UNA notifica per
// atleta; una bozza vecchia si può solo ricominciare; uno scheletro cancellato
// non impedisce di assegnare la bozza che c'è già; riprovando dopo un errore
// non si duplica niente (si rilegge la bozza dal dispositivo).

const db = await vi.hoisted(async () => ({
  scheletri: [], athletes: [], gruppi: [], esistenti: [],
  ins: { workouts: [], athlete_workouts: [] },
  cadeAssegnazione: 0, // quante insert su athlete_workouts falliscono, dalla prima
  invoke: null,
  cancello: null, // una Promise: le insert aspettano che si apra (un «Assegna» in corso)
  team: [],
  teamErrore: false,
  gruppiErrore: false, // la lettura dei gruppi cade (rete)
  attesaScheletro: null, // una Promise: lo scheletro arriva quando si apre
}))

// Un finto client che filtra davvero (eq, in, is, gte, lte): la pagina legge
// atleti, gruppi e workout già assegnati, e `assegnaRiproposta` scrive.
vi.mock('../../supabaseClient', () => {
  const tabella = (t) => {
    if (t === 'athletes') return db.athletes
    if (t === 'gruppi_atleti') return db.gruppi
    if (t === 'team') return db.team
    if (t === 'team_membri') return db.team.flatMap(x => x.team_membri.map(m => ({ ...m, team_id: x.id })))
    if (t === 'coach_atleti') return db.athletes.map(a => ({ coach_id: 'c1', athlete_id: a.id }))
    if (t === 'athlete_workouts') return db.esistenti
    return []
  }
  const from = (t) => {
    const filtri = []
    let singolo = false
    const lettura = {
      select: () => lettura,
      eq: (c, v) => { filtri.push(r => r[c] === v); return lettura },
      in: (c, vs) => { filtri.push(r => vs.includes(r[c])); return lettura },
      is: (c, v) => { filtri.push(r => (r[c] ?? null) === v); return lettura },
      gte: (c, v) => { filtri.push(r => r[c] >= v); return lettura },
      lte: (c, v) => { filtri.push(r => r[c] <= v); return lettura },
      order: () => lettura,
      limit: () => lettura,
      single: () => { singolo = true; return lettura },
      maybeSingle: () => { singolo = true; return lettura },
      then: (ok, ko) => {
        if ((t === 'gruppi_atleti' && db.gruppiErrore) || (t === 'team' && db.teamErrore)) return Promise.resolve({ data: null, error: { message: 'rete assente' } }).then(ok, ko)
        const righe = tabella(t).filter(r => filtri.every(f => f(r)))
        return Promise.resolve({ data: singolo ? (righe[0] ?? null) : righe, error: null }).then(ok, ko)
      },
      insert: (riga) => {
        const cade = t === 'athlete_workouts' && db.cadeAssegnazione > 0
        if (cade) db.cadeAssegnazione--
        else db.ins[t]?.push(riga)
        const id = `${t}-${db.ins[t]?.length}`
        return { select: () => ({ single: () => Promise.resolve(db.cancello).then(() => (cade
          ? { data: null, error: { message: 'rete assente' } }
          : { data: { id }, error: null })) }) }
      },
      delete: () => ({ eq: () => Promise.resolve({ error: null }) }),
    }
    return lettura
  }
  return {
    supabase: {
      from: vi.fn(from),
      functions: { invoke: vi.fn((...a) => (db.invoke ? db.invoke(...a) : Promise.resolve({ data: null, error: null }))) },
    },
  }
})
vi.mock('../../lib/scheletriDb', () => ({
  leggiScheletro: vi.fn(async (id) => {
    await db.attesaScheletro
    const r = db.scheletri.find(s => s.id === id)
    if (!r) throw Object.assign(new Error('nessuna riga'), { code: 'PGRST116' })
    return r
  }),
}))
vi.mock('../../lib/modelliBloccoDb', () => ({ elencoModelli: vi.fn(async () => []) }))
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const { supabase } = await import('../../supabaseClient')
const alert = await import('../../lib/alert')
const Riproponi = (await import('../Riproponi')).default

const FMT = 'yyyy-MM-dd'
const lunediDa = (settimane) => format(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), 7 * settimane), FMT)

const passo = (duration) => ({ type: 'run', duration, pace: 'Z2', paceMin: 'Z2', paceMax: '-', intensity: '4', notes: '' })
const seduta = (nome, duration) => ({ nome, sections: { category: 'Running', intensity: '4', steps: [passo(duration)] }, coachNotes: '' })
/** Tre sedute: lunedì, mercoledì, sabato. */
const treSedute = () => {
  const g = giorniVuoti()
  g[0].sedute.push(seduta('Facile', '40 min'))
  g[2].sedute.push(seduta('Ripetute', '8x400'))
  g[5].sedute.push(seduta('Lungo', '16 km'))
  return { id: 'sk-3', coach: 'c1', nome: 'Base tre', giorni: g }
}

function Posizione() {
  const l = useLocation()
  return <p data-testid="posizione">{l.pathname + l.search}</p>
}
/** Il builder finto: torna indietro come quello vero (navigate(-1)). */
function BuilderFinto() {
  const navigate = useNavigate()
  const l = useLocation()
  return <div><p data-testid="posizione">{l.pathname + l.search}</p><button type="button" onClick={() => navigate(-1)}>Fatto</button></div>
}

const monta = (percorso = '/scheletri/sk-3/riproponi', role = 'coach') => render(
  <MemoryRouter initialEntries={['/scheletri', percorso]} initialIndex={1}>
    <AuthContext.Provider value={{ user: { id: 'c1' }, role }}>
      <Routes>
        <Route path="/scheletri/:id/riproponi" element={<SoloSeAccesa nome="scheletri"><Riproponi /></SoloSeAccesa>} />
        <Route path="/create" element={<BuilderFinto />} />
        <Route path="/" element={<p>home</p>} />
        <Route path="*" element={<Posizione />} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>,
)

const sedute = () => screen.queryAllByTestId('seduta-mese')

/** Gruppo «Team Sabato», 2 settimane: fino al mese. */
async function finoAlMese({ chi = 'Team Sabato', settimane = 2 } = {}) {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${chi}`) }))
  await userEvent.click(screen.getByRole('button', { name: 'Avanti' }))
  for (let n = 4; n > settimane; n--) await userEvent.click(screen.getByRole('button', { name: 'Meno settimane' }))
  await userEvent.click(screen.getByRole('button', { name: 'Prepara il mese' }))
  await screen.findByRole('button', { name: /^Assegna/ })
}

beforeEach(() => {
  db.scheletri = [treSedute()]
  db.athletes = [
    { id: 'a1', name: 'Marco', surname: 'Rossi', notes: '', deleted_at: null },
    { id: 'a2', name: 'Sara', surname: 'Bianchi', notes: '', deleted_at: null },
    { id: 'a3', name: 'Luca', surname: 'Verdi', notes: '', deleted_at: null },
  ]
  db.gruppi = [
    { id: 'g1', nome: 'Team Sabato', atleti: ['a1', 'a2'] },
    { id: 'g0', nome: 'Nessuno', atleti: [] },
  ]
  db.esistenti = []
  db.ins = { workouts: [], athlete_workouts: [] }
  db.cadeAssegnazione = 0
  db.invoke = null
  db.cancello = null
  db.gruppiErrore = false
  db.team = []
  db.teamErrore = false
  db.attesaScheletro = null
  db.apri = null
  globalThis.localStorage.clear()
  vi.clearAllMocks()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

// Il lucchetto di «Assegna» vive nel modulo: un test che si ferma con un giro
// ancora aperto non deve lasciarlo chiuso al test dopo.
afterEach(async () => {
  db.apri?.()
  await assegnazioneInCorso('sk-3')
})

describe('Riproponi', () => {
  it('con la funzione spenta non c\'è: si torna alla Home', async () => {
    globalThis.funzioniSpente = ['scheletri']
    monta()
    expect(await screen.findByText('home')).toBeInTheDocument()
  })

  it('l\'atleta torna alla Home', async () => {
    monta('/scheletri/sk-3/riproponi', 'athlete')
    expect(await screen.findByText('home')).toBeInTheDocument()
  })

  it('gruppo di 2 per 2 settimane, scheletro da 3 sedute: il mese ha 6 sedute e il conto è 12 a 2 persone; niente parte prima di «Assegna»', async () => {
    monta()
    await finoAlMese()
    expect(sedute()).toHaveLength(6)
    expect(screen.getByText('12 workout a 2 persone')).toBeInTheDocument()
    // La bozza sta sul dispositivo, e niente è stato scritto né notificato.
    expect(DEPOSITO_RIPROPOSTA.leggi('sk-3').voci).toHaveLength(6)
    expect(db.ins.workouts).toHaveLength(0)
    expect(db.ins.athlete_workouts).toHaveLength(0)
    expect(supabase.functions.invoke).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
    expect(await screen.findByText('Assegnati 12 workout a 2 persone.')).toBeInTheDocument()
    expect(db.ins.athlete_workouts).toHaveLength(12)
    expect(new Set(db.ins.athlete_workouts.map(r => r.athlete_id))).toEqual(new Set(['a1', 'a2']))
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(2)
    // Tutto andato: la bozza non c'è più, e si torna agli scheletri.
    expect(DEPOSITO_RIPROPOSTA.leggi('sk-3')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Torna alle settimane' }))
    expect(screen.getByTestId('posizione')).toHaveTextContent(/^\/modelli\?tipo=settimana$/)
  })

  it('la conferma si vede dall\'inizio: assegnando dal fondo del mese la pagina torna in cima', async () => {
    const vaiA = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    try {
      monta()
      await finoAlMese()
      vaiA.mockClear()
      await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
      expect(await screen.findByText('Assegnati 12 workout a 2 persone.')).toBeInTheDocument()
      expect(vaiA).toHaveBeenCalledWith(0, 0)
    } finally {
      vaiA.mockRestore()
    }
  })

  it('una persona sola: il conto dice il suo nome', async () => {
    monta()
    await finoAlMese({ chi: 'Luca Verdi', settimane: 1 })
    expect(sedute()).toHaveLength(3)
    expect(screen.getByText('3 workout a Luca Verdi')).toBeInTheDocument()
  })

  // Review UX del 21/12/2026: un gruppo vuoto non si sceglie, invece di scoprirlo in fondo.
  it('un gruppo senza nessuno non si sceglie in «Per chi»', async () => {
    monta()
    const vuoto = await screen.findByRole('button', { name: /^Nessuno/ })
    expect(vuoto).toBeDisabled()
    expect(vuoto).toHaveTextContent('Nessuno nel gruppo')
  })

  // Una settimana intera a un team (22/12/2026): riceve solo chi ha accettato.
  describe('i team in «Per chi»', () => {
    const doppia = () => ({ id: 't1', nome: 'Doppia', coach_id: 'c1', chiuso_il: null, team_membri: [
      { atleta_id: 'a1', stato: 'dentro' }, { atleta_id: 'a2', stato: 'invitato' }, { atleta_id: 'a3', stato: 'dentro' },
    ] })

    it('sono in una sezione loro; chi non ha accettato non riceve; un team vuoto non si sceglie', async () => {
      db.team = [doppia(), { id: 't2', nome: 'Appena nato', coach_id: 'c1', chiuso_il: null, team_membri: [{ atleta_id: 'a2', stato: 'invitato' }] }]
      monta()
      const sezione = await screen.findByRole('region', { name: 'Team' })
      expect(within(screen.getByRole('region', { name: 'Gruppi' })).queryByText('Doppia')).toBeNull()
      const vuoto = within(sezione).getByRole('button', { name: /^Appena nato/ })
      expect(vuoto).toBeDisabled()
      expect(vuoto).toHaveTextContent('Nessuno ha ancora accettato')
      await finoAlMese({ chi: 'Doppia', settimane: 1 })
      expect(screen.getByText('6 workout a 2 persone')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
      await waitFor(() => expect(db.ins.athlete_workouts).toHaveLength(6))
      expect(new Set(db.ins.athlete_workouts.map(r => r.athlete_id))).toEqual(new Set(['a1', 'a3']))
    })

    it('con l\'interruttore spento la sezione non c\'è', async () => {
      globalThis.funzioniSpente = ['team']
      db.team = [doppia()]
      monta()
      await screen.findByRole('region', { name: 'Gruppi' })
      expect(screen.queryByRole('region', { name: 'Team' })).toBeNull()
    })

    it('team non letti: i gruppi restano, e una bozza per un team aspetta «riprova»', async () => {
      db.team = [doppia()]
      monta()
      await finoAlMese({ chi: 'Doppia', settimane: 1 })
      cleanup()
      db.teamErrore = true
      monta()
      await userEvent.click(await screen.findByRole('button', { name: 'Continua la bozza' }))
      const riprova = await screen.findByRole('button', { name: 'Team non caricato: riprova' })
      expect(screen.getByRole('button', { name: /^Assegna/ })).toBeDisabled()
      db.teamErrore = false
      await userEvent.click(riprova)
      expect(await screen.findByText('6 workout a 2 persone')).toBeInTheDocument()
    })
  })

  it('gli avvisi: chi ha già un workout in un giorno del mese', async () => {
    db.esistenti = [{ athlete_id: 'a2', completed_date: lunediDa(1) }, { athlete_id: 'a3', completed_date: lunediDa(1) }]
    monta()
    await finoAlMese()
    expect(await screen.findByText(/Sara Bianchi ha già un workout, si aggiunge\./)).toBeInTheDocument()
    // Luca non è nel gruppo: niente avviso per lui.
    expect(screen.queryByText(/Luca Verdi ha già/)).toBeNull()
  })

  it('l\'avviso si tocca: il foglio mostra quale workout c\'è già e lo apre', async () => {
    db.esistenti = [{ athlete_id: 'a2', completed_date: lunediDa(1), workout_id: 'w-77',
      workouts: { title: 'Soglia lunga · R 40′ @7', sections: { category: 'Running', steps: [] } } }]
    monta()
    await finoAlMese()
    await userEvent.click(await screen.findByRole('button', { name: /Sara Bianchi ha già un workout/ }))
    const foglio = await screen.findByRole('dialog', { name: /^Lun / })
    expect(within(foglio).getByText('Sara Bianchi')).toBeInTheDocument()
    await userEvent.click(within(foglio).getByRole('button', { name: /Soglia lunga/ }))
    expect(await screen.findByTestId('posizione')).toHaveTextContent('/workout/w-77?athlete_id=a2')
  })

  it('il pallino nel calendario si tocca: stesso foglio del giorno', async () => {
    db.esistenti = [{ athlete_id: 'a1', completed_date: lunediDa(1), workout_id: 'w-9',
      workouts: { title: 'Wall balls', sections: { category: 'Hyrox' } } }]
    monta()
    await finoAlMese()
    await userEvent.click(await screen.findByRole('button', { name: /^Workout già in calendario, lun / }))
    const foglio = await screen.findByRole('dialog', { name: /^Lun / })
    expect(within(foglio).getByText('Marco Rossi')).toBeInTheDocument()
    expect(within(foglio).getByRole('button', { name: /Wall balls/ })).toBeInTheDocument()
  })

  it('gli avvisi: una riga per giorno, al massimo cinque, poi «Mostra tutti»', async () => {
    const giorno = (n) => format(addDays(new Date(`${lunediDa(1)}T12:00:00`), n), FMT)
    // Le sei sedute del mese (lun, mer, sab per due settimane), tutte già occupate per Marco e Sara.
    const date = [0, 2, 5, 7, 9, 12].map(giorno)
    db.esistenti = date.flatMap(d => [{ athlete_id: 'a1', completed_date: d }, { athlete_id: 'a2', completed_date: d }])
    monta()
    await finoAlMese()
    // Più giorni: prima una riga sola, che si apre.
    const riassunto = await screen.findByRole('button', { name: /^6 giorni hanno già dei workout/ })
    expect(screen.queryByRole('list', { name: 'Giorni già occupati' })).toBeNull()
    await userEvent.click(riassunto)
    const lista = await screen.findByRole('list', { name: 'Giorni già occupati' })
    await waitFor(() => expect(within(lista).getAllByRole('listitem')).toHaveLength(5))
    expect(within(lista).getAllByRole('listitem')[0]).toHaveTextContent(/: Marco Rossi e Sara Bianchi hanno già un workout, si aggiunge\./)
    await userEvent.click(screen.getByRole('button', { name: 'Mostra tutti (6)' }))
    expect(within(lista).getAllByRole('listitem')).toHaveLength(6)
    expect(screen.queryByRole('button', { name: /^Mostra tutti/ })).toBeNull()
  })

  it('«Avanti» sta nella barra fissa con il nome scelto; la freccia da «Da quando» torna a «Per chi»', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: /^Team Sabato/ }))
    const barra = screen.getByTestId('barra-avanti')
    expect(barra.className).toMatch(/\bsticky\b/)
    expect(barra).toHaveTextContent('Per Team Sabato')
    expect(within(barra).getByRole('button', { name: 'Avanti' })).toBeEnabled()
    await userEvent.click(within(barra).getByRole('button', { name: 'Avanti' }))
    expect(screen.getByText('la settimana prossima')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Indietro' }))
    expect(await screen.findByRole('button', { name: /^Team Sabato/ })).toBeInTheDocument()
  })

  it('la settimana di partenza non va prima di quella in corso; le settimane vanno da 1 a 12', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: /^Team Sabato/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Avanti' }))
    expect(screen.getByText('la settimana prossima')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Settimana precedente' }))
    expect(screen.getByText('questa settimana')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Settimana precedente' })).toBeDisabled()
    for (let i = 0; i < 3; i++) await userEvent.click(screen.getByRole('button', { name: 'Meno settimane' }))
    expect(screen.getByText('1 settimana')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Meno settimane' })).toBeDisabled()
    for (let i = 0; i < 11; i++) await userEvent.click(screen.getByRole('button', { name: 'Più settimane' }))
    expect(screen.getByText('12 settimane')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Più settimane' })).toBeDisabled()
  })

  it('tocco su una seduta: il builder in Ritocca su quella voce; al ritorno il mese è lì, senza domande', async () => {
    monta()
    await finoAlMese()
    await userEvent.click(sedute()[1])
    expect(screen.getByTestId('posizione')).toHaveTextContent('/create?riproposta=sk-3&voce=1')
    // Il builder cambia la voce nel dispositivo, poi torna indietro.
    const b = DEPOSITO_RIPROPOSTA.leggi('sk-3')
    b.voci[1] = { ...b.voci[1], nome: 'Ripetute ritoccate' }
    DEPOSITO_RIPROPOSTA.salva('sk-3', b)
    await userEvent.click(screen.getByRole('button', { name: 'Fatto' }))
    expect(await screen.findByText('Ripetute ritoccate')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continua la bozza' })).toBeNull()
  })

  it('⋯ su una seduta → «Sposta in un altro giorno»: la seduta va al giorno scelto', async () => {
    monta()
    await finoAlMese()
    const prima = DEPOSITO_RIPROPOSTA.leggi('sk-3')
    const voce = prima.voci.find(v => /Ripetute/.test(v.nome))
    await userEvent.click(screen.getAllByRole('button', { name: /^Azioni per Ripetute/ })[0])
    const menu = await screen.findByRole('dialog', { name: 'Ripetute' })
    await userEvent.click(within(menu).getByRole('button', { name: 'Sposta in un altro giorno' }))
    const foglio = await screen.findByRole('dialog', { name: 'Sposta in un altro giorno' })
    const giorni = within(foglio).getAllByRole('button').filter(b => !b.disabled && b.getAttribute('aria-label') && b.getAttribute('aria-label') !== 'Chiudi')
    const scelto = giorni[0]
    await userEvent.click(scelto)
    await waitFor(() => expect(DEPOSITO_RIPROPOSTA.leggi('sk-3').creata).not.toBe(prima.creata))
    const dopo = DEPOSITO_RIPROPOSTA.leggi('sk-3')
    expect(dopo.voci).toHaveLength(prima.voci.length)
    expect(dopo.voci.some(v => v.data === voce.data && v.seduta === voce.seduta)).toBe(false)
    expect(dopo.voci.filter(v => v.nome === voce.nome).map(v => v.data)).not.toContain(voce.data)
    // Il tutorial (d-spostata) mostra la seduta nel giorno nuovo: una sola, quella spostata.
    const arrivata = dopo.voci.find(v => !prima.voci.some(p => p.data === v.data && p.seduta === v.seduta))
    const segnate = document.querySelectorAll('[data-guida="seduta-spostata"]')
    expect(segnate).toHaveLength(1)
    expect(within(segnate[0]).getByRole('button', { name: new RegExp(`^Azioni per ${voce.nome}`) })).toBeInTheDocument()
    expect(arrivata).toBeTruthy()
  })

  it('Sposta: l\'avviso dice dove è andata, e «Annulla» la riporta al suo giorno', async () => {
    render(<AvvisoHost />)
    monta()
    await finoAlMese()
    const prima = DEPOSITO_RIPROPOSTA.leggi('sk-3')
    await userEvent.click(screen.getAllByRole('button', { name: /^Azioni per Ripetute/ })[0])
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Ripetute' })).getByRole('button', { name: 'Sposta in un altro giorno' }))
    const foglio = await screen.findByRole('dialog', { name: 'Sposta in un altro giorno' })
    const giorni = within(foglio).getAllByRole('button').filter(b => !b.disabled && b.getAttribute('aria-label') && b.getAttribute('aria-label') !== 'Chiudi')
    await userEvent.click(giorni[0])
    expect(await screen.findByText(/^Spostata a /)).toBeInTheDocument()
    expect(JSON.stringify(DEPOSITO_RIPROPOSTA.leggi('sk-3').voci)).not.toBe(JSON.stringify(prima.voci))
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    await waitFor(() => expect(JSON.stringify(DEPOSITO_RIPROPOSTA.leggi('sk-3').voci)).toBe(JSON.stringify(prima.voci)))
  })

  it('⋯ su una seduta → Togli: la seduta sparisce e la bozza cambia `creata`', async () => {
    monta()
    await finoAlMese()
    const prima = DEPOSITO_RIPROPOSTA.leggi('sk-3').creata
    await userEvent.click(screen.getAllByRole('button', { name: /^Azioni per Ripetute/ })[0])
    const menu = await screen.findByRole('dialog', { name: 'Ripetute' })
    await userEvent.click(within(menu).getByRole('button', { name: 'Togli' }))
    await waitFor(() => expect(sedute()).toHaveLength(5))
    const dopo = DEPOSITO_RIPROPOSTA.leggi('sk-3')
    expect(dopo.voci).toHaveLength(5)
    expect(dopo.creata).not.toBe(prima)
    expect(screen.getByText('10 workout a 2 persone')).toBeInTheDocument()
  })

  // Review UX del 21/12/2026: niente conferma, «Annulla» nell'avviso la rimette.
  it('Togli: l\'avviso «Seduta tolta» e «Annulla» rimette la seduta', async () => {
    render(<AvvisoHost />)
    monta()
    await finoAlMese()
    await userEvent.click(screen.getAllByRole('button', { name: /^Azioni per Ripetute/ })[0])
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Ripetute' })).getByRole('button', { name: 'Togli' }))
    await waitFor(() => expect(sedute()).toHaveLength(5))
    expect(await screen.findByText('Seduta tolta')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
    await waitFor(() => expect(sedute()).toHaveLength(6))
    expect(DEPOSITO_RIPROPOSTA.leggi('sk-3').voci).toHaveLength(6)
  })

  it('giorno vuoto → Aggiungi seduta: la voce va IN CODA e si apre il builder su di lei', async () => {
    monta()
    await finoAlMese()
    const martedi = format(addDays(new Date(`${lunediDa(1)}T12:00:00`), 1), FMT)
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Aggiungi seduta, mar ${Number(martedi.slice(8))} `) }))
    const foglio = await screen.findByRole('dialog', { name: 'Aggiungi seduta' })
    await userEvent.click(within(foglio).getByRole('button', { name: /^Gym/ }))
    const b = DEPOSITO_RIPROPOSTA.leggi('sk-3')
    expect(b.voci).toHaveLength(7)
    expect(b.voci[6]).toMatchObject({ data: martedi, giorno: 1, settimana: 0 })
    expect(b.voci[6].sections.category).toBe('Gym')
    expect(screen.getByTestId('posizione')).toHaveTextContent('/create?riproposta=sk-3&voce=6')
  })

  it('una seduta aggiunta e lasciata vuota blocca «Assegna»', async () => {
    monta()
    await finoAlMese()
    const b = DEPOSITO_RIPROPOSTA.leggi('sk-3')
    b.voci.push({ ...b.voci[0], seduta: 1, nome: '', sections: { category: 'Running', intensity: '5', steps: [] } })
    DEPOSITO_RIPROPOSTA.salva('sk-3', b)
    // si rientra dal builder
    await userEvent.click(sedute()[0])
    await userEvent.click(screen.getByRole('button', { name: 'Fatto' }))
    expect(await screen.findByText('Da completare')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
    expect(alert.mostraErrore).toHaveBeenCalledWith('Completa o togli le sedute vuote.')
    expect(db.ins.workouts).toHaveLength(0)
  })

  it('un errore a metà: l\'elenco degli errori e «Riprova», che non duplica le andate', async () => {
    db.cadeAssegnazione = 2
    monta()
    await finoAlMese({ chi: 'Luca Verdi', settimane: 2 })
    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument()
    expect(screen.getAllByText(/rete assente/).length).toBeGreaterThan(0)
    expect(db.ins.athlete_workouts).toHaveLength(4)
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText('Assegnati 6 workout a Luca Verdi.')).toBeInTheDocument()
    expect(db.ins.athlete_workouts).toHaveLength(6)
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(1)
  })

  it('mentre «Assegna» lavora il mese non si tocca: niente builder, niente menu, niente aggiungi', async () => {
    let apri
    db.cancello = new Promise(r => { apri = r })
    monta()
    await finoAlMese()
    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
    expect(await screen.findByRole('button', { name: 'Assegno…' })).toBeDisabled()
    expect(screen.getByTestId('mese-riproposta')).toHaveAttribute('aria-disabled', 'true')
    // Dopo un secondo si vede quanto manca (principio 32).
    expect(await screen.findByRole('progressbar', { name: 'Workout assegnati' }, { timeout: 2500 })).toHaveAttribute('aria-valuemax', '12')
    expect(screen.getByText('0 di 12 workout')).toBeInTheDocument()
    const prima = JSON.stringify(DEPOSITO_RIPROPOSTA.leggi('sk-3').voci)
    await userEvent.click(sedute()[0])
    await userEvent.click(screen.getAllByRole('button', { name: /^Azioni per / })[0])
    await userEvent.click(screen.getAllByRole('button', { name: /^Aggiungi seduta, / })[0])
    expect(screen.queryByTestId('posizione')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(JSON.stringify(DEPOSITO_RIPROPOSTA.leggi('sk-3').voci)).toBe(prima)
    apri()
    expect(await screen.findByText('Assegnati 12 workout a 2 persone.')).toBeInTheDocument()
  })

  // Il coach esce mentre «Assegna» lavora (tasto indietro, barra in basso) e torna:
  // la pagina nuova si attacca al giro in corso invece di proporne un altro, e il
  // secondo «Assegna» che prima creava i duplicati non c'è.
  it('uscendo e tornando mentre «Assegna» lavora: «Assegno…», il mese fermo, poi l\'esito; niente doppioni', async () => {
    let apri
    db.cancello = new Promise(r => { apri = r; db.apri = r })
    const { unmount } = monta()
    await finoAlMese()
    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
    expect(await screen.findByRole('button', { name: 'Assegno…' })).toBeDisabled()
    unmount()

    monta()
    expect(await screen.findByRole('button', { name: 'Assegno…' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Continua la bozza' })).toBeNull()
    expect(screen.getByTestId('mese-riproposta')).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Scarta la bozza' })).toBeDisabled()
    apri()
    expect(await screen.findByText('Assegnati 12 workout a 2 persone.')).toBeInTheDocument()
    expect(db.ins.athlete_workouts).toHaveLength(12)
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(2)
  })

  it('un doppio tocco su «Assegna» assegna una volta sola', async () => {
    monta()
    await finoAlMese()
    const bottone = screen.getByRole('button', { name: /^Assegna/ })
    // Due tocchi nello stesso giro: il secondo arriva prima che React spenga il bottone.
    act(() => { bottone.click(); bottone.click() })
    expect(await screen.findByText('Assegnati 12 workout a 2 persone.')).toBeInTheDocument()
    expect(db.ins.athlete_workouts).toHaveLength(12)
    expect(supabase.functions.invoke).toHaveBeenCalledTimes(2)
  })

  describe('con una bozza già sul dispositivo', () => {
    const bozza = (lunedi, extra = {}) => ({
      ...nuovaBozza({ scheletro: treSedute(), perChi: { tipo: 'gruppo', id: 'g1', nome: 'Team Sabato' }, lunedi, settimane: 2 }),
      ...extra,
    })

    it('«Continua la bozza» apre il mese; «Ricomincia» la cancella e riparte da «Per chi»', async () => {
      DEPOSITO_RIPROPOSTA.salva('sk-3', bozza(lunediDa(1)))
      const { unmount } = monta()
      await userEvent.click(await screen.findByRole('button', { name: 'Continua la bozza' }))
      expect(sedute()).toHaveLength(6)
      unmount()

      monta()
      const ricomincia = await screen.findByRole('button', { name: 'Ricomincia' })
      await waitFor(() => expect(ricomincia).toBeEnabled()) // serve lo scheletro per rifare il mese
      await userEvent.click(ricomincia)
      expect(DEPOSITO_RIPROPOSTA.leggi('sk-3')).toBeNull()
      expect(await screen.findByRole('button', { name: /^Team Sabato/ })).toBeInTheDocument()
    })

    it('gruppi non caricati: «Assegna» spento finché non si sa chi c\'è, e «riprova» li rilegge', async () => {
      db.gruppiErrore = true
      DEPOSITO_RIPROPOSTA.salva('sk-3', bozza(lunediDa(1)))
      monta()
      await userEvent.click(await screen.findByRole('button', { name: 'Continua la bozza' }))
      const riprova = await screen.findByRole('button', { name: 'Gruppo non caricato: riprova' })
      expect(screen.getByRole('button', { name: /^Assegna/ })).toBeDisabled()
      expect(screen.queryByText(/^6 workout/)).toBeNull()
      db.gruppiErrore = false
      await userEvent.click(riprova)
      expect(await screen.findByText('12 workout a 2 persone')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Assegna/ })).toBeEnabled()
    })

    it('mentre lo scheletro arriva c\'è una riga, non uno schermo vuoto', async () => {
      let arriva
      db.attesaScheletro = new Promise(r => { arriva = r })
      monta()
      expect(await screen.findByText('Carico la settimana…')).toBeInTheDocument()
      arriva()
      expect(await screen.findByRole('button', { name: /^Team Sabato/ })).toBeInTheDocument()
    })

    it('una bozza di una settimana già passata offre solo «Ricomincia»', async () => {
      DEPOSITO_RIPROPOSTA.salva('sk-3', bozza(lunediDa(-2)))
      monta()
      expect(await screen.findByRole('button', { name: 'Ricomincia' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Continua la bozza' })).toBeNull()
    })

    it('scheletro cancellato e bozza presente: la riga che lo dice e «Assegna» attivo', async () => {
      db.scheletri = []
      DEPOSITO_RIPROPOSTA.salva('sk-3', bozza(lunediDa(1)))
      monta()
      expect(await screen.findByText('La settimana non c\'è più: puoi ancora assegnare questa bozza.')).toBeInTheDocument()
      expect(sedute()).toHaveLength(6)
      await waitFor(() => expect(screen.getByRole('button', { name: /^Assegna/ })).toBeEnabled())
      expect(screen.getByText('12 workout a 2 persone')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
      expect(await screen.findByText('Assegnati 12 workout a 2 persone.')).toBeInTheDocument()
    })

    it('scheletro cancellato e nessuna bozza: lo dice e torna agli scheletri', async () => {
      db.scheletri = []
      monta()
      await waitFor(() => expect(alert.mostraErrore).toHaveBeenCalledWith('Questa settimana non c\'è più.'))
      expect(await screen.findByTestId('posizione')).toHaveTextContent(/^\/modelli\?tipo=settimana$/)
    })

    it('la freccia esce e tiene la bozza; «Scarta la bozza» la cancella subito, «Annulla» la rimette', async () => {
      DEPOSITO_RIPROPOSTA.salva('sk-3', bozza(lunediDa(1)))
      const { unmount } = monta()
      await userEvent.click(await screen.findByRole('button', { name: 'Continua la bozza' }))
      await userEvent.click(screen.getByRole('button', { name: 'Indietro' }))
      expect(screen.getByTestId('posizione')).toHaveTextContent(/^\/scheletri$/)
      expect(DEPOSITO_RIPROPOSTA.leggi('sk-3')).not.toBeNull()
      unmount()

      render(<AvvisoHost />)
      monta()
      await userEvent.click(await screen.findByRole('button', { name: 'Continua la bozza' }))
      await userEvent.click(screen.getByRole('button', { name: 'Scarta la bozza' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(DEPOSITO_RIPROPOSTA.leggi('sk-3')).toBeNull()
      expect(screen.getByTestId('posizione')).toHaveTextContent(/^\/scheletri$/)
      expect(await screen.findByText('Bozza scartata, agli atleti non arriva niente')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))
      expect(DEPOSITO_RIPROPOSTA.leggi('sk-3')).not.toBeNull()
      // Si torna dritti al mese, senza «Continua la bozza».
      await waitFor(() => expect(sedute()).toHaveLength(6))
    })
  })
})
