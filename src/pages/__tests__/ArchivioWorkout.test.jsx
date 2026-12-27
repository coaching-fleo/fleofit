import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'
import { MASSIMO_CASCATA } from '../../lib/cascata'

// Perché questi test esistono
// ────────────────────────────
// Il rework dell'archivio non tocca un solo campo di Supabase: cambia l'ordine,
// il raggruppamento e ciò che ogni riga dice di sé. È il tipo di cambiamento
// che si rompe restando verde — un mese stampato due volte, un chip che filtra
// su una categoria che nella query non arriva mai, un contatore che il ruolo
// sbagliato vede.
//
// I casi presi qui sono quelli in cui la pagina resterebbe **plausibile e
// sbagliata**:
//  · i gruppi per mese, che pretendono un ordine per DATA mentre la query
//    torna per `created_at`;
//  · i chip, che devono venire dai dati e non da un elenco scritto a mano;
//  · la ricerca, che ora promette «blocco, esercizio» nel placeholder;
//  · il contatore degli assegnati, che per l'atleta non esiste — e la sua
//    query non lo carica nemmeno.

const dati = await vi.hoisted(async () => ({ workouts: [], assegnazioni: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: dati.workouts,
    athlete_workouts: dati.assegnazioni,
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const WorkoutsArchive = (await import('../WorkoutsArchive')).default

const EMOM = {
  id: 1, type: 'EMOM', params: { interval: '1:00', rounds: '20' },
  exercises: [{ name: 'Wall Balls', reps: '15' }],
}

const wk = (id, title, date, sections, assegnati = 0) => ({
  id, title, date, created_at: `2026-08-01T00:00:0${id}Z`,
  sections,
  athlete_workouts: Array.from({ length: assegnati }, (_, i) => ({ id: `${id}-${i}` })),
})

const HYROX = (id, title, date, assegnati) =>
  wk(id, title, date, { category: 'Hyrox', blocks: [EMOM] }, assegnati)
const CORSA = (id, title, date, assegnati) =>
  wk(id, title, date, { category: 'Running', steps: [{ type: 'run', duration: '18 km' }] }, assegnati)

// Il chip di una corsia, dentro il suo gruppo: dal 18/12/2026 anche la card
// dice la categoria, e «Running» da solo troverebbe pure lei.
const chipCorsia = async (nome) =>
  within(await screen.findByRole('group', { name: 'Filtra per categoria' })).getByRole('button', { name: nome })

beforeEach(() => {
  finto.chiamate.length = 0
  dati.workouts = []
  dati.assegnazioni = []
})

const montaCoach = () => montaPagina(<WorkoutsArchive />, { role: 'admin' })

describe('Archivio — intestazione', () => {
  it('dice la scala: quanti workout e su quante corsie', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    montaCoach()
    expect(await screen.findByText('2 workout · 2 corsie')).toBeInTheDocument()
  })

  // Erano DUE h1 — il logo FLEOFIT e «Archivio Workout» — più un sottotitolo
  // che ripeteva il titolo: tre righe prima di vedere un workout, su una
  // schermata che si raggiunge da un link chiamato «Archivio».
  it('non ha più il logo né il secondo titolo', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22')]
    montaCoach()
    await screen.findByText('Full Body')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.queryByText(/FLEO/)).not.toBeInTheDocument()
    expect(screen.queryByText('Tutti i tuoi allenamenti creati')).not.toBeInTheDocument()
  })
})

describe('Archivio — le copie degli scheletri', () => {
  // Una lettura senza limite si ferma comunque a 1000 righe (PostgREST): con
  // le copie filtrate solo qui, un invio da 280 copie toglieva dall'archivio
  // altrettanti workout normali. Il server le toglie prima del tetto.
  it('il coach chiede al server solo i workout senza il segno', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22')]
    montaCoach()
    await screen.findByText('Full Body')
    expect(finto.chiamateA('workouts', 'is').map(c => c.args)).toEqual([['sections->scheletro->>invio', null]])
  })

  it('e se una copia arriva lo stesso, non la mostra', async () => {
    dati.workouts = [
      HYROX(1, 'Full Body', '2026-08-22'),
      wk(2, 'Copia di Andrea', '2026-08-21', { category: 'Hyrox', blocks: [EMOM], scheletro: { invio: 'i1', giorno: 0, seduta: 0, gruppo: [] } }),
    ]
    montaCoach()
    await screen.findByText('Full Body')
    expect(screen.queryByText('Copia di Andrea')).not.toBeInTheDocument()
  })
})

