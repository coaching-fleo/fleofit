import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'
import { DEPOSITO_SCHELETRO } from '../../lib/scheletri'
import { guidaVista, segnaGuidaVista } from '../../lib/guidaScheletri'

// Perché questi test esistono
// ────────────────────────────
// La guida è il primo scheletro del coach: quattro schermate, una cosa per
// volta. Le cose che non devono sfuggire: non si va avanti senza nome né
// senza giorni; i giorni non scelti sono riposo; tornando dal builder si
// riapre sulla settimana; una seduta vuota non passa; «Lo faccio dopo» e
// «Assegna ora» salvano UNO scheletro di sette giorni; «Salta per ora» non
// scrive niente ma non la fa ripartire. E da sola si apre solo a chi serve.

const db = await vi.hoisted(async () => ({ righe: [], disponibile: true, errore: null, salvati: [], centri: [], centriErrore: null }))
vi.mock('../../lib/scheletriDb', () => ({
  elencoScheletri: vi.fn(async () => ({ disponibile: db.disponibile, scheletri: db.disponibile ? [...db.righe] : [] })),
  salvaScheletro: vi.fn(async ({ coach, nome, giorni }) => {
    if (db.errore) throw db.errore
    const riga = { id: `sk-${db.salvati.length + 1}`, coach, nome, giorni }
    db.salvati.push(riga)
    return riga
  }),
}))
vi.mock('../../lib/modelliBloccoDb', () => ({ elencoModelli: vi.fn(async () => []) }))
vi.mock('../../lib/centroDb', () => ({
  leggiMieiCentri: vi.fn(async () => {
    if (db.centriErrore) throw db.centriErrore
    return { disponibile: true, centri: db.centri }
  }),
}))
vi.mock('../../lib/alert', () => ({ mostraErrore: vi.fn(), mostraSuccesso: vi.fn() }))

const scheletriDb = await import('../../lib/scheletriDb')
const alert = await import('../../lib/alert')
const { gestisciIndietro } = await import('../../lib/indietroAndroid')
const { default: GuidaScheletriPagina } = await import('../scheletri/GuidaScheletri')

function Posizione() {
  const l = useLocation()
  return <p data-testid="posizione">{l.pathname + l.search}</p>
}

const monta = (percorso = '/scheletri/nuovo', role = 'coach') => montaPagina(
  <Routes>
    <Route path="/scheletri/nuovo" element={<GuidaScheletriPagina />} />
    <Route path="/" element={<><p>home</p><GuidaScheletriPagina automatica /></>} />
    <Route path="/calendar" element={<><p>calendario</p><GuidaScheletriPagina automatica /></>} />
    <Route path="*" element={<Posizione />} />
  </Routes>,
  { role, percorso, rotta: '*' },
)

const avanti = () => screen.getByRole('button', { name: 'Avanti' })
const corsa = { type: 'run', duration: '30 min', pace: 'Z2' }
const sedutaPiena = (data) => ({ data, nome: 'Lento', sections: { intensity: '5', category: 'Running', steps: [corsa] }, coachNotes: '' })
const bozzaAlPasso = (passo, extra = {}) => DEPOSITO_SCHELETRO.salva('nuovo', {
  id: 'nuovo', nome: 'Corsa 3 giorni', creata: '2026-12-16T10:00:00.000Z',
  voci: [sedutaPiena('g0-0')], discipline: ['Running'], giorniScelti: [0, 2, 4], passo, ...extra,
})

