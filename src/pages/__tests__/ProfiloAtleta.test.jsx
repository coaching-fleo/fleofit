import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, render, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'
import { TILE_GARMIN_CONNECT } from '../../lib/garmin'
import { ICONA_APPLE_HEALTH } from '../../lib/appleWatch'

// Il profilo dell'atleta «basic» (02/12/2026, spec 2026-12-02-scheda-atleta-e-profilo):
// titolo, avatar, nome, il coach, la nota del coach e due gruppi di righe.
// I dati stanno dietro le righe, in pagine loro: niente fogli dal basso.

const dati = await vi.hoisted(async () => ({ atleta: null, coach: null, garmin: [], iphone: false, centro: null, challenge: false }))
// Chi è rispetto al centro (piano 3): di solito il personal di oggi.
vi.mock('../../useCentroAtleta', () => ({ useCentroAtleta: () => dati.centro }))
// Salute c'è solo su iPhone: qui la si accende a comando, insieme all'interruttore `apple_watch`.
vi.mock('../../lib/saluteAllenamenti', () => ({
  saluteDisponibile: () => Promise.resolve(dati.iphone),
  chiediPermessoSalute: () => Promise.resolve(true),
  leggiAllenamentiNuovi: () => Promise.resolve({ allenamenti: [], ancora: null }),
  confermaAncora: () => Promise.resolve(),
}))
vi.mock('../../useFunzione', async (originale) => {
  const vero = await originale()
  // `challenge` (PUSHFIT CHALLENGE) acceso o spento a comando, come `apple_watch`.
  return { useFunzione: (nome) => (nome === 'apple_watch' ? dati.iphone : nome === 'challenge' ? dati.challenge : vero.useFunzione(nome)) }
})
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athletes: [dati.atleta], athlete_workouts: [], personal_records: [], 'rpc:stato_garmin': dati.garmin }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const AthleteDetail = (await import('../AthleteDetail')).default

function Indirizzo() {
  const { pathname, search } = useLocation()
  return <output aria-label="indirizzo">{pathname + search}</output>
}

function Dove() {
  const { pathname } = useLocation()
  return <p>Sei su {pathname}</p>
}

const monta = (percorso = '/profile', { role = 'athlete', user = { id: 'a1', email: 'a@f.it' } } = {}) => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user, role }}>
      <Indirizzo />
      <Routes>
        <Route path="/profile" element={<AthleteDetail />} />
        <Route path="/profile/:sezione" element={<AthleteDetail />} />
        <Route path="*" element={<Dove />} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>,
)
const attendi = () => screen.findByRole('heading', { level: 1, name: 'Marco Ferrero' })

