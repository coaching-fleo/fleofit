import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { CARTA_MODALE } from '../../lib/stiliCard'

// Perché questo test esiste
// ─────────────────────────
// Il redesign della scheda (28/08/2026, artboard «Workout Detail») non ha
// riscritto la logica: ha cambiato che cosa la pagina MOSTRA. Le regressioni
// di questo genere non danno nessun errore — danno un numero plausibile e
// sbagliato, che è il caso peggiore. Le tre che questo file prende:
//
//  1. la terza colonna del riepilogo, che su un allenamento chiuso è l'RPE
//     DICHIARATO dall'atleta e non l'RPE ATTESO dal coach;
//  2. quel valore che, quando l'atleta non l'ha mai indicato, deve dire «—» e
//     non «5» — il ripiego di `parseNotesAndRpe` travestito da misura;
//  3. la didascalia di BLOCK_HINT accanto a «Cash In», che è la risposta al
//     rilievo 3.2.1(viii) di Apple e non un ornamento.

const ctrl = await vi.hoisted(async () => ({ stato: {} }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{
      id: 'w1', title: 'Hyrox Strength #1', date: '2026-08-28',
      coach_notes: '', sections: ctrl.stato.sections,
    }],
    athlete_workouts: ctrl.stato.assegnazioni,
    athletes: ctrl.stato.atleti ?? [{ id: 'u1', name: 'Marco', surname: 'Rinaldi' }],
    gruppi_atleti: ctrl.stato.gruppi ?? [],
    team: ctrl.stato.team ?? [],
    coach_atleti: ctrl.stato.coachAtleti ?? [],
  }), { erroreSu: () => ctrl.stato.guasti ?? [], codiceErrore: 'PGRST205' })
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
// Statistiche d'uso: `traccia` finta, si guarda cosa dice la scheda.
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
vi.mock('jspdf', () => ({ default: class {}, jsPDF: class {} }))
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn() }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))

const { traccia } = await import('../../lib/avvioStatistiche')
const { AuthContext } = await import('../../App')
const WorkoutDetail = (await import('../WorkoutDetail')).default

const HYROX = {
  category: 'Hyrox', intensity: '8',
  blocks: [
    { id: 'b1', type: 'WarmUp', params: { duration: '8:00' }, exercises: [] },
    { id: 'b2', type: 'Cash In', params: { rounds: '1' }, exercises: [
      { id: 'e1', name: 'Ski Erg', meters: '500m', intensity: '7' },
      { id: 'e2', name: 'Sled Push', meters: '50m', kg: '125', intensity: '8' },
    ] },
    { id: 'b3', type: 'EMOM', params: { interval: '1:00', rounds: '24' }, exercises: [
      { id: 'e3', name: 'Wall Balls', reps: '20', kg: '9', intensity: '8' },
    ] },
  ],
}

const RUNNING = {
  category: 'Running',
  steps: [{ id: 1, type: 'repeat', rounds: '6', runDuration: '400m', recDuration: '90 sec' }],
}

const assegnazione = (extra = {}) => ([{
  id: 'aw1', athlete_id: 'u1', workout_id: 'w1', completed_date: '2026-08-28',
  status: 'pending', notes: null, voice_note_url: null,
  athletes: { id: 'u1', name: 'Marco', surname: 'Rinaldi', photo_url: null },
  ...extra,
}])