describe('Archivio — i gruppi per mese', () => {
  // 🔴 La query torna per `created_at`. Con quell'ordine le date non sono
  // monotone e lo stesso mese ricompare in punti diversi dello scroll.
  it('raggruppa per mese, dal più recente, qualunque sia l\'ordine di creazione', async () => {
    dati.workouts = [
      wk(1, 'Luglio tardi creato', '2026-07-10', { category: 'Hyrox', blocks: [EMOM] }),
      wk(2, 'Agosto', '2026-08-22', { category: 'Hyrox', blocks: [EMOM] }),
    ]
    montaCoach()
    await screen.findByText('Agosto')
    const mesi = screen.getAllByText(/^(Agosto|Luglio) 2026$/).map(e => e.textContent)
    expect(mesi).toEqual(['Agosto 2026', 'Luglio 2026'])
  })

  it('l\'intestazione del mese porta quanti ne contiene', async () => {
    dati.workouts = [
      HYROX(1, 'Uno', '2026-08-22'), HYROX(2, 'Due', '2026-08-10'),
      HYROX(3, 'Tre', '2026-07-01'),
    ]
    montaCoach()
    const agosto = (await screen.findByText('Agosto 2026')).parentElement
    expect(within(agosto).getByText('2')).toBeInTheDocument()
  })
})

describe('Archivio — la riga', () => {
  // Dal 18/12/2026 la card ha la barra dei blocchi: i blocchi coi loro minuti
  // sotto il titolo, la durata in grande, il giorno in fondo vicino alla corsia.
  it('dice i blocchi coi minuti, la durata stimata e il giorno', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22')]
    montaCoach()
    const card = (await screen.findByText('Full Body')).closest('[data-testid="card-workout"]')
    expect(card).toHaveTextContent('EMOM 20 min')
    expect(card).toHaveTextContent('20 min')
    expect(card).toHaveTextContent('· Sab 22')
  })

  // ⚠️ La data lunga («sabato 22 agosto 2026») era la stringa più larga della
  // riga: novanta pixel presi al titolo per ripetere quello che dice già
  // l'intestazione del mese.
  it('non stampa più la data in forma lunga', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22')]
    montaCoach()
    await screen.findByText('Full Body')
    expect(screen.queryByText(/sabato 22 agosto 2026/i)).not.toBeInTheDocument()
  })

  it('al coach mostra quanti atleti l\'hanno ricevuto, come cifra', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22', 4)]
    montaCoach()
    const riga = (await screen.findByText('Full Body')).closest('button')
    expect(within(riga).getByText('4')).toBeInTheDocument()
    expect(within(riga).getByText(/assegnato a 4 atleti/i)).toBeInTheDocument()
    // Era «Assegnato: 4» in grigio 11px nell'angolo, cioè invisibile.
    expect(screen.queryByText('Assegnato: 4')).not.toBeInTheDocument()
  })

  it('apre la scheda del workout', async () => {
    dati.workouts = [HYROX(7, 'Full Body', '2026-08-22')]
    montaCoach()
    await userEvent.click((await screen.findByText('Full Body')).closest('button'))
    await waitFor(() => expect(window.location.pathname).toBe('/'))
  })
})