beforeEach(() => {
  localStorage.clear()
  dati.atleta = { id: 'a1', name: 'Marco', surname: 'Ferrero', photo_url: null, notes: null }
  dati.garmin = []
  dati.iphone = false
  dati.centro = { tipo: 'personal', centri: [] }
  dati.challenge = false
  finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: { message: 'no' } }))
  finto.supabase.rpc.mockClear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('Il profilo basic', () => {
  it('ha le righe, e i dati non sono in pagina', async () => {
    monta()
    await attendi()
    for (const r of ['Come sto andando', 'Personal record', 'Modifica profilo', 'Impostazioni']) {
      expect(screen.getByRole('button', { name: r })).toBeInTheDocument()
    }
    expect(screen.queryByRole('heading', { name: 'Come stai andando' })).toBeNull()
    expect(screen.queryByLabelText('Altre azioni')).toBeNull()
    // Un titolo solo, il nome: «Profilo» non è un heading prima dell'h1.
    expect(screen.queryByRole('heading', { name: 'Profilo' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Modifica foto e dati' })).toBeInTheDocument()
  })

  it('la nota del coach sta sotto il nome, senza il marcatore della pausa', async () => {
    dati.atleta.notes = '[PAUSA: 2026-11-01]\nRiposo questa settimana'
    monta()
    await attendi()
    expect(screen.getByText('Dal tuo coach')).toBeInTheDocument()
    expect(screen.getByText('Riposo questa settimana')).toBeInTheDocument()
    expect(screen.queryByText(/\[PAUSA/)).toBeNull()
  })

  it('senza nota non c\'è «Dal tuo coach»', async () => {
    monta()
    await attendi()
    expect(screen.queryByText('Dal tuo coach')).toBeNull()
  })

  it('dice chi è il coach', async () => {
    finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: { nome: 'Federico' }, error: null }))
    monta()
    await attendi()
    expect(await screen.findByText('Coach Federico')).toBeInTheDocument()
  })

  it('senza coach non scrive niente, e mai «null»', async () => {
    monta()
    await attendi()
    await waitFor(() => expect(finto.supabase.functions.invoke).toHaveBeenCalled())
    expect(screen.queryByText(/^Coach/)).toBeNull()
    expect(screen.queryByText(/null/)).toBeNull()
  })

  // Riordinato il 21/12/2026: fuori i doppioni di Home e barra in basso.
  it('niente doppioni: Storico, Prossimi allenamenti e Aggiungi allenamento libero non ci sono', async () => {
    monta()
    await attendi()
    for (const r of ['Storico', 'Prossimi allenamenti', 'Aggiungi allenamento libero']) {
      expect(screen.queryByRole('button', { name: r })).toBeNull()
    }
    const progressi = screen.getByRole('region', { name: 'I miei progressi' })
    expect(within(progressi).getByRole('button', { name: 'Come sto andando' })).toBeInTheDocument()
    expect(within(progressi).getByRole('button', { name: 'Personal record' })).toBeInTheDocument()
  })

  it('«Impostazioni» porta alle impostazioni', async () => {
    monta()
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: 'Impostazioni' }))
    expect(screen.getByText('Sei su /settings')).toBeInTheDocument()
  })
})

describe('Le sotto-pagine del profilo', () => {
  it('/profile/andamento mostra i numeri, con un titolo solo', async () => {
    monta('/profile/andamento')
    expect(await screen.findByRole('heading', { level: 1, name: 'Come sto andando' })).toBeInTheDocument()
    expect(screen.getByText('30 giorni')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Andamento' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Come stai andando' })).toBeNull()
  })

  it('/profile/record mostra i record e il bottone per aggiungerne', async () => {
    monta('/profile/record')
    expect(await screen.findByRole('button', { name: /Aggiungi personal record/ })).toBeInTheDocument()
  })

  it('/profile/prossimi non c\'è più: torna al profilo', async () => {
    monta('/profile/prossimi')
    await attendi()
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile$/)
  })

  it('una sezione che non esiste torna al profilo', async () => {
    monta('/profile/boh')
    await attendi()
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile$/)
    expect(screen.getByRole('button', { name: 'Come sto andando' })).toBeInTheDocument()
  })

  it('uno staff su una sotto-pagina torna al suo /profile', async () => {
    dati.atleta = { ...dati.atleta, id: 'c1' }
    monta('/profile/andamento', { role: 'admin', user: { id: 'c1', email: 'c@f.it' } })
    await attendi()
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile$/)
    expect(screen.queryByRole('heading', { level: 1, name: 'Come sto andando' })).toBeNull()
  })

  it('«Torna indietro» riporta al profilo', async () => {
    monta('/profile/record')
    await userEvent.click(await screen.findByRole('button', { name: 'Torna indietro' }))
    expect(await screen.findByRole('button', { name: 'Come sto andando' })).toBeInTheDocument()
  })
})

// PUSHFIT CHALLENGE: dal 21/12/2026 sta in Home (CardChallengeHome). Nel
// profilo resta solo per l'atleta «solo centro», che come Home ha il centro.
describe('PUSHFIT CHALLENGE nel profilo', () => {
  it('interruttore spento: la riga non c\'è', async () => {
    monta()
    await attendi()
    expect(screen.queryByRole('button', { name: 'PUSHFIT CHALLENGE' })).toBeNull()
  })
  it('acceso, atleta del personal: la riga non c\'è, sta in Home', async () => {
    dati.challenge = true
    monta()
    await attendi()
    expect(screen.queryByRole('button', { name: 'PUSHFIT CHALLENGE' })).toBeNull()
  })
  it('acceso, atleta solo centro: la riga sta in «I miei progressi» e apre /challenge', async () => {
    dati.challenge = true
    dati.centro = { tipo: 'solo-centro', centri: [{ id: 'c1', nome: 'CrossFit Demo', stato: 'attivo' }] }
    monta()
    await attendi()
    const progressi = await screen.findByRole('region', { name: 'I miei progressi' })
    await userEvent.click(within(progressi).getByRole('button', { name: 'PUSHFIT CHALLENGE' }))
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/challenge$/)
  })
})

