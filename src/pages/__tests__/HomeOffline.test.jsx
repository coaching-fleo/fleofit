import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina, oggi } from '../../test/montaPagina'
import { CHIAVE_CODA, chiaveCacheWorkout } from '../../lib/offlineQueue'
import { CARD } from '../../lib/stiliCard'

// Perché questi test esistono
// ────────────────────────────
// BACKLOG #19. La coda offline è l'unico punto dell'app dove un guasto costa
// DATI: un workout completato senza rete vive solo in localStorage finché la
// linea non torna. Il 25-26/08/2026 ci sono stati trovati quattro difetti, tutti
// invisibili (CLAUDE.md §9-quater). I test unitari coprono src/lib/offlineQueue,
// ma il PERCORSO — completo un workout, non c'è rete, l'azione finisce in coda,
// la modale si chiude — non era coperto da niente.
//
// Il montaggio di Home è diventato possibile il 26/08, quando si è scoperto che
// il blocco non erano i finti supabase e router ma un localStorage rotto in
// jsdom, e che serviva anche registerPlugin nel finto @capacitor/core.

const ctrl = await vi.hoisted(async () => ({ connesso: { valore: true }, fetchFallisce: { valore: false }, stato: { valore: 'pending' }, notifiche: { valore: [] } }))
const rete = ctrl

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  const giorno = new Date().toISOString().split('T')[0]
  return fintoSupabase(
    () => ({
      athlete_workouts: [{
        id: 'aw1', completed_date: giorno, status: ctrl.stato.valore,
        notes: ctrl.stato.valore === 'completed' ? '[RPE: 7/10]\nGambe pesanti' : null,
        workouts: { id: 'w1', title: 'Hyrox Forza', sections: { category: 'Hyrox', blocks: [] } },
      }],
      notifications: ctrl.notifiche.valore,
    }),
    { erroreSu: () => (ctrl.fetchFallisce.valore ? ['athlete_workouts'] : []) },
  )
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: rete.connesso.valore })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))

const Home = (await import('../Home')).default

const attendiCaricamento = () => waitFor(() => expect(screen.getByRole('heading', { name: 'Hyrox Forza' })).toBeInTheDocument())
const coda = () => JSON.parse(window.localStorage.getItem(CHIAVE_CODA) || 'null')