describe('Archivio — i filtri di corsia', () => {
  // ⚠️ La query del coach ESCLUDE Custom ed Evento: un chip scritto a mano
  // sarebbe sempre a zero, e premuto svuoterebbe la pagina.
  it('i chip vengono dai dati, non da un elenco fisso', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    montaCoach()
    const filtri = await screen.findByRole('group', { name: /filtra per categoria/i })
    const nomi = within(filtri).getAllByRole('button').map(b => b.textContent)
    expect(nomi.some(n => n.includes('Hyrox'))).toBe(true)
    expect(nomi.some(n => n.includes('Corsa'))).toBe(true)
    // Le due corsie che la query del coach non fa MAI arrivare.
    expect(nomi.some(n => n.includes('Libero'))).toBe(false)
    expect(nomi.some(n => n.includes('Gara'))).toBe(false)
  })

  it('un chip riduce la lista con un tocco', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    montaCoach()
    await userEvent.click(await chipCorsia(/^Corsa/))
    expect(screen.getByText('Long Run')).toBeInTheDocument()
    expect(screen.queryByText('Full Body')).not.toBeInTheDocument()
  })

  it('ripremuto, lo stesso chip toglie il filtro', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    montaCoach()
    const chip = await chipCorsia(/^Corsa/)
    await userEvent.click(chip)
    await userEvent.click(chip)
    expect(screen.getByText('Full Body')).toBeInTheDocument()
  })

  it('sotto filtro l\'intestazione dice quanti se ne stanno vedendo', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    montaCoach()
    await userEvent.click(await chipCorsia(/^Corsa/))
    expect(screen.getByText('1 di 2 workout')).toBeInTheDocument()
  })

  it('con una corsia sola i chip non compaiono affatto', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22')]
    montaCoach()
    await screen.findByText('Full Body')
    expect(screen.queryByRole('group', { name: /filtra per categoria/i })).not.toBeInTheDocument()
  })
})

