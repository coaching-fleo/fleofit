import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { AuthContext } from '../../App'
import { DEPOSITO_RIPROPOSTA } from '../../lib/riproposta'
import { giorniVuoti } from '../../lib/scheletri'
import { assegnazioneInCorso, atletiDi } from '../../lib/assegnaRiproposta'
import FoglioPerChi from '../../components/scheletri/FoglioPerChi'

// La schermata «Assegna» di una settimana, per Marco (l'atleta di esempio): lo si
// sceglie in «Per chi», si vedono i giorni in cui ha già una seduta, e «Assegna» mette
// le quattro settimane SOLO sul dispositivo. Nessuna riga, lettura o notifica con il
// suo id deve partire verso Supabase.

const db = await vi.hoisted(async () => ({
  scheletri: [], athletes: [], gruppi: [], esistenti: [],
  ins: { workouts: [], athlete_workouts: [] },
  chiamate: [], // ogni tabella e ogni argomento passato al finto client
}))

vi.mock('../../supabaseClient', () => {
  const tabella = (t) => {
    if (t === 'athletes') return db.athletes
    if (t === 'gruppi_atleti') return db.gruppi
    if (t === 'athlete_workouts') return db.esistenti
    return []
  }
  const from = (t) => {
    db.chiamate.push({ t, metodo: 'from', args: [t] })
    const filtri = []
    let singolo = false
    const nota = (metodo, args) => db.chiamate.push({ t, metodo, args })
    const lettura = {
      select: (...a) => { nota('select', a); return lettura },
      eq: (c, v) => { nota('eq', [c, v]); filtri.push(r => r[c] === v); return lettura },
      in: (c, vs) => { nota('in', [c, vs]); filtri.push(r => vs.includes(r[c])); return lettura },
      is: (c, v) => { nota('is', [c, v]); filtri.push(r => (r[c] ?? null) === v); return lettura },
      gte: (c, v) => { nota('gte', [c, v]); filtri.push(r => r[c] >= v); return lettura },
      lte: (c, v) => { nota('lte', [c, v]); filtri.push(r => r[c] <= v); return lettura },
      order: () => lettura,
      limit: () => lettura,
      single: () => { singolo = true; return lettura },
      maybeSingle: () => { singolo = true; return lettura },
      then: (ok, ko) => {
        const righe = tabella(t).filter(r => filtri.every(f => f(r)))
        return Promise.resolve({ data: singolo ? (righe[0] ?? null) : righe, error: null }).then(ok, ko)
      },
      insert: (riga) => {
        nota('insert', [riga])
        db.ins[t]?.push(riga)
        const id = `${t}-${db.ins[t]?.length}`
        return { select: () => ({ single: () => Promise.resolve({ data: { id }, error: null }) }) }
      },
      delete: () => ({ eq: (c, v) => { nota('delete', [c, v]); return Promise.resolve({ error: null }) } }),
    }
    return lettura
  }
  return {
    supabase: {
      from: vi.fn(from),
      rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
      functions: { invoke: vi.fn(() => Promise.resolve({ data: null, error: null })) },
    },
  }
})
vi.mock('../../lib/scheletriDb', () => ({
  leggiScheletro: vi.fn(async (id) => {
    const r = db.scheletri.find(s => s.id === id)
    if (!r) throw Object.assign(new Error('nessuna riga'), { code: 'PGRST116' })
    return r
  }),
}))
vi.mock('../../lib/modelliBloccoDb', () => ({ elencoModelli: vi.fn(async () => []) }))
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const { supabase } = await import('../../supabaseClient')
const Riproponi = (await import('../Riproponi')).default
const { assegnazioniEsempio, memoriaEsempio, nascondiEsempio } = await import('../../lib/atletaEsempio')

const COACH = { id: 'c1' }
const FMT = 'yyyy-MM-dd'
const lunediDa = (settimane) => format(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), 7 * settimane), FMT)

// Qualunque cosa passata al database che contenga «esempio»: tabelle, filtri, insert, rpc, funzioni.
const chiamateConEsempio = () => [
  ...db.chiamate.filter(c => JSON.stringify(c.args).includes('esempio')),
  ...supabase.rpc.mock.calls.filter(c => JSON.stringify(c).includes('esempio')),
  ...supabase.functions.invoke.mock.calls.filter(c => JSON.stringify(c).includes('esempio')),
]