beforeEach(() => {
  rete.connesso.valore = true
  ctrl.fetchFallisce.valore = false
  ctrl.stato.valore = 'pending'
  ctrl.notifiche.valore = []
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('Home mostra il workout di oggi', () => {
  it('lo elenca e lo conta come da fare', async () => {
    montaPagina(<Home />)
    await attendiCaricamento()
    // La carta Trio arriva da DatiAtleta (pigro, dopo la lettura Garmin): dal 05/12/2026
    // l'allenamento da fare si legge nella frase, e «Fatti» non mostra uno zero.
    expect(await screen.findByText(/^1 allenamento in programma/, {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Fatti: nessun dato' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Completa$/ })).toBeInTheDocument()
  })

  it('senza rete avvisa che si può comunque salvare', async () => {
    rete.connesso.valore = false
    montaPagina(<Home />)
    await waitFor(() => expect(screen.getByText('Modalità Offline')).toBeInTheDocument())
  })
})

describe('completare un workout senza rete', () => {
  it('accoda l azione con l RPE dentro le note', async () => {
    rete.connesso.valore = false
    montaPagina(<Home />)
    await attendiCaricamento()

    await userEvent.click(screen.getByRole('button', { name: /^Completa$/ }))
    await userEvent.click(await screen.findByRole('button', { name: /Fatto!/ }))

    await waitFor(() => expect(coda()).toHaveLength(1))
    const azione = coda()[0]
    expect(azione.type).toBe('UPDATE_WORKOUT')
    expect(azione.payload.id).toBe('aw1')
    expect(azione.payload.status).toBe('completed')
    // L'RPE vive dentro notes come "[RPE: n/10]": è il formato che la web app
    // su main non conosce e che va preservato (CLAUDE.md §1.1).
    expect(azione.payload.notes).toMatch(/^\[RPE: \d+\/10\]/)
  })

  it('aggiorna anche la cache locale, così ricaricando resta completato', async () => {
    rete.connesso.valore = false
    window.localStorage.setItem(chiaveCacheWorkout('u1'), JSON.stringify([
      { id: 'aw1', completed_date: oggi(), status: 'pending', notes: null,
        workouts: { id: 'w1', title: 'Hyrox Forza', sections: { category: 'Hyrox' } } },
    ]))
    montaPagina(<Home />)
    await attendiCaricamento()

    await userEvent.click(screen.getByRole('button', { name: /^Completa$/ }))
    await userEvent.click(await screen.findByRole('button', { name: /Fatto!/ }))

    await waitFor(() => {
      const cache = JSON.parse(window.localStorage.getItem(chiaveCacheWorkout('u1')))
      expect(cache[0].status).toBe('completed')
    })
  })
})

describe('la cache corrotta non blocca più niente', () => {
  // 🔴 Questo è il guasto del 25/08 (CLAUDE.md §9-quater punto 4).
  // handleRpeSubmitHome faceva JSON.parse nudo sulla cache. Con un valore
  // illeggibile l'eccezione partiva DOPO setSavingRpe(true) e PRIMA di
  // setSavingRpe(false): la modale restava a girare per sempre e il
  // completamento appena inserito spariva. Sul ramo offline, cioè proprio
  // quando l'atleta non ha modo di capire cos'è successo.
  // ⚠️ La sequenza conta. Se il fetch RIESCE, scriviJson sovrascrive subito la
  // cache con dati validi e il valore corrotto non esiste più al momento del
  // clic: il test passerebbe per il motivo sbagliato, senza esercitare niente.
  // (Verificato il 26/08/2026 con una mutazione: la prima versione di questi
  // test non rilevava il bug che dicevano di coprire.)
  // Lo scenario vero è: l'app carica ONLINE e scrive la cache, qualcosa la
  // corrompe, POI cade la rete, POI l'atleta completa.
  it('la modale RPE si chiude invece di restare a girare', async () => {
    montaPagina(<Home />)
    await attendiCaricamento()

    window.localStorage.setItem(chiaveCacheWorkout('u1'), 'non-è-json{{{')
    rete.connesso.valore = false

    await userEvent.click(screen.getByRole('button', { name: /^Completa$/ }))
    await userEvent.click(await screen.findByRole('button', { name: /Fatto!/ }))

    // Prima della correzione l'eccezione partiva DOPO setSavingRpe(true) e
    // PRIMA di setSavingRpe(false): la modale restava a girare per sempre.
    await waitFor(() => expect(screen.queryByRole('button', { name: /Fatto!/ })).not.toBeInTheDocument())
  })

  it('e il completamento finisce comunque in coda, invece di sparire', async () => {
    montaPagina(<Home />)
    await attendiCaricamento()

    window.localStorage.setItem(chiaveCacheWorkout('u1'), 'non-è-json{{{')
    rete.connesso.valore = false

    await userEvent.click(screen.getByRole('button', { name: /^Completa$/ }))
    await userEvent.click(await screen.findByRole('button', { name: /Fatto!/ }))

    await waitFor(() => expect(coda()).toHaveLength(1))
    expect(coda()[0].payload.status).toBe('completed')
  })

  it('il valore illeggibile viene rimosso, non lasciato lì per sempre', async () => {
    // Qui il fetch DEVE fallire, o scriviJson sovrascriverebbe la cache con
    // dati validi e il ramo di riparazione non verrebbe mai eseguito.
    ctrl.fetchFallisce.valore = true
    window.localStorage.setItem(chiaveCacheWorkout('u1'), '{rotto')
    montaPagina(<Home />)

    // Senza rimozione, ogni caricamento successivo ritroverebbe lo stesso
    // valore rotto: la modalità offline non ripartirebbe mai più.
    await waitFor(() => expect(window.localStorage.getItem(chiaveCacheWorkout('u1'))).toBeNull())
  })
})

describe('scompletare un workout senza rete', () => {
  // annullaCompletamento ha lo stesso JSON.parse nudo che bloccava la modale
  // RPE, e lo stesso ramo offline. Senza questo test la correzione lì non era
  // coperta da niente (verificato per mutazione il 26/08/2026).
  it('accoda il ritorno a "da fare" anche con la cache corrotta', async () => {
    ctrl.stato.valore = 'completed'
    montaPagina(<Home />)
    await attendiCaricamento()

    window.localStorage.setItem(chiaveCacheWorkout('u1'), 'non-è-json{{{')
    rete.connesso.valore = false

    // Dal 20/12/2026 niente conferma: si torna da fare subito, con «Annulla».
    // La scrittura parte allo scadere dell'avviso (5 s).
    await userEvent.click(screen.getByRole('button', { name: /^Segna da fare$/ }))
    expect(await screen.findByText('Allenamento rimesso da fare')).toBeInTheDocument()

    await waitFor(() => expect(coda()).toHaveLength(1), { timeout: 7000 })
    expect(coda()[0].payload.status).toBe('pending')
  }, 10000)

  it('«Annulla» lo rimette fatto e non scrive niente', async () => {
    ctrl.stato.valore = 'completed'
    montaPagina(<Home />)
    await attendiCaricamento()
    rete.connesso.valore = false
    window.localStorage.removeItem(CHIAVE_CODA)

    await userEvent.click(screen.getByRole('button', { name: /^Segna da fare$/ }))
    expect(await screen.findByRole('button', { name: /^Completa$/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Annulla' }))

    expect(await screen.findByRole('button', { name: /^Segna da fare$/ })).toBeInTheDocument()
    expect(screen.queryByText('Allenamento rimesso da fare')).toBeNull()
    expect(coda()).toBeNull()
  })

  it('lasciando la Home prima che l\'avviso scada, la scrittura parte lo stesso', async () => {
    ctrl.stato.valore = 'completed'
    const { unmount } = montaPagina(<Home />)
    await attendiCaricamento()
    rete.connesso.valore = false

    await userEvent.click(screen.getByRole('button', { name: /^Segna da fare$/ }))
    unmount()

    await waitFor(() => expect(coda()).toHaveLength(1))
    expect(coda()[0].payload.status).toBe('pending')
  })
})

describe('la sincronizzazione al ritorno della rete', () => {
  // processOfflineQueue è l'ultimo pezzo del percorso offline che non aveva
  // test, ed è quello che manda DAVVERO i dati al server: se si ferma, i
  // workout completati senza rete non arrivano mai al coach.
  const azione = (id, status = 'completed') => ({
    type: 'UPDATE_WORKOUT', payload: { id, status, notes: '[RPE: 6/10]\n' }, ts: 1,
  })

  it('svuota la coda mandando le azioni a Supabase', async () => {
    window.localStorage.setItem(CHIAVE_CODA, JSON.stringify([azione('aw1')]))
    montaPagina(<Home />)
    await attendiCaricamento()

    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'update').length).toBeGreaterThan(0))
    await waitFor(() => expect(coda()).toEqual([]))
  })

  it('tiene in coda quello che il server rifiuta, invece di perderlo', async () => {
    ctrl.fetchFallisce.valore = true
    window.localStorage.setItem(CHIAVE_CODA, JSON.stringify([azione('aw1')]))
    montaPagina(<Home />)

    // ⚠️ Aspettare che la coda abbia un elemento non proverebbe NIENTE: ce l'ha
    // già in partenza, quindi l'asserzione passerebbe prima ancora che la
    // sincronizzazione parta. (Errore commesso il 26/08/2026 e trovato per
    // mutazione.) Si aspetta che il tentativo sia AVVENUTO, poi si guarda la coda.
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'update').length).toBeGreaterThan(0))
    await waitFor(() => expect(window.localStorage.getItem(CHIAVE_CODA)).not.toBeNull())
    expect(coda()).toHaveLength(1)
    expect(coda()[0].payload.id).toBe('aw1')
  })

  it('🔴 una voce malformata non deve bloccare tutta la coda', async () => {
    // Basta un null dentro l'array — JSON valido, quindi leggiCoda lo lascia
    // passare — perché `action.type` lanci. E siccome setSyncingQueue(false)
    // non sta in un finally, il banner "Sincronizzazione in corso..." resta a
    // girare per sempre e il workout valido che segue non parte mai.
    window.localStorage.setItem(CHIAVE_CODA, JSON.stringify([null, azione('aw1')]))
    montaPagina(<Home />)
    await attendiCaricamento()

    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'update').length).toBeGreaterThan(0))
    await waitFor(() => expect(coda()).toEqual([]))
    expect(screen.queryByText(/Sincronizzazione in corso/i)).not.toBeInTheDocument()
  })
})