describe('Archivio — la ricerca', () => {
  // Il placeholder promette «blocco, esercizio»: prima cercava solo titolo e
  // categoria, quindi era una promessa a vuoto.
  it('trova un workout dal nome di un esercizio', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    montaCoach()
    await userEvent.type(await screen.findByLabelText(/cerca nell'archivio/i), 'wall balls')
    expect(screen.getByText('Full Body')).toBeInTheDocument()
    expect(screen.queryByText('Long Run')).not.toBeInTheDocument()
  })

  it('trova un workout dal tipo di blocco', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    montaCoach()
    await userEvent.type(await screen.findByLabelText(/cerca nell'archivio/i), 'emom')
    expect(screen.getByText('Full Body')).toBeInTheDocument()
    expect(screen.queryByText('Long Run')).not.toBeInTheDocument()
  })

  // 🔴 La vecchia riga faceva `w.title.toLowerCase()` nudo.
  it('non si schianta su un workout senza titolo', async () => {
    dati.workouts = [wk(1, null, '2026-08-22', { category: 'Hyrox', blocks: [EMOM] })]
    montaCoach()
    // Che la riga esista è già metà della prova: l'indice di ricerca si
    // costruisce al montaggio, quindi un `.toLowerCase()` su un titolo nullo
    // farebbe cadere la pagina PRIMA che si digiti qualcosa.
    expect(await screen.findByText('Senza titolo')).toBeInTheDocument()
    // ⚠️ Non cercare 'x': è dentro «hyrox», che l'indice contiene, quindi il
    // workout verrebbe trovato e il vuoto non comparirebbe mai.
    await userEvent.type(screen.getByLabelText(/cerca nell'archivio/i), 'zzz')
    expect(screen.getByText(/nessun workout con questi filtri/i)).toBeInTheDocument()
  })

  it('dal vuoto della ricerca si esce azzerando i filtri', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22')]
    montaCoach()
    await userEvent.type(await screen.findByLabelText(/cerca nell'archivio/i), 'zzz')
    await userEvent.click(screen.getByRole('button', { name: /azzera i filtri/i }))
    expect(screen.getByText('Full Body')).toBeInTheDocument()
  })

  it('un archivio davvero vuoto non offre di azzerare niente', async () => {
    dati.workouts = []
    montaCoach()
    expect(await screen.findByText(/nessun workout in archivio/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /azzera i filtri/i })).not.toBeInTheDocument()
  })
})

describe('Archivio — vista atleta', () => {
  const ASSEGNATA = (id, title, date, status) => ({
    id: `aw-${id}`, completed_date: date, status, created_at: `2026-08-0${id}T00:00:00Z`,
    workouts: { id, title, date, sections: { category: 'Hyrox', blocks: [EMOM] } },
  })

  it('al posto del contatore mostra se l\'ha completato', async () => {
    dati.assegnazioni = [ASSEGNATA(1, 'Fatto', '2026-08-22', 'completed'),
                         ASSEGNATA(2, 'Da fare', '2026-08-21', 'pending')]
    montaPagina(<WorkoutsArchive />, { role: 'athlete' })
    const fatto = (await screen.findByText('Fatto')).closest('button')
    const daFare = screen.getByText('Da fare').closest('button')
    expect(within(fatto).getByText('completato')).toBeInTheDocument()
    expect(within(daFare).queryByText('completato')).not.toBeInTheDocument()
  })

  // ⚠️ Il contatore degli assegnati non è solo nascosto: la query dell'atleta
  // NON lo carica. Mostrarlo vorrebbe dire stampare 0 a tutti.
  it('non mostra il contatore degli assegnati', async () => {
    dati.assegnazioni = [ASSEGNATA(1, 'Fatto', '2026-08-22', 'completed')]
    montaPagina(<WorkoutsArchive />, { role: 'athlete' })
    const riga = (await screen.findByText('Fatto')).closest('button')
    expect(within(riga).queryByText(/assegnato a/i)).not.toBeInTheDocument()
  })

  // Lo «Storico» della tab bar (11/11/2026): la stessa lista, solo il passato.
  it('nello storico mostra il passato e lascia fuori ciò che deve ancora fare', async () => {
    dati.assegnazioni = [ASSEGNATA(1, 'Fatto ieri', '2020-01-10', 'completed'),
                         ASSEGNATA(2, 'Fra un mese', '2999-01-01', 'pending')]
    montaPagina(<WorkoutsArchive storico />, { role: 'athlete' })
    expect(await screen.findByText('Fatto ieri')).toBeInTheDocument()
    expect(screen.queryByText('Fra un mese')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Storico' })).toBeInTheDocument()
  })

  it('l\'atleta legge la propria tabella, non quella dei workout', async () => {
    dati.assegnazioni = [ASSEGNATA(1, 'Fatto', '2026-08-22', 'completed')]
    montaPagina(<WorkoutsArchive />, { role: 'athlete' })
    await screen.findByText('Fatto')
    expect(finto.chiamateA('workouts', 'select')).toHaveLength(0)
    expect(finto.chiamateA('athlete_workouts', 'select')).toHaveLength(1)
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('La cascata sull\'archivio', () => {
  const monta = () => montaPagina(<WorkoutsArchive />, { role: 'admin' })

  // 🔴 IL TEST CHE GIUSTIFICA `src/lib/cascata.js`. Le righe stanno dentro i
  // mesi, quindi `nth-child` riparte da capo a ogni intestazione: senza un
  // indice che scorre attraverso i gruppi, la prima riga di agosto entrerebbe
  // insieme alla prima di settembre e la cascata ricomincerebbe da zero a metà
  // pagina. Non dà nessun errore e in jsdom non si vede: si vede solo scorrendo.
  it('l\'indice scorre ATTRAVERSO i mesi, non riparte da ogni intestazione', async () => {
    dati.workouts = [
      HYROX(1, 'Settembre uno', '2026-09-10'),
      HYROX(2, 'Settembre due', '2026-09-08'),
      HYROX(3, 'Agosto uno', '2026-08-20'),
    ]
    monta()
    await screen.findByText('Settembre uno')

    const indici = [...document.querySelectorAll('.cascata-voce')]
      .map((el) => Number(el.style.getPropertyValue('--i')))
    // Intestazione settembre, 2 righe, intestazione agosto, 1 riga.
    expect(indici).toHaveLength(5)
    // Strettamente crescente: è tutta la proprietà.
    expect(indici).toEqual([...indici].sort((a, b) => a - b))
    expect(new Set(indici).size).toBe(indici.length)
  })

  // ⚠️ Il tetto deve coincidere con `nth-child(n+12)` in src/index.css, che da
  // qui non è leggibile. Con 171 workout in produzione, senza tetto l'ultima
  // riga entra dopo più di dodici secondi.
  it('l\'indice si ferma a MASSIMO_CASCATA', async () => {
    dati.workouts = Array.from({ length: 20 }, (_, i) =>
      HYROX(i + 1, `Scheda ${i + 1}`, `2026-09-${String(20 - i).padStart(2, '0')}`))
    monta()
    await screen.findByText('Scheda 1')

    const indici = [...document.querySelectorAll('.cascata-voce')]
      .map((el) => Number(el.style.getPropertyValue('--i')))
    expect(Math.max(...indici)).toBe(MASSIMO_CASCATA)
    expect(indici.filter((i) => i === MASSIMO_CASCATA).length).toBeGreaterThan(1)
  })

  // 🔴 La testata è `sticky`: è la CORNICE della pagina, non il contenuto, e
  // nel riferimento il contenitore sta fermo mentre si muovono le righe. È
  // anche l'unico comando della schermata (§9-sedecies): farla entrare in
  // ritardo vorrebbe dire ritardare la ricerca e i filtri.
  it('la testata appiccicata NON entra, e la radice non ha `page-transition`', async () => {
    dati.workouts = [HYROX(1, 'Settembre uno', '2026-09-10')]
    monta()
    await screen.findByText('Settembre uno')

    const testata = document.querySelector('.sticky')
    expect(testata).not.toBeNull()
    expect(testata.classList.contains('cascata-voce')).toBe(false)
    expect(testata.closest('.cascata')).toBeNull()
    expect(document.querySelector('.page-transition')).toBeNull()
  })
})

// 🔴 Tornando da un workout l'archivio ripartiva da capo: si rimontava con lo
// scheletro, la pagina si accorciava, e il browser schiacciava lo scorrimento
// in cima. I due test sono due apposta: il ritorno RIPRENDE, l'apertura nuova
// no — una memoria che valesse per ogni montaggio passerebbe il primo.
describe('Archivio — tornando indietro riprende dov\'era', () => {
  const montaConStoria = async () => {
    const { MemoryRouter, Routes, Route, useNavigate } = await import('react-router-dom')
    const { AuthContext } = await import('../../App')
    const { render } = await import('@testing-library/react')
    const Scheda = () => {
      const navigate = useNavigate()
      return <>
        <button onClick={() => navigate(-1)}>Indietro dalla scheda</button>
        <button onClick={() => navigate('/archive')}>Apri archivio da capo</button>
      </>
    }
    const Home = () => {
      const navigate = useNavigate()
      return <button onClick={() => navigate('/archive')}>Vai archivio</button>
    }
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthContext.Provider value={{ user: { id: 'u1' }, role: 'admin' }}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/archive" element={<WorkoutsArchive />} />
            <Route path="/workout/:id" element={<Scheda />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    await userEvent.click(screen.getByText('Vai archivio'))
  }

  it('il ritorno rimette posizione e ricerca, senza scheletro', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    await montaConStoria()
    await screen.findByText('Full Body')
    await userEvent.type(screen.getByRole('searchbox'), 'long')
    window.scrollY = 640
    await userEvent.click(screen.getByText('Long Run'))
    window.scrollY = 0
    await userEvent.click(screen.getByText('Indietro dalla scheda'))
    // Subito, senza aspettare la rete: è la lista di prima.
    expect(screen.getByText('Long Run')).toBeInTheDocument()
    expect(screen.queryByText('Full Body')).not.toBeInTheDocument()
    expect(scrollTo).toHaveBeenCalledWith(0, 640)
    // Il ritorno ha un suo movimento, e non è la cascata: niente righe che
    // risalgono una a una, la lista rientra da sinistra tutta insieme.
    expect(document.querySelector('.ritorno-entra')).toContainElement(screen.getByText('Long Run'))
    expect(document.querySelector('.cascata-voce')).toBeNull()
    scrollTo.mockRestore()
  })

  it('un\'apertura nuova dell\'archivio parte dall\'inizio', async () => {
    dati.workouts = [HYROX(1, 'Full Body', '2026-08-22'), CORSA(2, 'Long Run', '2026-08-20')]
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    await montaConStoria()
    await screen.findByText('Full Body')
    await userEvent.type(screen.getByRole('searchbox'), 'long')
    window.scrollY = 640
    await userEvent.click(screen.getByText('Long Run'))
    await userEvent.click(screen.getByText('Apri archivio da capo'))
    expect(await screen.findByText('Full Body')).toBeInTheDocument()
    expect(scrollTo).not.toHaveBeenCalledWith(0, 640)
    // All'andata entra la cascata, non il ritorno.
    expect(document.querySelector('.ritorno-entra')).toBeNull()
    scrollTo.mockRestore()
  })
})

// I tipi di blocco stanno nella stessa fila delle corsie: un tocco, come loro.
describe('Archivio — filtri per tipo di blocco', () => {
  const AMRAP = { id: 2, type: 'AMRAP', params: { duration: '12:00' }, exercises: [{ name: 'Burpees', reps: '10' }] }
  const CASH = { id: 3, type: 'Cash In', params: {}, exercises: [{ name: 'Row', meters: '500m' }] }
  const conBlocchi = () => {
    dati.workouts = [
      wk(1, 'Minuto per minuto', '2026-08-22', { category: 'Hyrox', blocks: [CASH, EMOM] }),
      wk(2, 'Tutto quello che puoi', '2026-08-21', { category: 'Hyrox', blocks: [AMRAP] }),
      CORSA(3, 'Long Run', '2026-08-20'),
    ]
  }
  const gruppoTipi = () => screen.getByRole('group', { name: 'Filtra per tipo di blocco' })

  // Dal 18/12/2026 i cinque tipi ci sono sempre: quelli che nessun workout ha
  // restano spenti, perché premuti svuoterebbero la pagina.
  it('offre sempre i cinque tipi (gli assenti spenti), mai Cash In, e filtra con un tocco', async () => {
    conBlocchi()
    montaCoach()
    await screen.findByText('Minuto per minuto')
    const nomi = within(gruppoTipi()).getAllByRole('button').map(b => b.textContent)
    expect(nomi).toEqual(['ON/OFF', 'EMOM', 'AMRAP', 'For Time', 'Interval'])
    expect(within(gruppoTipi()).getByRole('button', { name: /EMOM/ })).toBeEnabled()
    expect(within(gruppoTipi()).queryByRole('button', { name: /Cash In/ })).toBeNull()
    expect(within(gruppoTipi()).getByRole('button', { name: 'ON/OFF, nessun workout' })).toBeDisabled()

    // Una riga sua, non in coda alle corsie, e nessuna delle due scorre: un
    // filtro fuori schermo è un filtro che non c'è.
    const corsie = screen.getByRole('group', { name: 'Filtra per categoria' })
    expect(corsie).not.toContainElement(gruppoTipi())
    expect(corsie.className).not.toMatch(/overflow-x-auto/)
    expect(gruppoTipi().className).not.toMatch(/overflow-x-auto/)

    await userEvent.click(within(gruppoTipi()).getByRole('button', { name: /EMOM/ }))
    expect(screen.getByText('Minuto per minuto')).toBeInTheDocument()
    expect(screen.queryByText('Tutto quello che puoi')).not.toBeInTheDocument()
    expect(screen.queryByText('Long Run')).not.toBeInTheDocument()
    expect(screen.getByText('1 di 3 workout')).toBeInTheDocument()

    // I tipi si sommano: due tipi valgono in OR.
    await userEvent.click(within(gruppoTipi()).getByRole('button', { name: /AMRAP/ }))
    expect(screen.getByText('Tutto quello che puoi')).toBeInTheDocument()
    expect(within(gruppoTipi()).getByRole('button', { name: /EMOM/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('«Tutti» toglie anche i tipi, e un secondo tocco spegne il tipo', async () => {
    conBlocchi()
    montaCoach()
    await screen.findByText('Minuto per minuto')
    const emom = () => within(gruppoTipi()).getByRole('button', { name: /EMOM/ })
    await userEvent.click(emom())
    await userEvent.click(emom())
    expect(screen.getByText('Long Run')).toBeInTheDocument()

    await userEvent.click(emom())
    const corsie = screen.getByRole('group', { name: 'Filtra per categoria' })
    expect(within(corsie).getByRole('button', { name: /Tutti/ })).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(within(corsie).getByRole('button', { name: /Tutti/ }))
    expect(screen.getByText('Long Run')).toBeInTheDocument()
    expect(emom()).toHaveAttribute('aria-pressed', 'false')
  })
})

// Ski e Row a tre stati: un tocco «con», il secondo «senza», il terzo spegne.
describe('Archivio — filtri per esercizio', () => {
  const blocco = (id, ...nomi) => ({ id, type: 'For Time', params: { rounds: '1' }, exercises: nomi.map(name => ({ name, meters: '500m' })) })
  const conEsercizi = () => {
    dati.workouts = [
      wk(1, 'Con lo ski', '2026-08-22', { category: 'Hyrox', blocks: [blocco(1, 'SkiErg', 'Wall Balls')] }),
      wk(2, 'Con il vogatore', '2026-08-21', { category: 'Hyrox', blocks: [blocco(2, 'Row')] }),
      wk(3, 'Solo burpees', '2026-08-19', { category: 'Hyrox', blocks: [blocco(3, 'Burpees')] }),
      CORSA(4, 'Long Run', '2026-08-20'),
    ]
  }
  const gruppo = () => screen.getByRole('group', { name: 'Filtra per esercizio' })
  const ski = () => within(gruppo()).getByRole('button', { name: /Ski/ })

  it('con, senza, spento — e il senza lascia fuori le corse', async () => {
    conEsercizi()
    montaCoach()
    await screen.findByText('Con lo ski')
    expect(within(gruppo()).getByRole('button', { name: /Row/ })).toBeInTheDocument()

    await userEvent.click(ski())
    expect(ski()).toHaveTextContent(/^Ski$/)
    expect(ski()).toHaveAccessibleName('Solo con Ski')
    expect(screen.getByText('Con lo ski')).toBeInTheDocument()
    expect(screen.queryByText('Con il vogatore')).not.toBeInTheDocument()
    expect(screen.getByText('1 di 4 workout')).toBeInTheDocument()

    await userEvent.click(ski())
    expect(ski()).toHaveTextContent(/^Ski$/)
    expect(ski()).toHaveAccessibleName('Solo senza Ski')
    expect(screen.queryByText('Con lo ski')).not.toBeInTheDocument()
    expect(screen.getByText('Con il vogatore')).toBeInTheDocument()
    expect(screen.getByText('Solo burpees')).toBeInTheDocument()
    expect(screen.queryByText('Long Run')).not.toBeInTheDocument()

    await userEvent.click(ski())
    expect(ski()).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Long Run')).toBeInTheDocument()
  })

  it('«Tutti» spegne anche gli esercizi', async () => {
    conEsercizi()
    montaCoach()
    await screen.findByText('Con lo ski')
    await userEvent.click(ski())
    const corsie = screen.getByRole('group', { name: 'Filtra per categoria' })
    await userEvent.click(within(corsie).getByRole('button', { name: /Tutti/ }))
    expect(ski()).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Long Run')).toBeInTheDocument()
  })
})

// Review UX del 20/12/2026: mentre si legge, i filtri hanno già il loro posto
// (le righe dell'ultima volta su questo telefono), così la lista non scende.
describe('Il posto dei filtri mentre si legge', () => {
  it('prima della lettura il posto c\'è; dopo i filtri veri, e la memoria si aggiorna', async () => {
    dati.workouts = [HYROX(1, 'Hyrox forte', '2026-08-10'), CORSA(2, 'Long Run', '2026-08-11')]
    montaCoach()
    expect(document.querySelector('[data-posto-filtri]')).not.toBeNull()
    await screen.findByRole('group', { name: 'Filtra per categoria' })
    expect(document.querySelector('[data-posto-filtri]')).toBeNull()
    expect(JSON.parse(localStorage.getItem('pushfit_filtri_archivio_u1'))).toEqual({ corsie: true, tipi: true, esercizi: false })
  })
  it('una corsia sola l\'ultima volta: la riga delle categorie non si riserva', async () => {
    dati.workouts = [HYROX(1, 'Hyrox forte', '2026-08-10')]
    montaCoach()
    await screen.findByText('Hyrox forte')
    montaCoach()
    const posto = document.querySelectorAll('[data-posto-filtri]')
    expect(posto.length).toBe(1)
    expect(posto[0].children.length).toBe(1) // solo i tipi
  })
})