const passo = (duration) => ({ type: 'run', duration, pace: 'Z2', paceMin: 'Z2', paceMax: '-', intensity: '4', notes: '' })
const seduta = (nome, duration) => ({ nome, sections: { category: 'Running', intensity: '4', steps: [passo(duration)] }, coachNotes: '' })
/** Tre sedute: lunedì, mercoledì, sabato. */
const treSedute = () => {
  const g = giorniVuoti()
  g[0].sedute.push(seduta('Facile', '40 min'))
  g[2].sedute.push(seduta('Ripetute', '8x400'))
  g[5].sedute.push(seduta('Lungo', '16 km'))
  return { id: 'sk-3', coach: 'c1', nome: 'Settimana base', giorni: g }
}

function Posizione() {
  const l = useLocation()
  return <p data-testid="posizione">{l.pathname + l.search}</p>
}

const monta = (props = {}) => render(
  <MemoryRouter initialEntries={['/modelli', '/scheletri/sk-3/riproponi']} initialIndex={1}>
    <AuthContext.Provider value={{ user: COACH, role: 'coach' }}>
      <Routes>
        <Route path="/scheletri/:id/riproponi" element={<Riproponi {...props} />} />
        <Route path="*" element={<Posizione />} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>,
)

/** Marco, dalla settimana prossima, per quattro settimane (la proposta). */
async function finoAlMeseDiMarco() {
  await userEvent.click(await screen.findByRole('button', { name: /^Marco/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Avanti' }))
  await userEvent.click(screen.getByRole('button', { name: 'Prepara il mese' }))
  await screen.findByRole('button', { name: /^Assegna/ })
}

beforeEach(() => {
  db.scheletri = [treSedute()]
  db.athletes = [
    { id: 'a1', name: 'Anna', surname: 'Rossi', notes: '', deleted_at: null },
    { id: 'a2', name: 'Sara', surname: 'Bianchi', notes: '', deleted_at: null },
  ]
  db.gruppi = [{ id: 'g1', nome: 'Team Sabato', atleti: ['a1', 'esempio', 'a2'] }]
  db.esistenti = []
  db.ins = { workouts: [], athlete_workouts: [] }
  db.chiamate.length = 0
  globalThis.localStorage.clear()
  vi.clearAllMocks()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => { await assegnazioneInCorso('sk-3') })

describe('«Assegna» una settimana a Marco', () => {
  it('«Per chi»: Marco è la prima persona, con la pillola «Esempio» e il segno per la guida', async () => {
    monta()
    const persone = await screen.findByRole('region', { name: 'Persone' })
    const bottoni = within(persone).getAllByRole('button')
    expect(bottoni[0]).toHaveAccessibleName(/^Marco/)
    expect(within(bottoni[0]).getByText('Esempio')).toBeInTheDocument()
    expect(bottoni[0]).toHaveAttribute('data-guida', 'per-chi-esempio')
    expect(within(persone).getByRole('button', { name: /Anna Rossi/ })).toBeInTheDocument()
  })

  it('Marco nascosto non c\'è; con `conEsempio` (la guida) c\'è lo stesso', async () => {
    nascondiEsempio(COACH.id, true)
    const { unmount } = monta()
    await screen.findByRole('button', { name: /Anna Rossi/ })
    expect(screen.queryByRole('button', { name: /^Marco/ })).toBeNull()
    unmount()

    monta({ conEsempio: true })
    expect(await screen.findByRole('button', { name: /^Marco/ })).toHaveAttribute('data-guida', 'per-chi-esempio')
  })

  it('con il tutorial aperto Marco c\'è anche se nascosto (tappa D del capitolo 2)', async () => {
    const { segnaTutorialInCorso } = await import('../../lib/tutorialEventi')
    nascondiEsempio(COACH.id, true)
    segnaTutorialInCorso(true)
    try {
      monta()
      expect(await screen.findByRole('button', { name: /^Marco/ })).toHaveAttribute('data-guida', 'per-chi-esempio')
    } finally {
      segnaTutorialInCorso(false)
    }
  })

  it('i segnali del tutorial: la schermata, lo spostamento e l\'assegnazione', async () => {
    const { EVENTO_TUTORIAL } = await import('../../lib/tutorialEventi')
    const eventi = []
    const ascolta = (e) => eventi.push(e.detail)
    window.addEventListener(EVENTO_TUTORIAL, ascolta)
    try {
      monta()
      await finoAlMeseDiMarco()
      expect(eventi.filter(e => e.tipo === 'riproponi-passo').map(e => e.passo)).toEqual(['perChi', 'daQuando', 'mese'])
      // «Avanti» porta il segno della guida solo a scelta fatta: qui Marco è scelto.
      await userEvent.click(screen.getAllByRole('button', { name: /^Azioni per / })[0])
      await userEvent.click(await screen.findByRole('button', { name: 'Sposta in un altro giorno' }))
      const foglio = await screen.findByRole('dialog', { name: 'Sposta in un altro giorno' })
      await userEvent.click(within(foglio).getAllByRole('button').filter(b => !b.disabled && b.getAttribute('aria-label') !== 'Chiudi')[0])
      await waitFor(() => expect(eventi.some(e => e.tipo === 'seduta-spostata')).toBe(true))
      await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
      await waitFor(() => expect(eventi).toContainEqual({ tipo: 'assegnato', esempio: true }))
    } finally {
      window.removeEventListener(EVENTO_TUTORIAL, ascolta)
    }
  })

  it('«Già in calendario» compare dove Marco ha già una seduta, letto dal dispositivo', async () => {
    monta()
    await finoAlMeseDiMarco()
    // La settimana prossima Marco ha già la sua seduta del lunedì (dati di esempio).
    const lunedi = lunediDa(1)
    const gia = assegnazioniEsempio(new Date(), COACH.id).find(a => a.completed_date === lunedi)
    expect(gia).toBeTruthy()
    expect(await screen.findAllByRole('button', { name: /^Workout già in calendario, lun / })).not.toHaveLength(0)
    expect(screen.getByText('12 workout a Marco')).toBeInTheDocument()
    // Nessuna lettura del database con il suo id.
    expect(chiamateConEsempio()).toEqual([])
  })

  it('«Assegna»: le quattro settimane restano sul dispositivo, nessuna scrittura, poi la scheda di Marco', async () => {
    monta()
    await finoAlMeseDiMarco()
    const prima = memoriaEsempio(COACH.id).assegnati.length
    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))

    expect(await screen.findByTestId('posizione')).toHaveTextContent(/^\/athletes\/esempio$/)
    expect(db.ins.workouts).toHaveLength(0)
    expect(db.ins.athlete_workouts).toHaveLength(0)
    expect(supabase.functions.invoke).not.toHaveBeenCalled()
    expect(chiamateConEsempio()).toEqual([])

    // Tre sedute per quattro settimane, dal lunedì prossimo, con titolo e contenuto.
    const nuove = memoriaEsempio(COACH.id).assegnati.slice(prima)
    expect(nuove).toHaveLength(12)
    const date = nuove.map(a => a.completed_date).sort()
    expect(date[0]).toBe(lunediDa(1))
    expect(date[date.length - 1]).toBe(format(addDays(parseISO(lunediDa(4)), 5), FMT))
    expect(nuove.map(a => a.workouts.title)).toContain('Lungo')
    expect(nuove.every(a => a.workouts.sections?.category === 'Running')).toBe(true)
    // E nel calendario di Marco.
    const calendario = assegnazioniEsempio(new Date(), COACH.id)
    expect(calendario.filter(a => a.workouts.title === 'Facile')).toHaveLength(4)
    // La bozza è chiusa.
    expect(DEPOSITO_RIPROPOSTA.leggi('sk-3')).toBeNull()
  })
})

describe('`atletiDi`: Marco non è mai fra chi si scrive', () => {
  it('in un gruppo (impossibile nel database, ma lo si prova) restano solo i veri', async () => {
    const persone = await atletiDi(supabase, { tipo: 'gruppo', id: 'g1', nome: 'Team Sabato' })
    expect(persone.map(p => p.id)).toEqual(['a1', 'a2'])
    expect(chiamateConEsempio()).toEqual([])
  })

  it('scelto da solo: nessuno a cui scrivere, e niente lettura con il suo id', async () => {
    const persone = await atletiDi(supabase, { tipo: 'persona', id: 'esempio', nome: 'Marco' })
    expect(persone).toEqual([])
    expect(chiamateConEsempio()).toEqual([])
  })
})

describe('FoglioPerChi in modalità esempio', () => {
  it('si mostra, ma «Per tutto il gruppo» chiude senza scrivere', async () => {
    const onSolo = vi.fn()
    const onGruppo = vi.fn(() => Promise.resolve())
    render(<FoglioPerChi nome="Marco" quanti={2} esempio onSolo={onSolo} onGruppo={onGruppo} />)
    expect(screen.getByRole('button', { name: 'Solo per Marco' })).toBeInTheDocument()
    expect(screen.getByText(/solo una prova/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Per tutto il gruppo' }))
    await waitFor(() => expect(onSolo).toHaveBeenCalled())
    expect(onGruppo).not.toHaveBeenCalled()
  })
})