describe('il conteggio delle notifiche non lette è DERIVATO, non tenuto a mano', () => {
  // BACKLOG #21. Prima unreadCount era uno stato separato, allineato a mano in
  // sei punti insieme al badge: bastava dimenticarne uno perché il numero
  // mostrato e le notifiche divergessero. Ora si calcola da `notifications`,
  // quindi la divergenza è impossibile per costruzione.
  const notifica = (id, letta) => ({
    id, user_id: 'u1', title: 'T' + id, message: 'm', route: null,
    is_read: letta, created_at: '2026-08-26T08:00:00Z',
  })

  it('mostra quante ne restano da leggere', async () => {
    ctrl.notifiche.valore = [notifica('n1', false), notifica('n2', false), notifica('n3', true)]
    montaPagina(<Home />)
    // Il badge a schermo è un pallino senza numero: il conteggio vive
    // nell'aria-label, che è l'unico posto da cui un lettore di schermo può
    // saperlo. Se sparisce di lì, l'informazione è persa per chi non vede.
    await waitFor(() => expect(screen.getByLabelText(/centro notifiche, 2 da leggere/i)).toBeInTheDocument())
  })

  it('a zero non lette non mostra nessun contatore', async () => {
    ctrl.notifiche.valore = [notifica('n1', true)]
    montaPagina(<Home />)
    await attendiCaricamento()
    expect(screen.queryByLabelText(/da leggere/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/Apri il centro notifiche/i)).toBeInTheDocument()
  })

  it('segnando tutte come lette il contatore va a zero', async () => {
    ctrl.notifiche.valore = [notifica('n1', false), notifica('n2', false)]
    montaPagina(<Home />)
    await attendiCaricamento()

    await userEvent.click(screen.getByLabelText(/Apri il centro notifiche/i))
    await userEvent.click(await screen.findByRole('button', { name: /Segna come lette/i }))

    await waitFor(() => expect(screen.queryByLabelText(/centro notifiche, \d+ da leggere/i)).not.toBeInTheDocument())
  })
})

