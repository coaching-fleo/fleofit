import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor, fireEvent, within } from '@testing-library/react'
import { montaPagina } from '../../test/montaPagina'

// Perché questi test esistono
// ────────────────────────────
// Gli stati senza storico (CLAUDE.md §9-duodetricies) non aggiungono numeri:
// tolgono quelli che non esistono. È una categoria di regressione che non dà
// nessun errore — rimettere il bento sotto il giorno 1, o legare la prima
// settimana al conteggio delle RIGHE invece che dei completati, restituisce
// una pagina che si monta, si legge, e dice all'atleta appena arrivato che è
// già indietro.
//
// ⚠️ Tempo congelato a mercoledì 9 settembre 2026: settimana lunedì 7 →
// domenica 13, precedente lunedì 31 ago → domenica 6 set. Senza congelarlo,
// «un allenamento chiuso ieri, dentro la settimana» è vero sei giorni su sette
// e falso il lunedì: il test passerebbe o no a seconda del giorno in cui gira.
const OGGI = new Date('2026-09-09T10:00:00')

const ctrl = vi.hoisted(() => ({ righe: [] }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athlete_workouts: ctrl.righe,
    notifications: [],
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

/** Una riga di athlete_workouts con una durata dichiarata in minuti. */
const seduta = (data, { minuti = 40, stato = 'completed', rpe = null, titolo = 'Hyrox Forza', id = null } = {}) => ({
  id: id || `aw-${data}-${stato}`,
  completed_date: data,
  status: stato,
  notes: rpe != null ? `[RPE: ${rpe}/10]\nAndata bene` : null,
  workouts: {
    id: `w-${data}`,
    title: titolo,
    sections: { category: 'Hyrox', intensity: '7', blocks: [{ type: 'AMRAP', params: { duration: `${minuti} min` } }] },
  },
})

const monta = (righe) => {
  ctrl.righe = righe
  montaPagina(<Home />, { role: 'athlete' })
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(OGGI)
  window.localStorage.clear()
  ctrl.righe = []
})
afterEach(() => { vi.useRealTimers() })

// ─────────────────────────────────────────────────────────────────────────
describe('2a · Il giorno 1', () => {
  it('mostra il benvenuto del coach al posto dei numeri', async () => {
    monta([])
    expect(await screen.findByText(/ti segue da oggi/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Completa il tuo profilo')).toBeInTheDocument()
    expect(screen.getByText('Hai una gara in programma?')).toBeInTheDocument()
    expect(screen.getByLabelText('Registra il primo allenamento')).toBeInTheDocument()
    expect(screen.getByText('Come funziona')).toBeInTheDocument()
  })

  // Multi-coach (11/11/2026): il nome è quello del coach DELL'ATLETA, dato
  // dalla funzione `mio-coach`. Era la costante 'Federico Leo' per tutti.
  it('scrive il nome del SUO coach, quello che risponde mio-coach', async () => {
    finto.supabase.functions.invoke.mockImplementation((nome) => Promise.resolve(
      nome === 'mio-coach' ? { data: { nome: 'Giulia Bianchi' }, error: null } : { data: null, error: null }))
    monta([])
    expect(await screen.findByText('Giulia Bianchi', { exact: false })).toBeInTheDocument()
    expect(screen.queryByText('Federico Leo', { exact: false })).not.toBeInTheDocument()
    expect(finto.supabase.functions.invoke).toHaveBeenCalledWith('mio-coach', expect.anything())
    finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: null }))
  })

  it('collegato a un coach adesso (evento del foglio): la Home rilegge e scrive il nome nuovo', async () => {
    monta([])
    await screen.findByText(/ti segue da oggi/i)
    expect(screen.queryByText('Giulia Bianchi', { exact: false })).not.toBeInTheDocument()
    finto.supabase.functions.invoke.mockImplementation((nome) => Promise.resolve(
      nome === 'mio-coach' ? { data: { haCoach: true, nome: 'Giulia Bianchi' }, error: null } : { data: null, error: null }))
    window.dispatchEvent(new Event('pushfit:coach-collegato'))
    expect(await screen.findByText('Giulia Bianchi', { exact: false })).toBeInTheDocument()
    finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: null }))
  })

  it('senza risposta scrive «Il tuo coach», mai un nome inventato', async () => {
    monta([])
    await screen.findByText(/ti segue da oggi/i)
    expect(screen.getByText('Il tuo coach', { selector: 'h2', exact: false })).toBeInTheDocument()
    expect(screen.queryByText('Federico Leo', { exact: false })).not.toBeInTheDocument()
  })

  // 🔴 Il test che vale più di tutti gli altri di questo file, ed è la ragione
  // per cui il ramo del giorno 1 CHIUDE la pagina invece di essere una card in
  // più sopra l'albero esistente. Ognuno di questi quattro elementi mostrava
  // uno zero perfettamente corretto — anello 0/0, «Serie: 0 giorni», «0 min»,
  // «In arrivo» vuoto — cioè quattro numeri veri che dicono a chi ha appena
  // installato l'app che è già indietro.
  // ⚠️ `weeklyStatus.length > 0` NON proteggeva da niente: nasce con sette
  // giorni, quindi era sempre vero (stesso difetto della Home coach, §9-nonies).
  it('NON mostra anello, serie, volume né «In arrivo»', async () => {
    monta([])
    await screen.findByText(/ti segue da oggi/i)
    expect(screen.queryByLabelText(/allenamenti completati su/)).not.toBeInTheDocument()
    expect(screen.queryByText('Serie')).not.toBeInTheDocument()
    expect(screen.queryByText('Volume · RPE')).not.toBeInTheDocument()
    expect(screen.queryByText('In arrivo')).not.toBeInTheDocument()
  })

  // Al giorno 1 la domanda sull'obiettivo la fa già `CampoObiettivo`: farla di
  // nuovo con il banner sarebbe la stessa domanda due volte nella stessa
  // schermata, cioè un'insistenza.
  it('chiede l\'obiettivo UNA volta sola', async () => {
    monta([])
    await screen.findByText(/ti segue da oggi/i)
    expect(screen.queryByLabelText('Fissa il tuo obiettivo')).not.toBeInTheDocument()
  })

  // Fino al 12/10/2026 «Aggiungi il tuo obiettivo» apriva l'allenamento
  // libero: la gara non finiva né nel calendario né nel countdown.
  it('l\'obiettivo si fissa con «Nuovo evento», non con l\'allenamento libero', async () => {
    monta([])
    fireEvent.click(await screen.findByLabelText('Aggiungi il tuo obiettivo'))
    expect(await screen.findByText('Nuovo evento')).toBeInTheDocument()
    expect(screen.queryByText('Allenamento Libero')).not.toBeInTheDocument()
  })

  // 🔴 Il caso che `senzaStorico` esiste per prendere, e qui si verifica sulla
  // PAGINA: un atleta senza niente in settimana ma con un allenamento fra dieci
  // giorni ha già un programma. Mostrargli «il tuo coach sta preparando la tua
  // prima settimana» vorrebbe dire nascondergli la settimana che è già pronta.
  it('NON è il giorno 1 se c\'è un assegnato fuori dalla settimana', async () => {
    monta([seduta('2026-09-19', { stato: 'pending', titolo: 'Hyrox Lungo' })])
    // ⚠️ `getAllByText`: il titolo compare due volte di proposito — nella card
    // «In arrivo» del riposo e nella lista dei prossimi giorni.
    expect((await screen.findAllByText('Hyrox Lungo')).length).toBeGreaterThan(0)
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('2b · La prima settimana', () => {
  // Dal 05/12/2026 la carta Trio (`trioDati.js`) sostituisce il bento: nella
  // prima settimana la «Fatica» resta spenta finché gli allenamenti non bastano
  // a fare una media (`MINIMO_PRECEDENTI`). ⚠️ `rpeDichiarato` e non
  // `parseNotesAndRpe`: un 5 di ripiego sarebbe un numero inventato.
  const trio = () => screen.findByRole('region', { name: 'La tua settimana' }, { timeout: 4000 })

  it('nella prima settimana la Fatica è spenta, non la media di un solo RPE', async () => {
    monta([
      seduta('2026-09-08', { minuti: 40, rpe: 7 }),
      seduta('2026-09-09', { stato: 'pending', titolo: 'Hyrox Oggi' }),
    ])
    const carta = within(await trio())
    expect(carta.getByRole('img', { name: 'Fatica: nessun dato' })).toBeInTheDocument()
    expect(carta.queryByRole('img', { name: /Fatica 7/ })).toBeNull()
  })

  // 🔴 Cinque assegnati e nessun completato: niente «0 fatti», niente «0 giorni».
  it('con soli assegnati e nessun completato nessuna cella mostra uno zero', async () => {
    monta([
      seduta('2026-09-08', { stato: 'pending' }),
      seduta('2026-09-09', { stato: 'pending', titolo: 'Hyrox Oggi' }),
      seduta('2026-09-10', { stato: 'pending' }),
      seduta('2026-09-11', { stato: 'pending' }),
      seduta('2026-09-12', { stato: 'pending' }),
    ])
    const carta = within(await trio())
    expect(carta.getByRole('img', { name: 'Fatti: nessun dato' })).toBeInTheDocument()
    expect(carta.getByRole('img', { name: 'Di fila: nessun dato' })).toBeInTheDocument()
    expect(carta.queryByText('0')).toBeNull()
  })

  it('l\'obiettivo non fissato prende il posto del countdown', async () => {
    monta([
      seduta('2026-09-08', { rpe: 7 }),
      seduta('2026-09-09', { stato: 'pending', titolo: 'Hyrox Oggi' }),
    ])
    expect(await screen.findByLabelText('Fissa il tuo obiettivo')).toBeInTheDocument()
  })

  it('dal terzo allenamento si accende la Fatica', async () => {
    monta([
      seduta('2026-09-07', { rpe: 7, id: 'a' }),
      seduta('2026-09-08', { rpe: 8, id: 'b' }),
      seduta('2026-09-09', { rpe: 6, id: 'c' }),
    ])
    const carta = within(await trio())
    expect(carta.getByRole('img', { name: 'Fatica 7,0 su 10' })).toBeInTheDocument()
    expect(carta.getByRole('img', { name: /^Di fila \d+ giorni$/ })).toBeInTheDocument()
    // Con lo storico in pagina, chiedere di nuovo l'obiettivo è rumore.
    expect(screen.queryByLabelText('Fissa il tuo obiettivo')).not.toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('2c · Il giorno di riposo', () => {
  const settimanaConRiposo = [
    seduta('2026-09-07', { minuti: 50, rpe: 7, id: 'a' }),
    seduta('2026-09-08', { minuti: 40, rpe: 8, id: 'b' }),
    seduta('2026-09-10', { stato: 'pending', titolo: 'Hyrox Domani', id: 'c' }),
  ]

  it('è una schermata piena, non il tratteggio «Recupera le energie»', async () => {
    monta(settimanaConRiposo)
    expect(await screen.findByText(/Oggi non ti alleni/)).toBeInTheDocument()
    expect(screen.getByText(/Hai chiuso 90 minuti in 2 giorni/)).toBeInTheDocument()
    expect(screen.getByLabelText('Rivedi la settimana')).toBeInTheDocument()
    expect(screen.getByLabelText('Registra un allenamento fatto oggi')).toBeInTheDocument()
    expect(screen.queryByText('Recupera le energie per il prossimo allenamento.')).not.toBeInTheDocument()
  })

  it('porta il carico della settimana con la frazione', async () => {
    monta(settimanaConRiposo)
    await screen.findByText(/Oggi non ti alleni/)
    // ⚠️ «Settimana» senza numero è la card del carico: l'anello qui si chiama
    // «Settimana 1», perché con due completati siamo ancora nella prima.
    expect(screen.getByText('Settimana')).toBeInTheDocument()
    expect(screen.getByText((_, n) => n.tagName === 'P' && n.textContent === '1 h 30 min')).toBeInTheDocument()
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
  })

  // 🔴 «+90 min sulla scorsa» su una settimana in cui l'atleta non esisteva è
  // un dato finto: lo scarto torna `null` e la riga sparisce.
  it('NON dichiara uno scarto se la settimana precedente è vuota', async () => {
    monta(settimanaConRiposo)
    await screen.findByText(/Oggi non ti alleni/)
    expect(screen.queryByText(/sulla scorsa/)).not.toBeInTheDocument()
  })

  it('lo dichiara quando c\'è davvero qualcosa con cui confrontarsi', async () => {
    monta([seduta('2026-09-02', { minuti: 60, rpe: 7, id: 'z' }), ...settimanaConRiposo])
    await screen.findByText(/Oggi non ti alleni/)
    expect(await screen.findByText(/\+30 min/)).toBeInTheDocument()
  })

  it('dice cosa arriva domani, con blocchi e minuti', async () => {
    monta(settimanaConRiposo)
    expect(await screen.findByText('Domani')).toBeInTheDocument()
    // ⚠️ `getAllByLabelText`: lo stesso allenamento è anche il punto di
    // giovedì nell'anello della settimana, che è a sua volta un bottone
    // «Apri …» — è la lista dei prossimi giorni della Home, non un duplicato.
    expect(screen.getAllByLabelText('Apri Hyrox Domani').length).toBeGreaterThan(0)
    expect(screen.getByText(/1 blocco · 40 min/)).toBeInTheDocument()
  })

  // ⚠️ La card mostra il PRIMO in arrivo, che non è per forza domani: se il
  // prossimo assegnato è fra tre giorni, l'etichetta «Domani» è una riga che
  // mente, e nessun errore la segnala.
  it('quando il prossimo non è domani si chiama «In arrivo»', async () => {
    monta([
      seduta('2026-09-07', { minuti: 50, rpe: 7, id: 'a' }),
      seduta('2026-09-12', { stato: 'pending', titolo: 'Hyrox Sabato', id: 'c' }),
    ])
    expect(await screen.findByText('In arrivo', { selector: 'span' })).toBeInTheDocument()
    expect(screen.queryByText('Domani')).not.toBeInTheDocument()
  })

  // 🔴 Il committente, 18/11/2026: «sul prossimo allenamento non voglio che si
  // vedano gli eventi, solo i workout». La gara ha già il suo banner
  // (Prossimo obiettivo); qui saltava davanti all'allenamento vero.
  it('il prossimo è un workout: una gara prima di lui non lo prende', async () => {
    const gara = seduta('2026-09-10', { stato: 'pending', titolo: 'Gara Milano', id: 'g' })
    gara.workouts.sections = { category: 'Event', isEvent: true, isAutonomous: true }
    monta([
      seduta('2026-09-07', { minuti: 50, rpe: 7, id: 'a' }),
      gara,
      seduta('2026-09-12', { stato: 'pending', titolo: 'Hyrox Sabato', id: 'c' }),
    ])
    expect(await screen.findByText('In arrivo', { selector: 'span' })).toBeInTheDocument()
    expect(screen.queryByText('Domani')).not.toBeInTheDocument()
    // (la gara resta un pallino nell'anello della settimana: quello è il calendario)
    expect(screen.getAllByText('Hyrox Sabato').length).toBeGreaterThan(0)
  })

  it('con un allenamento oggi il riposo non compare affatto', async () => {
    monta([seduta('2026-09-09', { stato: 'pending', titolo: 'Hyrox Oggi' })])
    expect(await screen.findByRole('heading', { name: 'Hyrox Oggi' })).toBeInTheDocument()
    expect(screen.queryByText(/Oggi non ti alleni/)).not.toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('Una lettura fallita non si legge come «non hai niente»', () => {
  // La cache è l'unica difesa che l'app ha già: se la rete cade, la Home si
  // dipinge con l'ultima risposta buona (§9-noviesdecies) invece di mostrare
  // il benvenuto del giorno 1 a chi si allena da mesi.
  it('con la cache in localStorage non mostra il benvenuto del giorno 1', async () => {
    const { chiaveCacheWorkout } = await import('../../lib/offlineQueue')
    window.localStorage.setItem(chiaveCacheWorkout('u1'),
      JSON.stringify([seduta('2026-09-09', { stato: 'pending', titolo: 'Dalla cache' })]))
    monta([])
    expect(screen.getByRole('heading', { name: 'Dalla cache' })).toBeInTheDocument()
    expect(screen.queryByText(/ti segue da oggi/i)).not.toBeInTheDocument()
    // E quando la rete (vuota) risponde, comanda lei: è il comportamento
    // esistente, e va detto perché è l'unico caso in cui il giorno 1 arriva
    // dopo qualcos'altro.
    await waitFor(() => expect(screen.getByText(/ti segue da oggi/i)).toBeInTheDocument())
  })
})

// ─────────────────────────────────────────────────────────────────────────
// Dopo una gara HYROX senza tempo la Home chiede «com'è andata?». Qui non si
// cerca niente (ogni ricerca costa ~20 richieste a results.hyrox.com): la card
// porta alla scheda, dove la ricerca parte.
describe('Dopo una gara HYROX', () => {
  const gara = (data, note = null) => ({
    id: `aw-gara-${data}`, completed_date: data, status: 'pending', notes: note,
    workouts: { id: 'w-gara', title: 'HYROX Turin', sections: { category: 'Event', isEvent: true, isAutonomous: true, hyrox: { id: '9', citta: 'Turin' } } },
  })

  it('chiede «com\'è andata?» il giorno dopo la gara', async () => {
    monta([seduta('2026-09-01', { rpe: 7 }), seduta('2026-09-03', { rpe: 7, id: 'b' }), gara('2026-09-06')])
    expect(await screen.findByRole('button', { name: /Com'è andata\?.*HYROX Turin/ })).toBeInTheDocument()
    expect(finto.supabase.functions.invoke).not.toHaveBeenCalledWith('risultato-hyrox', expect.anything())
  })

  it('non lo chiede più quando il tempo è salvato', async () => {
    monta([seduta('2026-09-01', { rpe: 7 }), gara('2026-09-06', '🏁 Tempo HYROX: 1:12:38')])
    // la stessa Home, con la gara già passata, mostra comunque il suo banner vuoto
    await waitFor(() => expect(finto.chiamateA('athlete_workouts').length).toBeGreaterThan(0))
    await screen.findByLabelText('Fissa il tuo obiettivo')
    expect(screen.queryByRole('button', { name: /Com'è andata\?/ })).not.toBeInTheDocument()
  })
})