function apri({ ruolo = 'athlete', utente = 'u1' } = {}) {
  return render(
    <MemoryRouter initialEntries={['/workout/w1?athlete_id=u1']}>
      <AuthContext.Provider value={{ user: { id: utente, email: 'a@b.it', user_metadata: {} }, role: ruolo }}>
        <Routes><Route path="/workout/:id" element={<WorkoutDetail />} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

const attendi = () => waitFor(() =>
  expect(screen.getByRole('heading', { name: 'Hyrox Strength #1' })).toBeInTheDocument())

/**
 * La lista dei blocchi.
 *
 * ⚠️ Le query vanno ristrette a questa: la grafica per Instagram resta nel DOM
 * fuori schermo (deve, o html-to-image esporta un'immagine vuota) e contiene
 * gli stessi nomi di esercizio. Senza il confine, «non c'è più» sarebbe sempre
 * falso e il test del richiudi passerebbe per il motivo sbagliato.
 */
const blocchi = () => within(document.querySelector('[data-blocchi]'))

/** La cella del riepilogo con quell'etichetta, o null se non c'è. */
const cella = (etichetta) => {
  const label = screen.queryByText(etichetta)
  return label ? label.parentElement.querySelector('span:last-child').textContent : null
}

beforeEach(() => {
  ctrl.stato = { sections: HYROX, assegnazioni: assegnazione() }
})

describe('il riepilogo in cima alla scheda', () => {
  it('dice durata, blocchi e RPE atteso — gli stessi tre numeri del builder', async () => {
    apri()
    await attendi()
    // 8:00 di WarmUp + il tempo limite del Cash In (11 min, dai suoi esercizi,
    // dal 02/12/2026) + 24 × 1:00 di EMOM.
    // ⚠️ Era 34 min fino al 09/09/2026, quando il Cash In valeva i 550 m dei
    // suoi esercizi: dalla chiusura di BACKLOG #40 i blocchi a cronometro
    // libero si stimano a forfait per giro, ed è la ragione per cui questo
    // numero coincide finalmente con quello della Home.
    expect(cella('Durata')).toBe('43 min')
    expect(cella('Blocchi')).toBe('3')
    expect(cella('RPE atteso')).toBeTruthy()
    // Dal 02/09 c'è anche il carico previsto, che è il prodotto delle altre due
    // celle (CLAUDE.md §9-quatervicies).
    // ⚠️ 292 e non più 269 perché la durata è salita a 37: il carico resta il
    // PRODOTTO delle due celle accanto (37 × 7,9), che è l'invariante che
    // questo numero protegge — non la cifra in sé.
    expect(cella('Carico')).toBe('≈331')
  })

  it('su un allenamento chiuso mostra l’RPE DELL’ATLETA, non quello atteso', async () => {
    // Sono due misure diverse: una la fa il coach a tavolino, l'altra chi si è
    // allenato. Sotto la stessa etichetta sarebbe la bugia peggiore della pagina.
    ctrl.stato.assegnazioni = assegnazione({ status: 'completed', notes: '[RPE: 9/10]\nWall balls pesanti' })
    apri()
    await attendi()
    await waitFor(() => expect(cella('Il tuo RPE')).toBe('9/10'))
    expect(screen.queryByText('RPE atteso')).not.toBeInTheDocument()

    // ⚠️ E con esso sparisce il CARICO PREVISTO, per la stessa ragione portata a
    // quattro colonne: è calcolato sull'RPE atteso, e accanto a un RPE
    // dichiarato dall'atleta metterebbe nella stessa riga due misure che parlano
    // di due momenti diversi. O tutte e tre dicono «previsto», o la quarta non c'è.
    expect(screen.queryByText('Carico')).not.toBeInTheDocument()
  })

  it('e scrive «—» quando l’atleta non l’ha indicato, non «5»', async () => {
    // `parseNotesAndRpe` torna 5 quando il marcatore manca: è il valore giusto
    // per il cursore della modale, ed è un numero inventato per chiunque lo
    // mostri come un dato. È la lezione di `rpeDichiarato` (CLAUDE.md §9-octies).
    ctrl.stato.assegnazioni = assegnazione({ status: 'completed', notes: 'nessun marcatore qui' })
    apri()
    await attendi()
    await waitFor(() => expect(cella('Il tuo RPE')).toBe('—'))
  })

  it('non compare su un allenamento di corsa, che non ha blocchi da stimare', async () => {
    // «0 min · 0 blocchi» sarebbe una bugia con l'aria di un dato.
    ctrl.stato.sections = RUNNING
    apri()
    await attendi()
    expect(screen.queryByText('Durata')).not.toBeInTheDocument()
    expect(screen.queryByText('Blocchi')).not.toBeInTheDocument()
  })
})

describe('i blocchi', () => {
  it('mostrano gli esercizi senza chiedere un tocco', async () => {
    // La scheda si legge mentre ci si allena: un esercizio dietro un tap è un
    // esercizio che si salta.
    apri()
    await attendi()
    expect(blocchi().getByText('Ski Erg')).toBeInTheDocument()
    expect(blocchi().getByText('Wall Balls')).toBeInTheDocument()
  })

  it('portano la didascalia in chiaro accanto al nome tecnico', async () => {
    // Rilievo 3.2.1(viii): «Cash In» non è un movimento di denaro, ed è la
    // didascalia a dirlo. CLAUDE.md §9-ter.
    apri()
    await attendi()
    expect(blocchi().getByText(/Blocco di apertura/)).toBeInTheDocument()
    expect(blocchi().getByText(/Ogni minuto/)).toBeInTheDocument()
  })

  it('dicono i parametri senza ripetere la durata già scritta a destra', async () => {
    apri()
    await attendi()
    expect(blocchi().getByText('1 esercizio · ogni 1:00 × 24')).toBeInTheDocument()
    // Il Cash In è su un round solo: «1 round» sarebbe rumore, e il numero di
    // esercizi resta l'unica cosa da dire.
    expect(blocchi().getByText('2 esercizi · tempo limite 11 min')).toBeInTheDocument()
    // 24 round da un minuto: la durata sta in testa alla riga, non nel sottotitolo.
    expect(blocchi().getByText('24:00')).toBeInTheDocument()
  })

  it('si possono richiudere, e allora gli esercizi spariscono', async () => {
    apri()
    await attendi()
    await userEvent.click(blocchi().getByRole('button', { expanded: true, name: /EMOM/ }))
    expect(blocchi().queryByText('Wall Balls')).not.toBeInTheDocument()
    // E solo lui: chiudere un blocco non chiude gli altri.
    expect(blocchi().getByText('Ski Erg')).toBeInTheDocument()
  })

  it('e il riscaldamento non si apre affatto: non ha niente dentro', async () => {
    apri()
    await attendi()
    expect(blocchi().queryByRole('button', { name: /WarmUp/ })).not.toBeInTheDocument()
    expect(blocchi().getByText(/Riscaldamento/)).toBeInTheDocument()
  })
})

describe('l’avviso sul riscaldamento', () => {
  // ⚠️ Il testo è fisso per decisione del committente (28/08/2026): è l'unico
  // avviso di sicurezza dell'app, e riassumerlo toglie proprio la parte che
  // spiega il perché. Il redesign lo aveva ridotto a una riga; questo test
  // esiste perché non succeda di nuovo senza che qualcuno lo decida.
  const TESTO = "Esegui sempre 5-10 minuti di mobilità articolare. Approccia l'allenamento in "
    + 'modo graduale per preparare il corpo allo sforzo e prevenire infortuni. Non partire mai a freddo!'

  it('dice il testo per intero, parola per parola', async () => {
    apri()
    await attendi()
    expect(screen.getByText('Prima di iniziare')).toBeInTheDocument()
    expect(screen.getByText(TESTO)).toBeInTheDocument()
  })

  it('e sta prima dei blocchi, che è dove «prima di iniziare» vuol dire qualcosa', async () => {
    apri()
    await attendi()
    const avviso = screen.getByText('Prima di iniziare')
    const lista = document.querySelector('[data-blocchi]')
    // Node.DOCUMENT_POSITION_FOLLOWING: la lista viene dopo l'avviso.
    expect(avviso.compareDocumentPosition(lista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('la testata e il menu', () => {
  it('tengono fuori dalla pagina i comandi che si usano una volta', async () => {
    // Erano cinque bottoncini in fila sotto il titolo più quattro export in
    // fondo, tutti dello stesso peso. Fuori restano solo TV e cardio, che sono
    // due STATI: si accendono e si spengono durante l'allenamento.
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    expect(screen.queryByRole('button', { name: /^Duplica$/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Elimina$/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Trasmetti in TV/ })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Altre azioni/i }))
    const menu = screen.getByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: /Duplica/ })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: /Modifica/ })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: /Elimina/ })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: /Salva la scheda/ })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: /Condividi come storia/ })).toBeInTheDocument()
  })

  it('non offrono all’atleta i comandi del coach', async () => {
    apri()
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: /Altre azioni/i }))
    const menu = screen.getByRole('menu')
    expect(within(menu).queryByRole('menuitem', { name: /Duplica/ })).not.toBeInTheDocument()
    expect(within(menu).queryByRole('menuitem', { name: /Elimina/ })).not.toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: /Esporta PDF/ })).toBeInTheDocument()
  })
})

