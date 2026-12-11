import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'

// La pagina del centro per titolare e coach (piano 2 del Centro).

const stato = await vi.hoisted(async () => ({ miei: null, centro: null, classi: [], lette: [], lezioni: [], classiLette: 0, avvio: { disponibile: true, fatto: true }, segnati: [], chiusure: [] }))
vi.mock('../../useMieiCentri', () => ({ useMieiCentri: () => stato.miei }))
// Il tempo reale ha il suo test (useLezioniDalVivo.test.jsx): qui niente websocket.
vi.mock('../../useLezioniDalVivo', () => ({ useLezioniDalVivo: () => {} }))
vi.mock('../../lib/centroDb', async (orig) => ({
  ...(await orig()),
  leggiCentro: vi.fn(async (id) => ({ disponibile: true, centro: stato.centro?.id === id ? stato.centro : null })),
  leggiClassi: vi.fn(async () => { stato.classiLette++; return { disponibile: true, classi: [...stato.classi] } }),
  salvaClasse: vi.fn(async (r) => r),
  leggiCoachCentro: vi.fn(async () => ({ disponibile: true, coach: [{ utente_id: 'u1', ruolo: 'titolare', nome: 'Marco', cognome: 'T', email: 'm@t.it' }] })),
  leggiLezioni: vi.fn(async (c, dal, al) => { stato.lette.push([dal, al]); return { disponibile: true, lezioni: [...stato.lezioni] } }),
  leggiChiusure: vi.fn(async () => ({ disponibile: true, chiusure: [...stato.chiusure] })),
  leggiAtletiCentro: vi.fn(async () => ({ disponibile: true, atleti: [] })),
  // Di norma la procedura guidata è già fatta: la provano i test «avvio guidato».
  leggiAvvioGuidato: vi.fn(async () => stato.avvio),
  segnaAvvioFatto: vi.fn(async (id) => { stato.segnati.push(id) }),
  // Come il database: la lezione singola nasce con una classe «singola» tutta sua.
  creaLezioneSingola: vi.fn(async ({ data, ora, nome, durata_min, posti }) => {
    stato.classi.push({ id: 'k-sing', nome, giorni: [], ora, durata_min, posti, attiva: true, singola: true })
    stato.lezioni.push({ id: 'l-sing', classe_id: 'k-sing', data, ora: `${ora}:00`, durata_min, posti, prenotati: 0, annullata: false, spostata: false, workout: null })
    return 'l-sing'
  }),
}))

const Centro = (await import('../Centro')).default
const ProgrammaCentro = (await import('../../components/centro/ProgrammaCentro')).default
const { leggiAvvioGuidato } = await import('../../lib/centroDb')

const monta = (percorso, role = 'coach') => montaPagina(
  <Routes>
    <Route path="/centro" element={<Centro />} />
    <Route path="/centro/:id" element={<Centro />} />
    <Route path="/libreria" element={<p>libreria</p>} />
  </Routes>,
  { role, percorso, rotta: '*' },
)

describe('Centro — ingresso', () => {
  beforeEach(() => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    stato.centro = { id: 'c1', nome: 'CrossFit Torino', titolare_id: 'altro' }
    stato.classi = []
  })

  it('il mio centro: la testata col suo nome', async () => {
    monta('/centro/c1')
    expect(await screen.findByRole('heading', { name: 'CrossFit Torino' })).toBeInTheDocument()
  })
  it('un centro non mio, da coach: torna alla Libreria (anche se il database lo mostrasse)', async () => {
    stato.centro = { id: 'c9', nome: 'Palestra Altra', titolare_id: 'x' }
    monta('/centro/c9')
    expect(await screen.findByText('libreria')).toBeInTheDocument()
  })
  it('l\'admin entra in ogni centro', async () => {
    stato.miei = []
    stato.centro = { id: 'c9', nome: 'Palestra Altra', titolare_id: 'x' }
    monta('/centro/c9', 'admin')
    expect(await screen.findByRole('heading', { name: 'Palestra Altra' })).toBeInTheDocument()
  })
  it('l\'admin su un centro che non esiste: Libreria', async () => {
    stato.miei = []
    monta('/centro/c9', 'admin')
    expect(await screen.findByText('libreria')).toBeInTheDocument()
  })
  it('mentre non si sa ancora quali centri: niente', () => {
    stato.miei = null
    const { container } = monta('/centro/c1')
    expect(container.textContent).toBe('')
  })
  it('/centro con un centro solo va dritto lì', async () => {
    monta('/centro')
    expect(await screen.findByRole('heading', { name: 'CrossFit Torino' })).toBeInTheDocument()
  })
  it('/centro con più centri: si sceglie', async () => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }, { id: 'c2', nome: 'Studio Due', ruolo: 'titolare' }]
    monta('/centro')
    expect(await screen.findByRole('button', { name: /Studio Due/ })).toBeInTheDocument()
  })
  it('/centro senza centri: Libreria', async () => {
    stato.miei = []
    monta('/centro')
    expect(await screen.findByText('libreria')).toBeInTheDocument()
  })
})

