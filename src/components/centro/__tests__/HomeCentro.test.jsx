import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// La Home del centro, variante B2 (spec 2026-12-09-home-centro-design.md).
// Adesso = mercoledì 9 dicembre 2026, 15:00 in Italia.

// Il tempo reale ha il suo test (useLezioniDalVivo.test.jsx): qui niente websocket.
// Si tiene la rilettura che il tempo reale chiamerebbe, per chiamarla a mano.
const vivo = await vi.hoisted(async () => ({ rileggi: null }))
vi.mock('../../../useLezioniDalVivo', () => ({ useLezioniDalVivo: (id, cb) => { vivo.rileggi = cb } }))

const db = await vi.hoisted(async () => ({ lezioni: [], atleti: [], lette: [], atletiLetti: 0, assegna: null, classi: [], classiLette: 0, avvio: { disponibile: true, fatto: true }, segnati: [] }))
vi.mock('../../../lib/centroDb', () => ({
  leggiClassi: vi.fn(async () => { db.classiLette++; return { classi: [...db.classi] } }),
  // Di norma la procedura guidata è già fatta: la provano i test «avvio guidato».
  leggiAvvioGuidato: vi.fn(async () => db.avvio),
  segnaAvvioFatto: vi.fn(async (id) => { db.segnati.push(id) }),
  salvaClasse: vi.fn(async (r) => ({ id: 'k-nuova', ...r })),
  leggiLezioni: vi.fn(async (c, dal, al) => { db.lette.push([dal, al]); return { disponibile: true, lezioni: db.lezioni } }),
  leggiAtletiCentro: vi.fn(async () => { db.atletiLetti++; return { disponibile: true, atleti: db.atleti } }),
  leggiWorkoutLezione: vi.fn(async () => null),
  leggiPresenze: vi.fn(async () => ({ fatti: new Set(), conRiga: new Set() })),
  segnaPresenza: vi.fn(async () => 'ok'),
  leggiPrenotati: vi.fn(async () => []),
  workoutDaScegliere: vi.fn(async () => [{ id: 'w9', title: 'Murph', sections: { category: 'Hyrox' } }]),
  assegna: (...a) => db.assegna(...a),
  aggiornaLezione: vi.fn(async () => {}),
}))
vi.mock('../../../lib/alert', () => ({ mostraErrore: () => {}, mostraSuccesso: () => {} }))
vi.mock('../../../lib/aptica', () => ({ vibraScelta: () => {}, battito: () => {}, vibraErrore: () => {}, vibraSuccesso: () => {} }))

const HomeCentro = (await import('../HomeCentro')).default

function Dove() { const l = useLocation(); return <p>pagina {l.pathname}{l.search}</p> }

const L = (id, data, ora, extra = {}) => ({
  id, classe_id: 'k1', data, ora, durata_min: 60, posti: 12, prenotati: 0,
  annullata: false, spostata: false, workout: null, ...extra,
})

const monta = (ruolo = 'titolare') => render(
  <MemoryRouter initialEntries={['/']}>
    <Routes>
      <Route path="/" element={<HomeCentro centro={{ id: 'c1', nome: 'FitCross', ruolo }} />} />
      <Route path="/centro/:id" element={<Dove />} />
      <Route path="/create" element={<Dove />} />
    </Routes>
  </MemoryRouter>,
)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-09T15:00:00+01:00'))
  db.lezioni = [
    L('l-07', '2026-12-09', '07:00:00', { prenotati: 5, workout: { id: 'w0', title: 'Fran', categoria: 'Hyrox' } }),
    L('l-18', '2026-12-09', '18:30:00', { prenotati: 3, workout: { id: 'w1', title: 'Engine', categoria: 'Hyrox' } }),
    L('l-19', '2026-12-09', '19:30:00', { classe_id: 'k2' }),
    L('l-dom', '2026-12-10', '07:00:00'),
  ]
  db.atleti = [{ stato: 'scaduto', scadenza: '2026-12-07' }, { stato: 'attivo', scadenza: '2027-02-01' }]
  db.lette = []
  db.atletiLetti = 0
  db.classi = [{ id: 'k1', nome: 'WOD' }, { id: 'k2', nome: 'Hyrox' }]
  db.assegna = vi.fn(async (ids) => ids.length)
})
afterEach(() => vi.useRealTimers())