describe('l’elenco delle assegnazioni', () => {
  const treAtleti = () => ([
    ...assegnazione({ status: 'completed', notes: '[RPE: 8/10]\nbene' }),
    { id: 'aw2', athlete_id: 'u2', workout_id: 'w1', completed_date: '2026-08-28',
      status: 'pending', notes: null, voice_note_url: null,
      athletes: { id: 'u2', name: 'Sara', surname: 'Bellini', photo_url: null } },
    { id: 'aw3', athlete_id: 'u3', workout_id: 'w1', completed_date: '2026-08-31',
      status: 'pending', notes: null, voice_note_url: 'https://x/y.aac',
      athletes: { id: 'u3', name: 'Luca', surname: 'Ferretti', photo_url: null } },
  ])

  it('dice cosa ha lasciato ogni atleta, non solo se ha finito', async () => {
    // Un contatore senza il riscontro obbliga ad aprire una scheda per atleta
    // per sapere se una delle tre era da leggere.
    ctrl.stato.assegnazioni = treAtleti()
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    expect(await screen.findByText('RPE 8 · nota')).toBeInTheDocument()
    expect(screen.getByText('nessun riscontro')).toBeInTheDocument()
  })

  it('scrive la data solo quando è diversa da quella del workout', async () => {
    // ⚠️ Non è brevità: su 393px, accanto al nome, alla pillola di stato e al
    // cestino, una data che ripete il titolo della pagina tronca proprio il
    // riscontro. Quando invece l'atleta è programmato in un altro giorno,
    // quello è il dato che conta — e non c'è nessun altro posto che lo dica.
    ctrl.stato.assegnazioni = treAtleti()
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    expect(await screen.findByText('lun 31 ago · vocale')).toBeInTheDocument()
    expect(screen.queryByText(/ven 28 ago · RPE 8/)).not.toBeInTheDocument()
  })

  it('e l’atleta non lo carica nemmeno', async () => {
    // ⚠️ La versione «non si vede in pagina» di questo test NON funzionava:
    // la guardia sul ruolo esiste in due punti — il fetch e il render — e
    // togliendone uno solo non succede niente. Un test che nessuna mutazione
    // singola fa fallire è verde per il motivo sbagliato (CLAUDE.md §9-sexies).
    // Quello che conta è comunque il fetch: la scheda dell'atleta non deve
    // scaricare le assegnazioni di tutti gli altri.
    ctrl.stato.assegnazioni = treAtleti()
    finto.chiamate.length = 0
    apri()
    await attendi()
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'select').length).toBeGreaterThan(0))
    expect(finto.chiamateA('athlete_workouts', 'select')).toHaveLength(1)
    expect(screen.queryByText('Assegnato a')).not.toBeInTheDocument()
  })

  // Il gradimento dal recap (src/lib/gradimento.js): il coach lo vede sommato
  // sul workout e atleta per atleta; chi non ha mai visto la domanda non conta.
  const conPareri = () => ([
    ...assegnazione({ status: 'completed', notes: '[RPE: 8/10]\n[GRADIMENTO: si]\nbene' }),
    { id: 'aw2', athlete_id: 'u2', workout_id: 'w1', completed_date: '2026-08-28',
      status: 'completed', notes: '[RPE: 6/10]\n[GRADIMENTO: nessuna]\n', voice_note_url: null,
      athletes: { id: 'u2', name: 'Sara', surname: 'Bellini', photo_url: null } },
    { id: 'aw3', athlete_id: 'u3', workout_id: 'w1', completed_date: '2026-08-28',
      status: 'completed', notes: '[RPE: 7/10]\n', voice_note_url: null,
      athletes: { id: 'u3', name: 'Luca', surname: 'Ferretti', photo_url: null } },
  ])

  it('il coach vede il gradimento sommato, «senza parere» compreso', async () => {
    ctrl.stato.assegnazioni = conPareri()
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    const gruppo = await screen.findByRole('group', { name: /Gradimento/ })
    expect(gruppo).toHaveAccessibleName('Gradimento: 1 piaciuto, 0 non piaciuto, 1 senza parere, su 2 risposte')
  })

  it('e atleta per atleta, senza che il marcatore diventi una «nota»', async () => {
    ctrl.stato.assegnazioni = conPareri()
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    expect(await screen.findByText('RPE 8 · 👍 · nota')).toBeInTheDocument()
    expect(screen.getByText('RPE 6 · senza parere')).toBeInTheDocument()
    expect(screen.getByText('RPE 7')).toBeInTheDocument()
  })

  it('senza nessuna risposta non c è una riga di zeri', async () => {
    ctrl.stato.assegnazioni = assegnazione({ status: 'completed', notes: '[RPE: 8/10]\nbene' })
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    await screen.findByText('Assegnato a')
    expect(screen.queryByRole('group', { name: /Gradimento/ })).not.toBeInTheDocument()
  })

  it('🔒 l atleta non vede il proprio parere, né come riepilogo né come testo', async () => {
    ctrl.stato.assegnazioni = assegnazione({ status: 'completed', notes: '[RPE: 8/10]\n[GRADIMENTO: no]\nWall balls pesanti' })
    apri()
    await attendi()
    await screen.findByText(/Wall balls pesanti/)
    expect(screen.queryByRole('group', { name: /Gradimento/ })).not.toBeInTheDocument()
    expect(document.body.textContent).not.toContain('GRADIMENTO')
  })
})