// «App e dispositivi connessi» (03/12/2026, sul modello di Runna): una riga in
// cima al profilo apre /profile/dispositivi, con Applicazioni, Calendari e Orologi.
describe('App e dispositivi connessi', () => {
  it('è la prima riga in cima, e apre la sua pagina', async () => {
    monta()
    await attendi()
    const cose = screen.getByRole('region', { name: 'Le mie cose' })
    const allenamento = screen.getByRole('region', { name: 'I miei progressi' })
    expect(cose.compareDocumentPosition(allenamento) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Sul profilo i dispositivi non si leggono: solo sulla loro pagina.
    expect(finto.supabase.rpc).not.toHaveBeenCalledWith('stato_garmin', expect.anything())
    await userEvent.click(screen.getByRole('button', { name: 'App e dispositivi connessi' }))
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile\/dispositivi$/)
    expect(await screen.findByRole('heading', { level: 1, name: 'App e dispositivi connessi' })).toBeInTheDocument()
  })

  it('sul web la pagina ha Orologi con Garmin, e niente Calendari (il calendario è solo nell\'app)', async () => {
    monta('/profile/dispositivi')
    await screen.findByRole('heading', { level: 1, name: 'App e dispositivi connessi' })
    const orologi = await screen.findByRole('region', { name: 'Orologi' })
    expect(orologi).toContainElement(screen.getByRole('button', { name: 'Garmin Connect, Non collegato' }))
    // Fuori da iPhone niente Salute: il gruppo Applicazioni non c'è.
    expect(screen.queryByRole('region', { name: 'Applicazioni' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Calendari' })).toBeNull()
    // Garmin con la sua tile ufficiale, non un'icona nostra.
    expect(orologi.querySelector('img').getAttribute('src')).toBe(TILE_GARMIN_CONNECT)
  })

  // Il calendario del telefono sta qui dal 03/12/2026 (prima in Impostazioni).
  it('nell\'app: Calendari dopo Orologi, con l\'interruttore «Calendario del telefono»', async () => {
    const { Capacitor } = await import('@capacitor/core')
    const prima = { n: Capacitor.isNativePlatform, p: Capacitor.getPlatform, a: Capacitor.isPluginAvailable }
    Capacitor.isNativePlatform = () => true
    Capacitor.getPlatform = () => 'ios'
    Capacitor.isPluginAvailable = () => false
    try {
      monta('/profile/dispositivi')
      const orologi = await screen.findByRole('region', { name: 'Orologi' })
      const calendari = await screen.findByRole('region', { name: 'Calendari' })
      expect(calendari).toContainElement(screen.getByRole('switch', { name: 'Calendario del telefono' }))
      // L'ordine del committente: Orologi, poi Calendari.
      expect(orologi.compareDocumentPosition(calendari) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    } finally {
      Capacitor.isNativePlatform = prima.n
      Capacitor.getPlatform = prima.p
      Capacitor.isPluginAvailable = prima.a
    }
  })

  it('su iPhone: Applicazioni in cima, «Apple Health» con l\'icona ufficiale, e apre il suo foglio', async () => {
    dati.iphone = true
    monta('/profile/dispositivi')
    const app = await screen.findByRole('region', { name: 'Applicazioni' })
    const orologi = await screen.findByRole('region', { name: 'Orologi' })
    expect(app.compareDocumentPosition(orologi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const riga = screen.getByRole('button', { name: 'Apple Health, Non collegato' })
    expect(riga.querySelector('img').getAttribute('src')).toBe(ICONA_APPLE_HEALTH)
    await userEvent.click(riga)
    expect(await screen.findByRole('dialog', { name: 'Apple Watch' })).toBeInTheDocument()
  })

  it('Garmin apre il suo foglio', async () => {
    dati.garmin = [{ stato: 'attivo', collegato_at: '2026-11-03T10:00:00Z', permessi: [], invia_workout: true }]
    monta('/profile/dispositivi')
    await userEvent.click(await screen.findByRole('button', { name: /Garmin Connect, Collegato/ }))
    expect(await screen.findByRole('dialog', { name: 'Garmin Connect' })).toBeInTheDocument()
  })

  it('senza la funzione SQL (PGRST202) niente Orologi', async () => {
    dati.garmin = { error: { code: 'PGRST202' } }
    monta('/profile/dispositivi')
    await screen.findByRole('heading', { level: 1, name: 'App e dispositivi connessi' })
    await waitFor(() => expect(finto.supabase.rpc).toHaveBeenCalledWith('stato_garmin', { atleta: 'a1' }))
    expect(screen.queryByRole('region', { name: 'Orologi' })).toBeNull()
  })

  it('🔴 il ritorno da Garmin: il messaggio, e il parametro sparisce', async () => {
    monta('/profile/dispositivi?garmin=ok')
    await waitFor(() => expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile\/dispositivi$/))
    expect(await screen.findByText(/Garmin collegato/)).toBeInTheDocument()
  })
})

// Il flicker (03/12/2026): il profilo e le sotto-pagine sono la stessa pagina, e
// passare dall'una all'altra ricaricava l'atleta (il segnaposto della scheda).
describe('Avanti e indietro nel profilo', () => {
  it('🔴 entrando e tornando non si ricarica niente, e la pagina non sparisce', async () => {
    monta()
    await attendi()
    const letture = () => finto.chiamate.filter(c => c.tabella === 'athletes').length
    const prima = letture()
    await userEvent.click(screen.getByRole('button', { name: 'App e dispositivi connessi' }))
    expect(document.querySelector("[data-scheletro-scheda]")).toBeNull()
    await screen.findByRole('heading', { level: 1, name: 'App e dispositivi connessi' })
    await userEvent.click(screen.getByRole('button', { name: 'Torna indietro' }))
    expect(document.querySelector("[data-scheletro-scheda]")).toBeNull()
    await attendi()
    expect(letture()).toBe(prima)
  })

  it('avanti entra da destra, indietro da sinistra; alla prima apertura nessuno dei due', async () => {
    monta()
    const contenuto = () => screen.getByRole('heading', { level: 1 }).closest('.flex-col.gap-7')
    await attendi()
    expect(contenuto()).not.toHaveClass('passo-entra')
    expect(contenuto()).not.toHaveClass('ritorno-entra')
    await userEvent.click(screen.getByRole('button', { name: 'Come sto andando' }))
    await screen.findByRole('heading', { level: 1, name: 'Come sto andando' })
    expect(contenuto()).toHaveClass('passo-entra')
    await userEvent.click(screen.getByRole('button', { name: 'Torna indietro' }))
    await attendi()
    expect(contenuto()).toHaveClass('ritorno-entra')
  })
})

// Tornando da una voce il profilo riprende dov'era (03/12/2026): «Torna indietro»
// è un indietro nella history, e il profilo rimette lo scorrimento segnato.
describe('Il profilo si ricorda dov\'eri', () => {
  it('🔴 scorro, entro in una voce, torno: lo scorrimento torna dov\'era', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    monta()
    await attendi()
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true })
    window.dispatchEvent(new Event('scroll'))
    await userEvent.click(screen.getByRole('button', { name: 'Personal record' }))
    await screen.findByRole('heading', { level: 1, name: 'Personal record' })
    // Nella sotto-pagina si scorre altrove: non deve cambiare il punto del profilo.
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    window.dispatchEvent(new Event('scroll'))
    scrollTo.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'Torna indietro' }))
    await attendi()
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile$/)
    expect(scrollTo).toHaveBeenCalledWith(0, 640)
    scrollTo.mockRestore()
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  })

  it('«Torna indietro» da una voce aperta direttamente porta al profilo', async () => {
    monta('/profile/record')
    await userEvent.click(await screen.findByRole('button', { name: 'Torna indietro' }))
    await attendi()
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile$/)
  })
})