beforeEach(() => {
  db.righe = []
  db.disponibile = true
  db.errore = null
  db.salvati = []
  db.centri = []
  db.centriErrore = null
  globalThis.localStorage.clear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('la guida, schermata per schermata', () => {
  it('«Avanti» è spento senza nome, e senza giorni', async () => {
    monta()
    expect(await screen.findByRole('heading', { name: 'Come lo chiami?' })).toBeInTheDocument()
    expect(avanti()).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'Nome della settimana' }), 'Corsa 3 giorni')
    await userEvent.click(screen.getByRole('button', { name: 'Corsa' }))
    expect(screen.getByRole('button', { name: 'Corsa' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(avanti())

    expect(await screen.findByRole('heading', { name: 'Quali giorni ti alleni?' })).toBeInTheDocument()
    expect(avanti()).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Lunedì' }))
    expect(avanti()).toBeEnabled()
    // Tutto sta nella bozza: tornando dal builder la guida sa dov'era.
    expect(DEPOSITO_SCHELETRO.leggi('nuovo')).toMatchObject({
      id: 'nuovo', nome: 'Corsa 3 giorni', discipline: ['Running'], giorniScelti: [0], passo: 2, voci: [],
    })
  })

  it('ai giorni non scelti la settimana dice «Riposo», e lì non si aggiunge', async () => {
    monta()
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nome della settimana' }), 'Tre giorni')
    await userEvent.click(avanti())
    for (const g of ['Lunedì', 'Mercoledì', 'Venerdì']) await userEvent.click(await screen.findByRole('button', { name: g }))
    await userEvent.click(avanti())

    expect(await screen.findByRole('heading', { name: 'Riempi ogni giorno' })).toBeInTheDocument()
    const martedi = screen.getByRole('region', { name: 'Martedì' })
    expect(martedi).toHaveTextContent('Riposo')
    expect(within(martedi).queryByRole('button', { name: /Aggiungi seduta/ })).toBeNull()
    const lunedi = screen.getByRole('region', { name: 'Lunedì' })
    expect(lunedi).not.toHaveTextContent('Riposo')
    expect(within(lunedi).getByRole('button', { name: /Aggiungi seduta/ })).toBeInTheDocument()
  })

  it('«Aggiungi seduta» propone le discipline scelte e apre il builder sulla bozza «nuovo»', async () => {
    bozzaAlPasso(3, { voci: [], discipline: ['Gym'] })
    monta()
    const venerdi = await screen.findByRole('region', { name: 'Venerdì' })
    await userEvent.click(within(venerdi).getByRole('button', { name: /Aggiungi seduta/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Aggiungi seduta' })
    const categorie = within(foglio).getAllByRole('button').filter(b => b.hasAttribute('data-proposta'))
    expect(categorie.map(b => b.textContent)).toEqual([expect.stringContaining('Gym')])
    await userEvent.click(within(foglio).getByRole('button', { name: /Gym/ }))
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/create?bozza_scheletro=nuovo&voce=0'))
    const bozza = DEPOSITO_SCHELETRO.leggi('nuovo')
    expect(bozza.voci[0]).toMatchObject({ data: 'g4-0', sections: { category: 'Gym', gym: [] } })
    expect(bozza.passo).toBe(3)
  })

  // «Parti da una settimana salvata» (18/12/2026): un bottone sopra la
  // settimana, NON una voce del foglio di un giorno; riempie tutti i giorni.
  it('«Parti da una settimana salvata» copia le sue sedute, anche sopra quelle già messe (con «Annulla»)', async () => {
    db.righe = [{ id: 'sk-9', nome: 'Base corsa', giorni: [
      { sedute: [] }, { sedute: [{ nome: 'Ripetute', sections: { intensity: '7', category: 'Running', steps: [corsa] } }] },
      { sedute: [] }, { sedute: [{ nome: 'Lungo', sections: { intensity: '5', category: 'Running', steps: [corsa] } }] },
      { sedute: [] }, { sedute: [] }, { sedute: [] },
    ] }]
    bozzaAlPasso(3, { giorniScelti: [0, 1, 3, 4] })
    monta()
    await screen.findByRole('region', { name: 'Venerdì' })
    // Il foglio di un giorno non ce l'ha.
    await userEvent.click(within(screen.getByRole('region', { name: 'Venerdì' })).getByRole('button', { name: /Aggiungi seduta/ }))
    const delGiorno = await screen.findByRole('dialog', { name: 'Aggiungi seduta' })
    expect(within(delGiorno).queryByRole('button', { name: /settimana salvata/ })).toBeNull()
    await userEvent.click(within(delGiorno).getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Aggiungi seduta' })).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: /Parti da una settimana salvata/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Da una settimana salvata' })
    await userEvent.click(await within(foglio).findByText('Base corsa'))
    // C'era già «Lento» il lunedì: dal 20/12/2026 non si chiede più, si sostituisce
    // subito e l'avviso offre «Annulla» (qui senza host: l'avviso non si vede).
    await waitFor(() => expect(screen.getByRole('region', { name: 'Martedì' })).toHaveTextContent('Ripetute'))
    expect(screen.getByRole('region', { name: 'Giovedì' })).toHaveTextContent('Lungo')
    expect(screen.getByRole('region', { name: 'Lunedì' })).not.toHaveTextContent('Lento')
    const bozza = DEPOSITO_SCHELETRO.leggi('nuovo')
    expect(bozza.voci.map(v => v.data)).toEqual(['g1-0', 'g3-0'])
    expect(bozza.giorniScelti).toEqual([1, 3])
    expect(bozza.nome).toBe('Corsa 3 giorni')
  })

  it('tornando dal builder (bozza al passo 3) si riapre sulla settimana', async () => {
    bozzaAlPasso(3)
    monta()
    expect(await screen.findByRole('heading', { name: 'Riempi ogni giorno' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Lunedì' })).toHaveTextContent('Lento')
  })

  it('una settimana salvata con più giorni di quelli scelti: prima avvisa, e dice quali', async () => {
    const lento = { nome: 'Lento', sections: { intensity: '5', category: 'Running', steps: [corsa] } }
    db.righe = [{ id: 'sk-6', nome: 'Sei giorni', giorni: [
      { sedute: [lento] }, { sedute: [lento] }, { sedute: [lento] }, { sedute: [lento] }, { sedute: [lento] }, { sedute: [lento] }, { sedute: [] },
    ] }]
    bozzaAlPasso(3, { voci: [], giorniScelti: [0, 3] })
    monta()
    await userEvent.click(await screen.findByRole('button', { name: /Parti da una settimana salvata/ }))
    await userEvent.click(await within(await screen.findByRole('dialog', { name: 'Da una settimana salvata' })).findByText('Sei giorni'))
    expect(await screen.findByText('Ci sono giorni in più')).toBeInTheDocument()
    expect(screen.getByText(/Hai scelto 2 giorni di allenamento, «Sei giorni» ne ha 6: si aggiungono martedì, mercoledì, venerdì, sabato\./)).toBeInTheDocument()
    expect(DEPOSITO_SCHELETRO.leggi('nuovo').voci).toHaveLength(0)
    await userEvent.click(screen.getByRole('button', { name: 'Carica lo stesso' }))
    await waitFor(() => expect(DEPOSITO_SCHELETRO.leggi('nuovo').voci).toHaveLength(6))
    expect(DEPOSITO_SCHELETRO.leggi('nuovo').giorniScelti).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('stessi giorni di quelli scelti e settimana vuota: carica senza chiedere', async () => {
    db.righe = [{ id: 'sk-2', nome: 'Due giorni', giorni: [
      { sedute: [{ nome: 'A', sections: { intensity: '5', category: 'Running', steps: [corsa] } }] }, { sedute: [] }, { sedute: [] },
      { sedute: [{ nome: 'B', sections: { intensity: '5', category: 'Running', steps: [corsa] } }] }, { sedute: [] }, { sedute: [] }, { sedute: [] },
    ] }]
    bozzaAlPasso(3, { voci: [], giorniScelti: [0, 3] })
    monta()
    await userEvent.click(await screen.findByRole('button', { name: /Parti da una settimana salvata/ }))
    await userEvent.click(await within(await screen.findByRole('dialog', { name: 'Da una settimana salvata' })).findByText('Due giorni'))
    await waitFor(() => expect(DEPOSITO_SCHELETRO.leggi('nuovo').voci).toHaveLength(2))
    expect(screen.queryByText('Ci sono giorni in più')).toBeNull()
  })

  it('«Avanti» in fondo alla settimana apre il riepilogo dall\'alto', async () => {
    const scorri = vi.spyOn(window.HTMLElement.prototype, 'scrollTo')
    bozzaAlPasso(3, { voci: [sedutaPiena('g0-0')], giorniScelti: [0] })
    monta()
    await screen.findByRole('heading', { name: 'Riempi ogni giorno' })
    scorri.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'Avanti' }))
    expect(await screen.findByRole('button', { name: 'Lo faccio dopo' })).toBeInTheDocument()
    expect(scorri).toHaveBeenCalledWith({ top: 0 })
  })

  // Sul telefono, a schede, i sette giorni non stavano in uno schermo e il fumetto del
  // tutorial copriva venerdì e sabato (21/12/2026): il riepilogo è una riga per giorno.
  it('il riepilogo è una riga per giorno, senza le schede del passo 3', async () => {
    bozzaAlPasso(4, { voci: [sedutaPiena('g0-0'), sedutaPiena('g4-0'), sedutaPiena('g4-1')], giorniScelti: [0, 4] })
    monta()
    const riepilogo = (await screen.findByRole('button', { name: 'Lo faccio dopo' })).closest('div.fixed').querySelector('[data-guida="settimana-riepilogo"]')
    const righe = within(riepilogo).getAllByRole('listitem')
    expect(righe).toHaveLength(7)
    expect(within(righe[0]).getByText('Lun')).toBeInTheDocument()
    expect(within(righe[4]).getAllByText('Lento')).toHaveLength(2)
    expect(righe[1]).toHaveTextContent('Riposo')
    expect(riepilogo.querySelectorAll('section')).toHaveLength(0)
  })

  it('una seduta vuota non lascia andare avanti', async () => {
    bozzaAlPasso(3, { voci: [sedutaPiena('g0-0'), { data: 'g2-0', nome: '', sections: { intensity: '5', category: 'Running', steps: [] }, coachNotes: '' }] })
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Avanti' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Completa o togli le sedute vuote.')
    expect(screen.getByRole('heading', { name: 'Riempi ogni giorno' })).toBeInTheDocument()
  })

  // Review UX del 21/12/2026: in Home la settimana appena salvata spariva.
  it('«Lo faccio dopo» salva lo scheletro con sette giorni e porta a Modelli → Settimane', async () => {
    bozzaAlPasso(3)
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Avanti' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Lo faccio dopo' }))
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/modelli?tipo=settimana'))
    expect(scheletriDb.salvaScheletro).toHaveBeenCalledTimes(1)
    const arg = scheletriDb.salvaScheletro.mock.calls[0][0]
    expect(arg.coach).toBe('u1')
    expect(arg.nome).toBe('Corsa 3 giorni')
    expect(arg.giorni).toHaveLength(7)
    expect(arg.giorni[0].sedute).toHaveLength(1)
    expect(arg.giorni[1].sedute).toHaveLength(0)
    expect(DEPOSITO_SCHELETRO.leggi('nuovo')).toBeNull()
  })

  it('«Assegna ora» salva e porta alla riproposta dello scheletro nuovo', async () => {
    bozzaAlPasso(4)
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Assegna ora' }))
    await waitFor(() => expect(screen.getByTestId('posizione')).toHaveTextContent('/scheletri/sk-1/riproponi'))
    expect(scheletriDb.salvaScheletro).toHaveBeenCalledTimes(1)
  })

  it('il salvataggio che non va resta sul riepilogo, con la bozza', async () => {
    db.errore = new Error('rete')
    bozzaAlPasso(4)
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Lo faccio dopo' }))
    await waitFor(() => expect(scheletriDb.salvaScheletro).toHaveBeenCalled())
    expect(screen.getByRole('button', { name: 'Assegna ora' })).toBeEnabled()
    expect(DEPOSITO_SCHELETRO.leggi('nuovo')).not.toBeNull()
    expect(alert.mostraErrore).toHaveBeenCalledWith('Non sono riuscito a salvare la settimana. Controlla la connessione e riprova.')
  })

  it('«Salta per ora» non scrive niente, toglie la bozza e segna la guida vista', async () => {
    expect(guidaVista('u1')).toBe(false)
    monta()
    await userEvent.type(await screen.findByRole('textbox', { name: 'Nome della settimana' }), 'Prova')
    await userEvent.click(screen.getByRole('button', { name: 'Salta per ora' }))
    await waitFor(() => expect(screen.getByText('home')).toBeInTheDocument())
    expect(scheletriDb.salvaScheletro).not.toHaveBeenCalled()
    expect(DEPOSITO_SCHELETRO.leggi('nuovo')).toBeNull()
    expect(guidaVista('u1')).toBe(true)
  })

  it('con sedute già scritte, «Salta per ora» chiede prima', async () => {
    bozzaAlPasso(3)
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Salta per ora' }))
    const conferma = await screen.findByRole('dialog', { name: 'Lasciare la guida?' })
    await userEvent.click(within(conferma).getByRole('button', { name: 'Annulla' }))
    expect(DEPOSITO_SCHELETRO.leggi('nuovo')).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Riempi ogni giorno' })).toBeInTheDocument()
  })

  it('il tasto indietro di Android sulla settimana torna ai giorni, non toglie una seduta', async () => {
    bozzaAlPasso(3)
    monta()
    const titolo = await screen.findByRole('heading', { name: 'Riempi ogni giorno' })
    // La guida è un portale fuori da #root: il tasto indietro cerca lì come chiudersi.
    const radice = document.createElement('div')
    radice.id = 'root'
    document.body.appendChild(radice)
    document.elementFromPoint = () => titolo.closest('.fixed')
    try {
      const esito = gestisciIndietro({ puoTornare: true, torna: vi.fn(), esci: vi.fn() })
      expect(esito).toBe('modale')
    } finally {
      delete document.elementFromPoint
      radice.remove()
    }
    expect(await screen.findByRole('heading', { name: 'Quali giorni ti alleni?' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Togliere la seduta?' })).toBeNull()
    expect(DEPOSITO_SCHELETRO.leggi('nuovo').voci).toHaveLength(1)
  })

  it('aprirla la segna vista: un\'uscita a metà non la fa ripartire da sola', async () => {
    monta()
    await screen.findByRole('heading', { name: 'Come lo chiami?' })
    expect(guidaVista('u1')).toBe(true)
  })
})

describe('la guida che si apre da sola', () => {
  it('un coach senza scheletri, sulla Home, ci arriva', async () => {
    monta('/')
    expect(await screen.findByRole('heading', { name: 'Come lo chiami?' })).toBeInTheDocument()
  })

  it('con uno scheletro no, e nemmeno se l\'ha già vista', async () => {
    db.righe = [{ id: 'sk-9', nome: 'Già fatto', giorni: [] }]
    monta('/')
    await waitFor(() => expect(scheletriDb.elencoScheletri).toHaveBeenCalled())
    expect(screen.getByText('home')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Come lo chiami?' })).toBeNull()
  })

  it('già vista: non legge nemmeno gli scheletri', async () => {
    segnaGuidaVista('u1')
    monta('/')
    expect(await screen.findByText('home')).toBeInTheDocument()
    expect(scheletriDb.elencoScheletri).not.toHaveBeenCalled()
  })

  it('il titolare di un centro no', async () => {
    db.centri = [{ id: 'c1', nome: 'Box', ruolo: 'titolare' }]
    monta('/')
    await waitFor(() => expect(scheletriDb.elencoScheletri).toHaveBeenCalled())
    await new Promise(r => setTimeout(r, 20))
    expect(screen.queryByRole('heading', { name: 'Come lo chiami?' })).toBeNull()
    expect(guidaVista('u1')).toBe(false)
  })

  it('se i centri non si leggono, nel dubbio no (e non si segna)', async () => {
    db.centriErrore = new Error('rete')
    monta('/')
    await waitFor(() => expect(scheletriDb.elencoScheletri).toHaveBeenCalled())
    await new Promise(r => setTimeout(r, 20))
    expect(screen.queryByRole('heading', { name: 'Come lo chiami?' })).toBeNull()
    expect(guidaVista('u1')).toBe(false)
  })

  it('aperta su un\'altra pagina (un deep link) non la porta via', async () => {
    monta('/calendar')
    await waitFor(() => expect(scheletriDb.elencoScheletri).toHaveBeenCalled())
    await new Promise(r => setTimeout(r, 20))
    expect(screen.getByText('calendario')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Come lo chiami?' })).toBeNull()
  })

  it('con la funzione spenta no', async () => {
    globalThis.funzioniSpente = ['scheletri']
    monta('/')
    await new Promise(r => setTimeout(r, 20))
    expect(screen.getByText('home')).toBeInTheDocument()
    expect(scheletriDb.elencoScheletri).not.toHaveBeenCalled()
  })
})