describe('la barra fissa in basso', () => {
  it('per l’atleta tiene avvio e completamento uno accanto all’altro', async () => {
    apri()
    await attendi()
    expect(screen.getByRole('button', { name: /Avvia allenamento/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Segna come completato/i })).toBeInTheDocument()
  })

  it('per il coach tiene avvio e assegnazione', async () => {
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    expect(screen.getByRole('button', { name: /Avvia allenamento/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Assegna ad atleta/i })).toBeInTheDocument()
  })

  it('su un allenamento già chiuso non offre più il giallo pieno', async () => {
    // La Regola del Tratto Unico: una sola superficie gialla per schermo, e
    // marca la cosa che conta. Su una scheda chiusa quella cosa non c'è più.
    ctrl.stato.assegnazioni = assegnazione({ status: 'completed', notes: '[RPE: 9/10]\nfatto' })
    apri()
    await attendi()
    const rifallo = await screen.findByRole('button', { name: /Rifallo/i })
    expect(rifallo.className).not.toMatch(/bg-brand/)
    expect(screen.getByText('Allenamento completato')).toBeInTheDocument()
  })
})

describe('il foglio «Assegna Workout»', () => {
  const ATLETI = [
    { id: 'u1', name: 'Marco', surname: 'Rinaldi' },
    { id: 'u2', name: 'Sara', surname: 'Bianchi' },
    { id: 'u3', name: 'Luca', surname: 'Bianco' },
  ]
  const apriFoglio = async () => {
    ctrl.stato.atleti = ATLETI
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: /Assegna ad atleta/i }))
    await screen.findByRole('searchbox', { name: 'Cerca un atleta' })
    await foglio().findByRole('button', { name: /^Sara Bianchi/ })
  }
  afterEach(() => { delete ctrl.stato.atleti })
  // Il nome di un atleta compare anche fuori dal foglio (assegnazioni, intestazione):
  // le domande si fanno dentro il foglio.
  const foglio = () => within(screen.getByRole('searchbox', { name: 'Cerca un atleta' }).closest('.overflow-y-auto'))

  it('la ricerca filtra gli atleti per nome o cognome, in qualsiasi ordine', async () => {
    await apriFoglio()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca un atleta' }), 'bianc')
    expect(foglio().getByRole('button', { name: /^Sara Bianchi/ })).toBeInTheDocument()
    expect(foglio().getByRole('button', { name: /^Luca Bianco/ })).toBeInTheDocument()
    expect(foglio().queryByRole('button', { name: /^Marco Rinaldi/ })).not.toBeInTheDocument()

    await userEvent.clear(screen.getByRole('searchbox', { name: 'Cerca un atleta' }))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca un atleta' }), 'bianchi sara')
    expect(foglio().getByRole('button', { name: /^Sara Bianchi/ })).toBeInTheDocument()
    expect(foglio().queryByRole('button', { name: /^Luca Bianco/ })).not.toBeInTheDocument()
  })

  it('«Seleziona tutti» prende solo i visibili, e una scelta resta anche fuori dal filtro', async () => {
    await apriFoglio()
    await userEvent.click(foglio().getByRole('button', { name: /^Marco Rinaldi/ }))
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca un atleta' }), 'bianc')
    await userEvent.click(foglio().getByRole('button', { name: 'Seleziona tutti' }))
    expect(foglio().getByRole('button', { name: /Procedi \(3\)/ })).toBeInTheDocument()
    await userEvent.click(foglio().getByRole('button', { name: 'Deseleziona tutti' }))
    expect(foglio().getByRole('button', { name: /Procedi \(1\)/ })).toBeInTheDocument()
  })

  it('senza risultati lo dice', async () => {
    await apriFoglio()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca un atleta' }), 'zzz')
    expect(screen.getByText('Nessun atleta per «zzz».')).toBeInTheDocument()
  })
  describe('statistiche: workout_assegnato', () => {
    beforeEach(() => traccia.mockClear())
    const conferma = async () => {
      await userEvent.click(foglio().getByRole('button', { name: /Procedi/ }))
      await userEvent.click(await screen.findByRole('button', { name: 'Conferma' }))
    }
    const assegnato = () => traccia.mock.calls.filter(c => c[0] === 'workout_assegnato')

    it('un atleta: «1», senza gruppo, dopo l\'insert riuscito', async () => {
      await apriFoglio()
      await userEvent.click(foglio().getByRole('button', { name: /^Marco Rinaldi/ }))
      await conferma()
      await waitFor(() => expect(assegnato()).toHaveLength(1))
      expect(assegnato()[0][1]).toEqual({ quanti_atleti: '1', con_gruppo: false })
    })

    it('tre atleti scelti a mano: «2-5», senza gruppo', async () => {
      await apriFoglio()
      for (const n of [/^Marco Rinaldi/, /^Sara Bianchi/, /^Luca Bianco/]) await userEvent.click(foglio().getByRole('button', { name: n }))
      await conferma()
      await waitFor(() => expect(assegnato()).toHaveLength(1))
      expect(assegnato()[0][1]).toEqual({ quanti_atleti: '2-5', con_gruppo: false })
    })

    it('scelti con un gruppo: con_gruppo vero', async () => {
      ctrl.stato.gruppi = [{ id: 'g1', coach: 'coach', nome: 'Bianchi', atleti: ['u2', 'u3'], creato_at: '2026-11-01T00:00:00Z' }]
      await apriFoglio()
      await userEvent.click(await foglio().findByRole('button', { name: /^Gruppo Bianchi/ }))
      await conferma()
      await waitFor(() => expect(assegnato()).toHaveLength(1))
      expect(assegnato()[0][1]).toEqual({ quanti_atleti: '2-5', con_gruppo: true })
      delete ctrl.stato.gruppi
    })

    it('niente evento finché non si conferma', async () => {
      await apriFoglio()
      await userEvent.click(foglio().getByRole('button', { name: /^Marco Rinaldi/ }))
      await userEvent.click(foglio().getByRole('button', { name: /Procedi/ }))
      expect(assegnato()).toHaveLength(0)
    })

    // Imbuto `assegna` (spec §5.2): foglio_aperto → atleti_scelti → assegnato · oppure chiuso.
    const passi = () => traccia.mock.calls.filter(c => c[0] === 'assegna').map(c => c[1].passo)

    it('imbuto: foglio_aperto → atleti_scelti («Procedi») → assegnato, e mai «chiuso subito»', async () => {
      await apriFoglio()
      expect(passi()).toEqual(['foglio_aperto'])
      await userEvent.click(foglio().getByRole('button', { name: /^Marco Rinaldi/ }))
      await conferma()
      await waitFor(() => expect(passi()).toEqual(['foglio_aperto', 'atleti_scelti', 'assegnato']))
      expect(traccia.mock.calls.some(c => c[0] === 'foglio_chiuso_subito')).toBe(false)
    })

    it('imbuto: chiuso con la X → chiuso; entro 2 s anche foglio_chiuso_subito', async () => {
      await apriFoglio()
      const x = within(screen.getByRole('dialog', { name: 'Assegna workout' })).getByRole('button', { name: 'Chiudi' })
      await userEvent.click(x)
      expect(passi()).toEqual(['foglio_aperto', 'chiuso'])
      // Il foglio si smonta a uscita animata finita (CorniceFoglio): si aspetta quella.
      await waitFor(() => expect(traccia).toHaveBeenCalledWith('foglio_chiuso_subito', { foglio: 'assegna' }))
    })
  })

  describe('i gruppi (16/11/2026)', () => {
    const G = (id, nome, atleti) => ({ id, coach: 'coach', nome, atleti, creato_at: '2026-11-01T00:00:00Z' })
    afterEach(() => { delete ctrl.stato.gruppi; delete ctrl.stato.guasti; finto.chiamate.length = 0 })

    it('un tocco sul gruppo spunta i suoi atleti visibili, un secondo li toglie', async () => {
      ctrl.stato.gruppi = [G('g1', 'Bianchi', ['u2', 'u3', 'sparito']), G('g2', 'Fantasmi', ['sparito'])]
      await apriFoglio()
      const chip = await foglio().findByRole('button', { name: 'Gruppo Bianchi, 2 atleti' })
      expect(foglio().getByRole('button', { name: 'Gruppo Fantasmi, 0 atleti' })).toBeDisabled()
      await userEvent.click(chip)
      expect(foglio().getByRole('button', { name: /Procedi \(2\)/ })).toBeInTheDocument()
      expect(chip).toHaveAttribute('aria-pressed', 'true')
      await userEvent.click(chip)
      expect(foglio().queryByRole('button', { name: /Procedi/ })).not.toBeInTheDocument()
    })

    // Gruppi e team in due righe separate (22/12/2026): nel team conta solo chi ha accettato.
    it('i team hanno la loro riga, con chi ha accettato', async () => {
      ctrl.stato.gruppi = [G('g1', 'Bianchi', ['u2', 'u3'])]
      ctrl.stato.team = [{ id: 't1', nome: 'Doppia', coach_id: 'coach', chiuso_il: null, team_membri: [
        { atleta_id: 'u2', stato: 'dentro' }, { atleta_id: 'u3', stato: 'invitato' },
      ] }]
      ctrl.stato.coachAtleti = [{ athlete_id: 'u2' }, { athlete_id: 'u3' }]
      try {
        await apriFoglio()
        const chip = await foglio().findByRole('button', { name: 'Team Doppia, 1 atleta' })
        expect(chip.parentElement).not.toBe(foglio().getByRole('button', { name: 'Gruppo Bianchi, 2 atleti' }).parentElement)
        await userEvent.click(chip)
        expect(foglio().getByRole('button', { name: /Procedi \(1\)/ })).toBeInTheDocument()
      } finally { delete ctrl.stato.team; delete ctrl.stato.coachAtleti }
    })

    it('chi è scelto a mano resta quando si tocca un gruppo', async () => {
      ctrl.stato.gruppi = [G('g1', 'Bianchi', ['u2', 'u3'])]
      await apriFoglio()
      await userEvent.click(foglio().getByRole('button', { name: /^Marco Rinaldi/ }))
      await userEvent.click(await foglio().findByRole('button', { name: /^Gruppo Bianchi/ }))
      expect(foglio().getByRole('button', { name: /Procedi \(3\)/ })).toBeInTheDocument()
    })

    it('tabella assente: nessuna riga «Gruppi», nessun alert', async () => {
      ctrl.stato.guasti = ['gruppi_atleti']
      await apriFoglio()
      await userEvent.click(foglio().getByRole('button', { name: /^Marco Rinaldi/ }))
      await userEvent.click(foglio().getByRole('button', { name: /^Sara Bianchi/ }))
      expect(foglio().queryByText('Gruppi')).not.toBeInTheDocument()
      // L'unico dialogo è il foglio stesso (CorniceFoglio): nessun alert sopra.
      expect(screen.getAllByRole('dialog')).toHaveLength(1)
    })

    it('«Salva come gruppo» con 2 scelti salva quegli id; nome doppio resta nel foglio', async () => {
      ctrl.stato.gruppi = [G('g1', 'Bianchi', ['u2', 'u3'])]
      await apriFoglio()
      expect(foglio().queryByRole('button', { name: 'Salva come gruppo' })).not.toBeInTheDocument()
      await userEvent.click(foglio().getByRole('button', { name: /^Marco Rinaldi/ }))
      await userEvent.click(foglio().getByRole('button', { name: /^Sara Bianchi/ }))
      await userEvent.click(foglio().getByRole('button', { name: 'Salva come gruppo' }))
      const dialogo = within(screen.getByRole('dialog', { name: 'Salva come gruppo' }))
      await userEvent.type(dialogo.getByRole('textbox'), 'bianchi')
      await userEvent.click(dialogo.getByRole('button', { name: 'Salva' }))
      expect(dialogo.getByRole('alert')).toHaveTextContent('Hai già un gruppo con questo nome.')
      expect(finto.chiamateA('gruppi_atleti', 'insert')).toHaveLength(0)
      await userEvent.clear(dialogo.getByRole('textbox'))
      await userEvent.type(dialogo.getByRole('textbox'), '  Doppie  ')
      await userEvent.click(dialogo.getByRole('button', { name: 'Salva' }))
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Salva come gruppo' })).not.toBeInTheDocument())
      expect(finto.chiamateA('gruppi_atleti', 'insert')[0].args[0]).toEqual({ coach: 'coach', nome: 'Doppie', atleti: ['u1', 'u2'] })
    })

    it('«Salva come gruppo» sparisce se la scelta è già un gruppo', async () => {
      ctrl.stato.gruppi = [G('g1', 'Bianchi', ['u2', 'u3'])]
      await apriFoglio()
      await userEvent.click(await foglio().findByRole('button', { name: /^Gruppo Bianchi/ }))
      expect(foglio().queryByRole('button', { name: 'Salva come gruppo' })).not.toBeInTheDocument()
    })
  })
})