// L'atleta solo centro (piano 3, spec §3 e §4): nessuna sezione pensata per il
// personal, nessun coach che non ha. Lo Storico, dove stanno le lezioni, è nella
// barra in basso (dal 21/12/2026 non più anche qui).
describe('Il profilo dell\'atleta solo centro', () => {
  beforeEach(() => { dati.centro = { tipo: 'solo-centro', centri: [{ id: 'c1', nome: 'CrossFit Demo', stato: 'attivo' }] } })

  it('niente voci del personal', async () => {
    monta()
    await attendi()
    expect(screen.getByRole('button', { name: 'Impostazioni' })).toBeInTheDocument()
    for (const r of ['Come sto andando', 'Prossimi allenamenti', 'Personal record', 'Aggiungi allenamento libero']) {
      expect(screen.queryByRole('button', { name: r })).toBeNull()
    }
  })

  it('niente «Coach …», anche con un nome salvato sul telefono', async () => {
    localStorage.setItem('pushfit_coach_a1', JSON.stringify('Federico Leo'))
    monta()
    await attendi()
    expect(screen.queryByText(/^Coach /)).toBeNull()
  })

  it('centro + personal: il profilo di sempre', async () => {
    dati.centro = { tipo: 'entrambi', centri: [{ id: 'c1', nome: 'CrossFit Demo', stato: 'attivo' }] }
    monta()
    await attendi()
    expect(screen.getByRole('button', { name: 'Come sto andando' })).toBeInTheDocument()
  })
})