describe('Centro — Classi', () => {
  beforeEach(() => {
    stato.chiusure = []
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    stato.centro = { id: 'c1', nome: 'CrossFit Torino', titolare_id: 'altro' }
    stato.classi = [
      { id: 'k0', nome: 'Yoga', giorni: [6], ora: '09:00:00', durata_min: 60, posti: 10, attiva: false },
      { id: 'k1', nome: 'WOD', giorni: [1, 2, 3, 4, 5], ora: '07:00:00', durata_min: 60, posti: 12, attiva: true },
      { id: 'k2', nome: 'Hyrox', giorni: [2, 4], ora: '19:30:00', durata_min: 75, posti: 8, attiva: true },
    ]
  })

  it('le attive prima, le disattivate in fondo con «Riattiva»', async () => {
    monta('/centro/c1?scheda=classi')
    const righe = await screen.findAllByTestId('riga-classe')
    expect(righe.map(r => within(r).getByRole('heading').textContent)).toEqual(['WOD', 'Hyrox', 'Yoga'])
    expect(within(righe[0]).getByText('Lun–Ven · 07:00 · 60 min · 12 posti')).toBeInTheDocument()
    expect(within(righe[2]).getByRole('button', { name: 'Riattiva' })).toBeInTheDocument()
    expect(within(righe[0]).queryByRole('button', { name: 'Riattiva' })).toBeNull()
  })
  // 12/12/2026: la lezione singola ha una classe tutta sua, che qui non si vede.
  it('le classi delle lezioni singole non sono nella lista', async () => {
    stato.classi.push({ id: 'k9', nome: 'Open gym di Natale', giorni: [], ora: '10:00:00', durata_min: 90, posti: 20, attiva: true, singola: true })
    monta('/centro/c1?scheda=classi')
    const righe = await screen.findAllByTestId('riga-classe')
    expect(righe.map(r => within(r).getByRole('heading').textContent)).toEqual(['WOD', 'Hyrox', 'Yoga'])
    expect(screen.queryByText('Open gym di Natale')).toBeNull()
  })
  it('«Nuova classe» apre il foglio', async () => {
    monta('/centro/c1?scheda=classi')
    await userEvent.click(await screen.findByRole('button', { name: 'Nuova classe' }))
    expect(screen.getByRole('dialog', { name: 'Nuova classe' })).toBeInTheDocument()
  })
  // Il «+» del giorno (11/12/2026): Classi dice dove si aggiungono le lezioni di un giorno solo.
  it('sotto «Nuova classe» la riga che rimanda al + del calendario', async () => {
    monta('/centro/c1?scheda=classi')
    expect(await screen.findByText('Le lezioni di un giorno solo le aggiungi dal calendario, col +.')).toBeInTheDocument()
  })
  it('database vecchio (chiusure non disponibili): la riga non c\'è', async () => {
    const { leggiChiusure } = await import('../../lib/centroDb')
    leggiChiusure.mockImplementation(async () => ({ disponibile: false, chiusure: [] }))
    try {
      monta('/centro/c1?scheda=classi')
      await screen.findAllByTestId('riga-classe')
      await vi.waitFor(() => expect(leggiChiusure).toHaveBeenCalled())
      await new Promise(r => setTimeout(r, 0))
      expect(screen.queryByText(/Le lezioni di un giorno solo/)).toBeNull()
    } finally {
      leggiChiusure.mockImplementation(async () => ({ disponibile: true, chiusure: [...stato.chiusure] }))
    }
  })
  // Le chiusure si cambiano anche dalla settimana: tornando a Classi il conto
  // si rilegge, non resta quello dell'apertura della pagina.
  it('«Chiusure»: il conto si rilegge tornando a Classi', async () => {
    monta('/centro/c1?scheda=classi')
    expect(await within(await screen.findByTestId('riga-chiusure')).findByText('Nessuna in programma')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Settimana' }))
    stato.chiusure = [{ id: 'x1', data: '2099-01-05', classe_id: null, nota: null }]
    await userEvent.click(screen.getByRole('button', { name: 'Classi' }))
    expect(await within(await screen.findByTestId('riga-chiusure')).findByText('1 in programma')).toBeInTheDocument()
  })

  it('il coach non ha la scheda Coach, il titolare sì', async () => {
    monta('/centro/c1')
    expect(await screen.findByRole('button', { name: 'Classi' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Coach' })).toBeNull()
  })
  it('il titolare ha anche la scheda Coach', async () => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'titolare' }]
    monta('/centro/c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Coach' }))
    expect(await screen.findByLabelText('Email del coach')).toBeInTheDocument()
    expect(await screen.findByText('Tu')).toBeInTheDocument()
  })
})