describe('la grafica per Instagram', () => {
  it('resta nel DOM anche se non è più contenuto della pagina', async () => {
    // ⚠️ Non è pignoleria: html-to-image clona un nodo VERO. Con `display:none`
    // o `opacity:0` l'export produce un'immagine vuota, e nessun test che
    // guardi solo la pagina se ne accorgerebbe.
    apri()
    await attendi()
    expect(screen.queryByText(/Anteprima Sticker/i)).not.toBeInTheDocument()

    const grafica = document.querySelector('[data-grafica-ig]')
    expect(grafica).not.toBeNull()
    // `toBeVisible` è il punto: cade su `display:none` e su `opacity:0`, che
    // sono i due modi «ovvi» di nascondere questa card — e i due che
    // spegnerebbero l'export senza che niente in pagina cambi.
    expect(grafica).toBeVisible()
    expect(within(grafica).getByText('@PUSHFIT')).toBeInTheDocument()
    // Ed è fuori dal flusso, non in fondo alla pagina come prima.
    expect(grafica).toHaveStyle({ position: 'fixed', left: '-10000px' })
  })
})

// ─────────────────────────────────────────────────────────────────────────
// La cascata (CLAUDE.md, il rework delle animazioni del 21/09/2026).
// ⚠️ jsdom non carica `index.css`: il ritardo non è verificabile qui — è stato
// misurato nel browser. Qui si protegge il CABLAGGIO.
describe('La cascata sulla scheda', () => {
  it('la radice la dichiara e non ha più `page-transition`', async () => {
    apri()
    await attendi()
    const radice = document.querySelector('.cascata')
    expect(radice).not.toBeNull()
    // Testata, titolo, riepilogo, avviso, blocchi, note, barra…
    expect(radice.children.length).toBeGreaterThan(3)
    expect(document.querySelector('.page-transition')).toBeNull()
  })

  // ⚠️ I blocchi entrano come GRUPPO, non uno per uno: il loro contenitore è
  // una delle sezioni della pagina, e farli cascare anche dentro vorrebbe dire
  // due animazioni sovrapposte sullo stesso contenuto — il movimento doppio che
  // `page-transition` produceva sull'intera pagina. Questo test fissa la scelta:
  // se un giorno la si cambia, va cambiato anche lui, di proposito.
  it('i blocchi entrano come gruppo, non uno per uno', async () => {
    apri()
    await attendi()
    const contenitore = document.querySelector('[data-blocchi]')
    expect(contenitore).not.toBeNull()
    expect(contenitore.closest('.cascata')).not.toBeNull()
    expect(contenitore.classList.contains('cascata')).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────
describe('Il numero che sale', () => {
  const vera = window.matchMedia
  const conMovimento = () => {
    window.matchMedia = (q) => ({
      matches: false, media: q, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {},
      addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    })
  }
  afterEach(() => { window.matchMedia = vera })

  // ⚠️ `src/test/setup.js` dichiara `prefers-reduced-motion: reduce` per tutta
  // la suite, quindi qui il movimento va acceso a mano — o questo test
  // verificherebbe il ramo fermo e passerebbe anche senza `anima`.
  it('nella scheda il riepilogo parte più basso del valore vero', async () => {
    conMovimento()
    apri()
    await attendi()
    // 37 è il valore d'arrivo (vedi il test del riepilogo qui sopra).
    expect(cella('Durata')).not.toBe('43 min')
  })
})

describe('I dialoghi centrati', () => {
  // 🔴 Fino al 22/09/2026 l'entrata di TUTTE le modali di questa pagina era
  // `animate-in fade-in zoom-in-[0.96]`, cioè tw-animate-css — che in questo
  // progetto NON è installato e genera zero CSS (verificato sul bundle:
  // `grep -c "animate-in" dist/assets/*.css` → 0). Erano animazioni che
  // nessuno ha mai visto, e la carta portava ancora il vocabolario di PRIMA
  // del rework (`bg-[#1e1e1e] border-[#2a2a2a] rounded-3xl`).
  it('la conferma di eliminazione entra davvero, e il velo sfuma con lei', async () => {
    apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: /Altre azioni/i }))
    await userEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /Elimina/ }))

    const carta = await screen.findByRole('dialog', { name: 'Eliminare il workout?' })
    // Il confronto è con la COSTANTE condivisa, non con le classi riscritte a
    // mano: è l'unico modo perché questo dialogo non torni a divergere da
    // quelli delle altre pagine (§9-undequadragies).
    CARTA_MODALE.split(' ').forEach((classe) => expect(carta).toHaveClass(classe))
    expect([...carta.classList].some((c) => c.startsWith('animate-in'))).toBe(false)
    expect(carta.parentElement).toHaveClass('velo-in')
  })
})