// Le lezioni del centro restano fuori dalle pagine del profilo (Oggi, Prossimi,
// Come sto andando): da lì si apriva il segnaposto senza `?lezione=`, e si poteva
// scrivere su un'altra lezione o eliminarne la riga (revisione del piano 3).
describe('Il profilo e le lezioni del centro', () => {
  const filtriLezione = () => finto.chiamateA('athlete_workouts', 'is').map(c => c.args)

  it('il proprio profilo non legge le righe delle lezioni', async () => {
    finto.chiamate.length = 0
    dati.centro = { tipo: 'entrambi', centri: [{ id: 'c1', nome: 'CrossFit Demo', stato: 'attivo' }] }
    monta()
    await attendi()
    await waitFor(() => expect(filtriLezione()).toContainEqual(['lezione_id', null]))
  })

  it('lo staff che guarda vede tutto, come prima', async () => {
    finto.chiamate.length = 0
    monta('/profile', { role: 'admin' })
    await attendi()
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'select').length).toBeGreaterThan(0))
    expect(filtriLezione()).toEqual([])
  })
})

// Il piè di pagina legale (06/12/2026): per l'atleta in fondo al profilo.
describe('Termini e privacy in fondo al profilo', () => {
  it('ci sono, dopo «Account», e aprono le due pagine', async () => {
    const apri = vi.spyOn(window, 'open').mockImplementation(() => null)
    monta()
    await attendi()
    const piede = screen.getByRole('navigation', { name: 'Note legali' })
    const account = screen.getByRole('region', { name: 'Account' })
    // Dopo il gruppo «Account»: è l'ultima cosa della pagina.
    expect(account.compareDocumentPosition(piede) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Termini e condizioni' }))
    expect(apri).toHaveBeenLastCalledWith('https://pushfit.it/termini', '_blank', 'noopener')
    await userEvent.click(screen.getByRole('button', { name: 'Informativa privacy' }))
    expect(apri).toHaveBeenLastCalledWith('https://pushfit.it/privacy', '_blank', 'noopener')
    // L'accordo art. 28 è dei coach, non dell'atleta.
    expect(screen.queryByRole('button', { name: 'Accordo sul trattamento dei dati' })).toBeNull()
  })

  it('non sta nelle sotto-pagine', async () => {
    monta('/profile/record')
    await screen.findByRole('heading', { level: 1, name: 'Personal record' })
    expect(screen.queryByRole('navigation', { name: 'Note legali' })).toBeNull()
  })
})