describe('Centro — Settimana', () => {
  it('di partenza la settimana del giorno chiesto nel link', async () => {
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    stato.centro = { id: 'c1', nome: 'CrossFit Torino', titolare_id: 'altro' }
    stato.lette = []
    monta('/centro/c1?giorno=2026-12-10')
    await vi.waitFor(() => expect(stato.lette[0]).toEqual(['2026-12-07', '2026-12-13']))
    expect(await screen.findByRole('button', { name: 'Seleziona' })).toBeInTheDocument()
  })
})

// 12/12/2026: la lezione singola ha una classe nuova; senza rileggere le classi
// la settimana la chiamerebbe «Lezione».
describe('Centro — lezione singola', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T09:30:00+01:00'))
    stato.miei = [{ id: 'c1', nome: 'CrossFit Torino', ruolo: 'coach' }]
    stato.centro = { id: 'c1', nome: 'CrossFit Torino', titolare_id: 'altro' }
    stato.classi = [{ id: 'k1', nome: 'WOD', giorni: [1], ora: '07:00:00', durata_min: 60, posti: 12, attiva: true }]
    stato.lezioni = []
    stato.classiLette = 0
  })
  afterEach(() => vi.useRealTimers())

  it('aggiunta dalla settimana, la lezione porta il suo nome', async () => {
    monta('/centro/c1?giorno=2026-12-10')
    await userEvent.click(await screen.findByRole('button', { name: 'Aggiungi lezione, ven 11 dic' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Open gym')
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi la lezione' }))
    const riga = await screen.findByTestId('lezione-l-sing')
    await vi.waitFor(() => expect(within(riga).getByText('Open gym')).toBeInTheDocument())
    expect(stato.classiLette).toBe(2)
    // La lista Classi resta l'orario fisso.
    await userEvent.click(screen.getByRole('button', { name: 'Classi' }))
    const righe = await screen.findAllByTestId('riga-classe')
    expect(righe.map(r => within(r).getByRole('heading').textContent)).toEqual(['WOD'])
  })
})

// L'avvio guidato alla prima apertura del box (11/12/2026). Un box diverso per
// prova: chi chiude la procedura la ricorda per tutta la sessione.
describe('Centro — avvio guidato', () => {
  // Pagina pesante e foglio con uscita animata: sotto il carico della suite
  // intera il secondo di attesa di default non basta.
  const ATTESA = { timeout: 4000 }
  const box = (id, ruolo) => {
    stato.miei = [{ id, nome: 'Box Nuovo', ruolo }]
    stato.centro = { id, nome: 'Box Nuovo', titolare_id: 'u1' }
  }
  beforeEach(() => {
    stato.classi = []
    stato.lezioni = []
    stato.classiLette = 0
    stato.segnati = []
    stato.avvio = { disponibile: true, fatto: false }
  })
  afterEach(() => { stato.avvio = { disponibile: true, fatto: true } })

  it('il titolare di un box senza classi: la domanda; «No» porta alla settimana', async () => {
    box('c5', 'titolare')
    monta('/centro/c5?scheda=classi')
    expect(await screen.findByText('Hai un orario fisso?', {}, ATTESA)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'No, cambia ogni settimana' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vai alla settimana' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), ATTESA)
    expect(stato.segnati).toEqual(['c5'])
    // Il cambio di scheda passa dall'URL, che React Router aggiorna in una
    // transizione: può arrivare un giro dopo la chiusura del foglio.
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Settimana' })).toHaveAttribute('aria-pressed', 'true'), ATTESA)
    // Le classi si rileggono all'uscita.
    expect(stato.classiLette).toBeGreaterThan(1)
  })

  it('un coach del box non la vede, e nemmeno il bottone in Classi', async () => {
    box('c6', 'coach')
    monta('/centro/c6?scheda=classi')
    expect(await screen.findByText(/Nessuna classe/, {}, ATTESA)).toBeInTheDocument()
    expect(screen.queryByText('Hai un orario fisso?')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Procedura guidata' })).toBeNull()
  })

  it('già fatta: Classi vuota ha «Procedura guidata», che la riapre', async () => {
    stato.avvio = { disponibile: true, fatto: true }
    box('c7', 'titolare')
    monta('/centro/c7?scheda=classi')
    await userEvent.click(await screen.findByRole('button', { name: 'Procedura guidata' }, ATTESA))
    expect(await screen.findByText('Hai un orario fisso?', {}, ATTESA)).toBeInTheDocument()
  })

  // Database vecchio: il ramo «No» della procedura porta ad «Aggiungi lezione»,
  // che lì non c'è. Niente bottone.
  it('database vecchio: Classi vuota non ha «Procedura guidata»', async () => {
    stato.avvio = { disponibile: false, fatto: false }
    box('c12', 'titolare')
    monta('/centro/c12?scheda=classi')
    expect(await screen.findByText(/Nessuna classe/, {}, ATTESA)).toBeInTheDocument()
    await vi.waitFor(() => expect(leggiAvvioGuidato).toHaveBeenCalledWith('c12'), ATTESA)
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByRole('button', { name: 'Procedura guidata' })).toBeNull()
    expect(screen.queryByText('Hai un orario fisso?')).toBeNull()
  })

  // L'admin entra in ogni box «da titolare»: la procedura però è del titolare
  // vero, e chiuderla la segnerebbe fatta anche per lui.
  it('l\'admin in un box non suo non la vede', async () => {
    stato.miei = []
    stato.centro = { id: 'c9', nome: 'Palestra Altra', titolare_id: 'x' }
    monta('/centro/c9?scheda=classi', 'admin')
    expect(await screen.findByText(/Nessuna classe/, {}, ATTESA)).toBeInTheDocument()
    await new Promise(r => setTimeout(r, 0))
    expect(screen.queryByText('Hai un orario fisso?')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Procedura guidata' })).toBeNull()
  })

  // Su computer la scheda «Programma» monta ProgrammaCentro → HomeCentro con
  // `ruolo` dato dalla pagina: per l'admin in un box altrui è 'titolare' di
  // ripiego, e solo `avvioGuidato` (il titolare VERO) tiene chiusa la procedura.
  describe('su computer', () => {
    const originale = window.matchMedia
    beforeEach(() => {
      window.matchMedia = vi.fn((q) => ({ matches: /min-width/.test(q), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    })
    afterEach(() => { window.matchMedia = originale })

    it('l\'admin in un box non suo: il «Programma» non apre la procedura e non la segna fatta', async () => {
      leggiAvvioGuidato.mockClear()
      stato.lette = []
      stato.centro = { id: 'c10', nome: 'Palestra Altra', titolare_id: 'x' }
      montaPagina(
        <ProgrammaCentro centro={stato.centro} ruolo="titolare" avvioGuidato={false} classi={[]} onClassiMancanti={() => {}} />,
        { role: 'admin' },
      )
      expect(await screen.findByText('Da programmare', {}, ATTESA)).toBeInTheDocument()
      // Montata la parte «Oggi» (HomeCentro) e la settimana, la lettura della
      // procedura sarebbe già partita: non deve nemmeno partire.
      await vi.waitFor(() => expect(stato.lette.length).toBeGreaterThan(1), ATTESA)
      await new Promise(r => setTimeout(r, 50))
      expect(leggiAvvioGuidato).not.toHaveBeenCalled()
      expect(screen.queryByText('Hai un orario fisso?')).toBeNull()
      expect(stato.segnati).toEqual([])
    })

    it('l\'admin che apre la pagina di un box non suo: alla Home, senza procedura', async () => {
      stato.miei = []
      stato.centro = { id: 'c11', nome: 'Palestra Altra', titolare_id: 'x' }
      montaPagina(
        <Routes>
          <Route path="/" element={<p>home</p>} />
          <Route path="/centro/:id" element={<Centro />} />
        </Routes>,
        { role: 'admin', percorso: '/centro/c11', rotta: '*' },
      )
      expect(await screen.findByText('home', {}, ATTESA)).toBeInTheDocument()
      await new Promise(r => setTimeout(r, 0))
      expect(screen.queryByText('Hai un orario fisso?')).toBeNull()
      expect(stato.segnati).toEqual([])
    })
  })

  it('con un orario fisso già fatto, niente procedura né bottone', async () => {
    box('c8', 'titolare')
    stato.classi = [{ id: 'k1', nome: 'WOD', giorni: [1], ora: '07:00:00', durata_min: 60, posti: 12, attiva: true }]
    monta('/centro/c8?scheda=classi')
    expect(await screen.findAllByTestId('riga-classe', {}, ATTESA)).toHaveLength(1)
    expect(screen.queryByText('Hai un orario fisso?')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Procedura guidata' })).toBeNull()
  })
})