describe('Scheda workout — versione desktop', () => {
  // `setup.js` mette un `matchMedia` finto per tutti: si ripristina quello.
  const originale = window.matchMedia
  const schermo = (largo) => {
    window.matchMedia = vi.fn(() => ({ matches: largo, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  }
  afterEach(() => { window.matchMedia = originale })

  it('sul desktop del coach: contenuto a sinistra, azioni e assegnazioni a destra', async () => {
    schermo(true)
    ctrl.stato = { sections: HYROX, assegnazioni: assegnazione() }
    const { container } = apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    const disposizione = container.querySelector('[data-disposizione="desktop"]')
    expect(disposizione).not.toBeNull()
    const destra = within(disposizione.querySelector('[data-colonna="destra"]'))
    expect(destra.getByRole('button', { name: /Assegna ad atleta/ })).toBeInTheDocument()
    expect(destra.getByText('Assegnato a')).toBeInTheDocument()
    const sinistra = disposizione.querySelector('[data-colonna="sinistra"]')
    expect(sinistra.querySelector('[data-blocchi]')).not.toBeNull()
    // 05/12/2026: niente riga di testata. La freccia sta accanto al titolo,
    // TV e menu in cima alla colonna delle azioni; gli esercizi su una riga.
    expect(within(sinistra).getByRole('button', { name: 'Torna indietro' })).toBeInTheDocument()
    expect(within(sinistra).getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(destra.getByRole('button', { name: 'Trasmetti in TV' })).toBeInTheDocument()
    expect(destra.getByRole('button', { name: 'Altre azioni' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Torna indietro' })).toHaveLength(1)
    expect(sinistra.querySelector('[data-riga-in-linea]')).not.toBeNull()
  })

  it('sul telefono resta com\'era', async () => {
    schermo(false)
    ctrl.stato = { sections: HYROX, assegnazioni: assegnazione() }
    const { container } = apri({ ruolo: 'admin', utente: 'coach' })
    await attendi()
    expect(container.querySelector('[data-disposizione="desktop"]')).toBeNull()
    expect(screen.getByRole('button', { name: /Assegna ad atleta/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Torna indietro' })).toBeInTheDocument()
    expect(container.querySelector('[data-riga-in-linea]')).toBeNull()
  })
})