describe('La modale RPE entra come le altre', () => {
  // 🔴 È la modale più usata dell'app — la apre ogni completamento — ed è stata
  // l'ultima a non avere un'entrata: `animate-in fade-in zoom-in-[0.96]` viene
  // da tw-animate-css, che NON è installato e genera zero CSS.
  // ⚠️ Porta anche `-translate-y-36` quando la tastiera sale. In Tailwind 4
  // quell'utility scrive la proprietà `translate`, non `transform`, quindi non
  // litiga con il keyframe — ma il test tiene ferma la classe che la trasporta:
  // perderla vorrebbe dire il campo note sotto la tastiera, senza errori.
  it('dichiara un keyframe che esiste, il velo che sfuma e lo spostamento tastiera', async () => {
    montaPagina(<Home />)
    await attendiCaricamento()
    await userEvent.click(screen.getByRole('button', { name: /^Completa$/ }))

    const carta = (await screen.findByRole('button', { name: /Fatto!/ })).closest('.modal-transition')
    expect(carta).not.toBeNull()
    expect([...carta.classList].some((c) => c.startsWith('animate-in'))).toBe(false)
    CARD.split(' ').forEach((classe) => expect(carta).toHaveClass(classe))
    expect(carta).toHaveClass('transition-transform')
    expect(carta.parentElement).toHaveClass('velo-in')
  })
})