describe('HomeCentro', () => {
  it('legge da oggi a sei giorni dopo e mostra il riepilogo di oggi', async () => {
    monta()
    expect(await screen.findByText('Oggi · 3 lezioni · 8 prenotati')).toBeInTheDocument()
    expect(db.lette[0]).toEqual(['2026-12-09', '2026-12-15'])
  })

  it('al titolare: quattro scorciatoie e le due voci di «Da fare»', async () => {
    monta()
    await screen.findByText('2 lezioni senza workout nei prossimi 7 giorni')
    expect(screen.getByText('1 abbonamento scaduto o in scadenza')).toBeInTheDocument()
    for (const n of ['Settimana', 'Classi', 'Atleti', 'Coach']) expect(screen.getByRole('button', { name: n })).toBeInTheDocument()
  })

  it('al coach: niente scorciatoia Coach, niente abbonamenti e nessuna lettura degli atleti', async () => {
    monta('coach')
    await screen.findByText('2 lezioni senza workout nei prossimi 7 giorni')
    expect(screen.queryByRole('button', { name: 'Coach' })).toBeNull()
    expect(screen.queryByText(/abbonament/)).toBeNull()
    expect(db.atletiLetti).toBe(0)
  })

  it('il carosello parte dalla prossima lezione, non da quella già fatta', async () => {
    monta()
    const carosello = await screen.findByRole('list', { name: 'Lezioni di oggi' })
    const ore = within(carosello).getAllByRole('listitem').map(li => li.querySelector('[data-ora]').textContent)
    expect(ore).toEqual(['18:30', '19:30', '07:00'])
  })

  it('un tocco su una lezione apre il suo foglio', async () => {
    monta()
    const carosello = await screen.findByRole('list', { name: 'Lezioni di oggi' })
    fireEvent.click(within(carosello).getAllByRole('button')[1])
    expect(await screen.findByText('Hyrox · 19:30')).toBeInTheDocument()
  })

  it('dopo un\'assegnazione rilegge le lezioni', async () => {
    db.lezioni = [L('l-19', '2026-12-09', '19:30:00')]
    monta()
    fireEvent.click(await screen.findByRole('button', { name: 'WOD 19:30' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Scegli workout' }))
    fireEvent.click(await screen.findByText('Murph'))
    await waitFor(() => expect(db.assegna).toHaveBeenCalledWith(['l-19'], 'w9'))
    await waitFor(() => expect(db.lette.length).toBe(2))
  })

  it('«Assegna» porta alla settimana, una scorciatoia alla sua scheda', async () => {
    monta()
    fireEvent.click(await screen.findByRole('button', { name: 'Assegna' }))
    expect(await screen.findByText('pagina /centro/c1?scheda=settimana')).toBeInTheDocument()
  })

  it('una lezione cominciata da poco è «In corso», non «Fatta»', async () => {
    vi.setSystemTime(new Date('2026-12-09T18:45:00+01:00'))
    monta()
    const carosello = await screen.findByRole('list', { name: 'Lezioni di oggi' })
    const card = within(carosello).getByRole('button', { name: 'WOD 18:30' })
    expect(within(card).getByText('In corso')).toBeInTheDocument()
    expect(within(carosello).getByRole('button', { name: 'WOD 07:00' })).toHaveTextContent('Fatta')
  })

  it('con la Home aperta il tempo avanza: la lezione delle 18:30 passa «In corso»', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(new Date('2026-12-09T18:29:30+01:00'))
    monta()
    const carosello = await screen.findByRole('list', { name: 'Lezioni di oggi' })
    expect(within(within(carosello).getByRole('button', { name: 'WOD 18:30' })).queryByText('In corso')).toBeNull()
    await act(async () => { vi.advanceTimersByTime(60 * 1000) })
    expect(within(within(carosello).getByRole('button', { name: 'WOD 18:30' })).getByText('In corso')).toBeInTheDocument()
  })

  it('«Crea nuovo» dalla Home apre il builder con da=home', async () => {
    db.lezioni = [L('l-19', '2026-12-09', '19:30:00')]
    monta()
    fireEvent.click(await screen.findByRole('button', { name: 'WOD 19:30' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Scegli workout' }))
    fireEvent.click(await screen.findByRole('button', { name: /Crea nuovo/ }))
    expect(await screen.findByText('pagina /create?centro=c1&lezioni=l-19&date=2026-12-09&da=home')).toBeInTheDocument()
  })

  it('con un prenotato solo scrive «1 prenotato», e non conta le annullate', async () => {
    db.lezioni = [L('l-18', '2026-12-09', '18:30:00', { prenotati: 1 }), L('l-19', '2026-12-09', '19:30:00', { annullata: true })]
    monta()
    expect(await screen.findByText('Oggi · 1 lezione · 1 prenotato')).toBeInTheDocument()
  })

  it('senza lezioni oggi lo dice', async () => {
    db.lezioni = []
    monta()
    expect(await screen.findByText('Oggi niente lezioni.')).toBeInTheDocument()
    expect(screen.getByText('Domani niente lezioni.')).toBeInTheDocument()
  })
})

// 12/12/2026: una lezione singola creata da un altro telefono arriva col tempo
// reale con una classe che qui non si conosce: si rileggono le classi, una volta.
describe('HomeCentro, classi nuove', () => {
  it('una lezione di una classe sconosciuta fa rileggere le classi una volta, e prende il nome', async () => {
    const { leggiClassi } = await import('../../../lib/centroDb')
    leggiClassi.mockClear()
    monta()
    await screen.findAllByText('WOD')
    await waitFor(() => expect(leggiClassi).toHaveBeenCalledTimes(1))
    db.lezioni = [...db.lezioni, L('l-sing', '2026-12-09', '20:30:00', { classe_id: 'k-sing' })]
    db.classi = [...db.classi, { id: 'k-sing', nome: 'Open gym', singola: true }]
    await act(async () => { vivo.rileggi() })
    await waitFor(() => expect(leggiClassi).toHaveBeenCalledTimes(2))
    expect((await screen.findAllByText('Open gym')).length).toBeGreaterThan(0)
    // Riletta di nuovo: tutte note, niente altre letture delle classi.
    await act(async () => { vivo.rileggi() })
    expect(leggiClassi).toHaveBeenCalledTimes(2)
  })

  it('una classe che non si riesce a leggere: una rilettura sola, niente giro', async () => {
    const { leggiClassi } = await import('../../../lib/centroDb')
    leggiClassi.mockClear()
    db.lezioni = [...db.lezioni, L('l-sing', '2026-12-09', '20:30:00', { classe_id: 'k-sparita' })]
    monta()
    await waitFor(() => expect(leggiClassi).toHaveBeenCalledTimes(2))
    await act(async () => { vivo.rileggi() })
    await act(async () => { vivo.rileggi() })
    expect(leggiClassi).toHaveBeenCalledTimes(2)
  })
})

// L'avvio guidato alla prima apertura del box (11/12/2026): sul telefono la
// Home del box, su computer la parte «Oggi» (inPagina). Un box diverso per
// prova: chi chiude la procedura la ricorda per tutta la sessione.
describe('HomeCentro — avvio guidato', () => {
  // Foglio con uscita animata: sotto il carico della suite intera il secondo
  // di attesa di default non basta.
  const ATTESA = { timeout: 4000 }
  const montaBox = (id, { ruolo = 'titolare', ...altro } = {}) => render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<><HomeCentro centro={{ id, nome: 'Box Nuovo', ruolo }} {...altro} /><Dove /></>} />
        <Route path="/centro/:id" element={<Dove />} />
      </Routes>
    </MemoryRouter>,
  )
  beforeEach(() => {
    db.classi = []
    db.lezioni = []
    db.classiLette = 0
    db.segnati = []
    db.avvio = { disponibile: true, fatto: false }
  })
  afterEach(() => { db.avvio = { disponibile: true, fatto: true } })

  it('il titolare sul telefono: la domanda; «Vai alla settimana» porta alla settimana del box', async () => {
    montaBox('h1')
    expect(await screen.findByText('Hai un orario fisso?', {}, ATTESA)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'No, cambia ogni settimana' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vai alla settimana' }))
    expect(await screen.findByText('pagina /centro/h1?scheda=settimana', {}, ATTESA)).toBeInTheDocument()
    expect(db.segnati).toEqual(['h1'])
  })

  it('«Salta per ora» resta sulla Home e rilegge le classi', async () => {
    montaBox('h2')
    fireEvent.click(await screen.findByRole('button', { name: 'Salta per ora' }, ATTESA))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), ATTESA)
    expect(db.segnati).toEqual(['h2'])
    expect(screen.getByText('pagina /')).toBeInTheDocument()
    expect(db.classiLette).toBeGreaterThan(1)
  })

  it('un coach del box no', async () => {
    montaBox('h3', { ruolo: 'coach' })
    await screen.findByText('pagina /', {}, ATTESA)
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    expect(screen.queryByText('Hai un orario fisso?')).toBeNull()
  })

  it('su computer (inPagina): «Vai alla settimana» resta lì e avvisa la settimana sotto', async () => {
    const onScritto = vi.fn()
    montaBox('h4', { inPagina: true, laterale: true, onScritto })
    fireEvent.click(await screen.findByRole('button', { name: 'No, cambia ogni settimana' }, ATTESA))
    fireEvent.click(screen.getByRole('button', { name: 'Vai alla settimana' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), ATTESA)
    expect(screen.getByText('pagina /')).toBeInTheDocument()
    expect(onScritto).toHaveBeenCalled()
  })

  // L'admin entra nei box altrui «da titolare» (ruolo di ripiego): chi monta
  // dice con `avvioGuidato` se la procedura è sua. Senza, come prima.
  it('con avvioGuidato falso no, anche da «titolare»: chiuderla la segnerebbe fatta al proprietario', async () => {
    montaBox('h5', { avvioGuidato: false, inPagina: true, laterale: true })
    await screen.findByText('pagina /', {}, ATTESA)
    await act(async () => { await new Promise(r => setTimeout(r, 0)) })
    expect(screen.queryByText('Hai un orario fisso?')).toBeNull()
    expect(db.segnati).toEqual([])
  })
})
