import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'
import { montaPagina, UTENTE } from '../../test/montaPagina'
import { TESTO_CONSENSO_GARMIN, TILE_GARMIN_CONNECT, MESSAGGI_ESITO, GARMIN_IN_ARRIVO } from '../../lib/garmin'

// Perché questi test esistono
// ────────────────────────────
// La riga Garmin in Impostazioni va in produzione PRIMA della migrazione: senza
// `stato_garmin` (PGRST202) non deve esserci, né rotta né con un errore
// (Review Focus 2). E il consenso è separato: «Collega» resta spento finché la
// casella non è spuntata, perché è quella spunta a renderlo un consenso.

const ctrl = await vi.hoisted(async () => ({ stato: { valore: [] }, atleti: { valore: [] } }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ 'rpc:stato_garmin': ctrl.stato.valore, athletes: ctrl.atleti.valore }))
})

vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/push-notifications', () => ({
  PushNotifications: {
    checkPermissions: vi.fn(() => Promise.resolve({ receive: 'prompt' })),
    requestPermissions: vi.fn(() => Promise.resolve({ receive: 'granted' })),
    removeAllListeners: vi.fn(() => Promise.resolve()),
    addListener: vi.fn(() => Promise.resolve()),
    register: vi.fn(() => Promise.resolve()),
  },
}))
vi.mock('@capacitor-community/fcm', () => ({ FCM: { getToken: vi.fn(() => Promise.resolve({ token: 't' })) } }))
vi.mock('@capacitor/app', () => ({ App: { getInfo: vi.fn(() => Promise.resolve({ version: '1.1.0', build: '4' })) } }))
vi.mock('@capacitor/filesystem', () => ({ Filesystem: { writeFile: vi.fn() }, Directory: {}, Encoding: {} }))
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }))
// Statistiche d'uso: `traccia` finta.
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn(), rifiutoScelto: () => false, rifiutoDalBrowser: () => false, impostaRifiutoStatistiche: vi.fn() }))
const { traccia } = await import('../../lib/avvioStatistiche')

const Settings = (await import('../Settings')).default

/** Mostra l'indirizzo corrente, per vedere che il `?garmin=` sparisce. */
function Indirizzo() {
  const l = useLocation()
  return <output data-testid="indirizzo">{l.pathname + l.search}</output>
}

// Dal 03/12/2026 l'atleta ha Garmin nel profilo (src/useDispositivi.jsx, test in
// ProfiloAtleta.test.jsx): in Impostazioni resta il coach che si allena, con la
// riga in `athletes`. La logica è la stessa, questi test la coprono da qui.
const COACH = { ...UTENTE, email: 'coach@fleofit.it' }
const montaAtleta = (opzioni = {}) => {
  ctrl.atleti.valore = [{ id: UTENTE.id }]
  return montaPagina(<><Settings /><Indirizzo /></>, { role: 'coach', user: COACH, ...opzioni })
}

const COLLEGATO = [{ stato: 'attivo', collegato_at: '2026-11-03T10:00:00Z', permessi: ['ACTIVITY_EXPORT', 'HEALTH_EXPORT'], invia_workout: true }]

beforeEach(() => {
  finto.chiamate.length = 0
  traccia.mockClear()
  window.localStorage.clear()
  ctrl.stato.valore = []
  ctrl.atleti.valore = []
  finto.supabase.rpc.mockClear()
  finto.supabase.functions.invoke.mockReset()
  finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: null }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('La riga Garmin in Impostazioni', () => {
  it('🔴 senza la funzione SQL (PGRST202) la riga non c\'è', async () => {
    ctrl.stato.valore = { error: { code: 'PGRST202' } }
    montaAtleta()
    await waitFor(() => expect(finto.supabase.rpc).toHaveBeenCalledWith('stato_garmin', { atleta: UTENTE.id }))
    // Un giro in più: lo stato si scrive dopo la risposta.
    await screen.findByRole('button', { name: /Informativa privacy/ })
    expect(screen.queryByText(/Garmin/)).not.toBeInTheDocument()
  })

  it('non collegato: «Collega» spento finché la casella del consenso è vuota', async () => {
    const utente = userEvent.setup()
    montaAtleta()
    const riga = await screen.findByRole('button', { name: /Garmin Connect/ })
    expect(within(riga).getByText('Non collegato')).toBeInTheDocument()

    await utente.click(riga)
    const foglio = await screen.findByRole('dialog', { name: 'Garmin Connect' })
    // 🔴 Linee guida di marchio Garmin: il collegamento si mostra col nome intero e
    // la tile ufficiale, mai ritoccata. Dal 09/11/2026 è una copia identica servita
    // da noi: un indirizzo esterno manderebbe a Garmin l'IP dell'atleta prima di
    // qualunque consenso (docs/memoria/garmin.md).
    const tile = within(foglio).getByRole('img', { name: 'Garmin Connect' })
    expect(tile.getAttribute('src')).toBe(TILE_GARMIN_CONNECT)
    expect(TILE_GARMIN_CONNECT).toMatch(/^\/garmin\//)
    expect(TILE_GARMIN_CONNECT).not.toMatch(/^(https?:)?\/\//)
    const collega = within(foglio).getByRole('button', { name: 'Collega' })
    expect(collega).toBeDisabled()

    await utente.click(within(foglio).getByRole('checkbox', { name: TESTO_CONSENSO_GARMIN }))
    expect(collega).toBeEnabled()

    // Senza `url` nella risposta niente si apre; qui conta cosa si chiede al server.
    await utente.click(collega)
    await waitFor(() => expect(finto.supabase.functions.invoke).toHaveBeenCalledWith('garmin-auth', {
      body: { azione: 'inizia', consenso: 1, ritorno: window.location.origin },
    }))
    // Il finto risponde senza `url`: non si resta zitti, lo dice un CustomAlert.
    expect(await screen.findByText(/Non siamo riusciti ad avviare il collegamento/)).toBeInTheDocument()
  })

  it('🔴 prima dell\'approvazione di Garmin (403 non_ancora): «Garmin in arrivo», non un errore', async () => {
    // Come supabase-js: un FunctionsHttpError con la Response in `context`.
    const errore = Object.assign(new Error('Edge Function returned a non-2xx status code'), {
      context: { status: 403, json: () => Promise.resolve({ error: 'non_ancora' }) },
    })
    finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: errore }))
    const utente = userEvent.setup()
    montaAtleta()
    await utente.click(await screen.findByRole('button', { name: /Garmin Connect/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Garmin Connect' })
    await utente.click(within(foglio).getByRole('checkbox', { name: TESTO_CONSENSO_GARMIN }))
    await utente.click(within(foglio).getByRole('button', { name: 'Collega' }))

    expect(await screen.findByText(GARMIN_IN_ARRIVO.titolo)).toBeInTheDocument()
    expect(screen.getByText(GARMIN_IN_ARRIVO.testo)).toBeInTheDocument()
    expect(screen.queryByText(/Non siamo riusciti ad avviare il collegamento/)).not.toBeInTheDocument()
  })

  it('collegato: data, permessi, e «Scollega» chiede conferma', async () => {
    ctrl.stato.valore = COLLEGATO
    const utente = userEvent.setup()
    montaAtleta()
    const riga = await screen.findByRole('button', { name: /Garmin Connect/ })
    expect(within(riga).getByText('Collegato · dal 3 nov 2026')).toBeInTheDocument()

    await utente.click(riga)
    const foglio = await screen.findByRole('dialog', { name: 'Garmin Connect' })
    expect(within(foglio).getByText('Hai autorizzato: attività, salute e recupero')).toBeInTheDocument()

    await utente.click(within(foglio).getByRole('button', { name: 'Scollega' }))
    expect(finto.supabase.functions.invoke).not.toHaveBeenCalled()
    // Dopo lo scollegamento la lettura fallisce: la riga deve restare, «Non collegato».
    ctrl.stato.valore = { error: { message: 'rete assente' } }
    await utente.click(await screen.findByRole('button', { name: 'Scollega Garmin' }))
    await waitFor(() => expect(finto.supabase.functions.invoke).toHaveBeenCalledWith('garmin-auth', {
      body: { azione: 'scollega' },
    }))
    expect(await screen.findByText('Garmin scollegato')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /Garmin Connect/ })).getByText('Non collegato')).toBeInTheDocument()
  })

  it('collegato: l\'interruttore dei workout c\'è; spegnerlo chiama garmin-training', async () => {
    ctrl.stato.valore = COLLEGATO
    finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: { ok: true, invia_workout: false }, error: null }))
    const utente = userEvent.setup()
    montaAtleta()
    await utente.click(await screen.findByRole('button', { name: /Garmin Connect/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Garmin Connect' })
    expect(within(foglio).getByText('Gli allenamenti che ti assegna il coach compaiono nel calendario di Garmin')).toBeInTheDocument()
    const sw = within(foglio).getByRole('switch', { name: 'Manda i workout all\'orologio' })
    expect(sw).toHaveAttribute('aria-checked', 'true')

    await utente.click(sw)
    await waitFor(() => expect(finto.supabase.functions.invoke).toHaveBeenCalledWith('garmin-training', {
      body: { azione: 'invia_workout', acceso: false },
    }))
    await waitFor(() => expect(sw).toHaveAttribute('aria-checked', 'false'))
    expect(within(foglio).getByText('Quelle già mandate per i prossimi giorni vengono tolte')).toBeInTheDocument()
  })

  it('🔴 un doppio tocco chiama garmin-training una volta sola', async () => {
    ctrl.stato.valore = COLLEGATO
    let rispondi
    finto.supabase.functions.invoke.mockImplementation(() => new Promise(r => { rispondi = () => r({ data: { ok: true }, error: null }) }))
    const utente = userEvent.setup()
    montaAtleta()
    await utente.click(await screen.findByRole('button', { name: /Garmin Connect/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Garmin Connect' })
    const sw = within(foglio).getByRole('switch', { name: 'Manda i workout all\'orologio' })
    await utente.click(sw)
    await utente.click(sw)
    expect(finto.supabase.functions.invoke).toHaveBeenCalledTimes(1)
    rispondi()
    await waitFor(() => expect(sw).toBeEnabled())
  })

  it('non collegato: nessun interruttore', async () => {
    const utente = userEvent.setup()
    montaAtleta()
    await utente.click(await screen.findByRole('button', { name: /Garmin Connect/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Garmin Connect' })
    expect(within(foglio).queryByRole('switch')).not.toBeInTheDocument()
  })

  it('🔴 se garmin-training fallisce l\'interruttore torna acceso e un avviso lo dice', async () => {
    ctrl.stato.valore = COLLEGATO
    finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: new Error('500') }))
    const utente = userEvent.setup()
    montaAtleta()
    await utente.click(await screen.findByRole('button', { name: /Garmin Connect/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Garmin Connect' })
    const sw = within(foglio).getByRole('switch', { name: 'Manda i workout all\'orologio' })
    await utente.click(sw)
    expect(await screen.findByText(/Non siamo riusciti a cambiare l'impostazione/)).toBeInTheDocument()
    expect(sw).toHaveAttribute('aria-checked', 'true')
  })

  it('da ricollegare: lo dice la riga, e il foglio offre «Collega di nuovo»', async () => {
    ctrl.stato.valore = [{ ...COLLEGATO[0], stato: 'da_ricollegare' }]
    const utente = userEvent.setup()
    montaAtleta()
    const riga = await screen.findByRole('button', { name: /Garmin Connect/ })
    expect(within(riga).getByText('Da ricollegare')).toBeInTheDocument()
    await utente.click(riga)
    const foglio = await screen.findByRole('dialog', { name: 'Garmin Connect' })
    expect(within(foglio).getByRole('button', { name: 'Collega di nuovo' })).toBeInTheDocument()
  })

  it('il coach che si allena (con il profilo atleta) ha la riga, come l\'atleta (18/11/2026)', async () => {
    ctrl.stato.valore = COLLEGATO
    ctrl.atleti.valore = [{ id: UTENTE.id }]
    montaPagina(<Settings />, { role: 'coach', user: { ...UTENTE, email: 'coach@fleofit.it' } })
    expect(await screen.findByRole('button', { name: /Garmin Connect/ })).toBeInTheDocument()
    expect(finto.supabase.rpc).toHaveBeenCalledWith('stato_garmin', { atleta: UTENTE.id })
  })

  it('staff senza profilo atleta e admin in «Simula atleta» non hanno la riga', async () => {
    ctrl.stato.valore = COLLEGATO
    const { unmount } = montaPagina(<Settings />, { role: 'coach', user: { ...UTENTE, email: 'coach@fleofit.it' } })
    await screen.findByRole('button', { name: /Informativa privacy/ })
    expect(screen.queryByText(/Garmin/)).not.toBeInTheDocument()
    unmount()

    window.localStorage.setItem('adminRoleOverride', 'athlete')
    montaPagina(<Settings />, { role: 'athlete' })
    await screen.findByRole('button', { name: /Informativa privacy/ })
    expect(screen.queryByText(/Garmin/)).not.toBeInTheDocument()
    expect(finto.supabase.rpc).not.toHaveBeenCalled()
  })

  it('statistiche: il ritorno da Garmin riuscito dice orologio_collegato «garmin»', async () => {
    ctrl.stato.valore = COLLEGATO
    montaAtleta({ percorso: '/settings?garmin=ok', rotta: '/settings' })
    await waitFor(() => expect(traccia.mock.calls).toEqual([['orologio_collegato', { tipo: 'garmin' }]]))
  })

  it('statistiche: il ritorno da Garmin con un errore NON conta come collegato', async () => {
    montaAtleta({ percorso: '/settings?garmin=errore&motivo=altro_account', rotta: '/settings' })
    await screen.findByText(MESSAGGI_ESITO.motivi.altro_account)
    // L'avviso d'errore manda `errore_mostrato` (spec §5.3): qui conta solo che non sia «collegato».
    expect(traccia.mock.calls.filter(([nome]) => nome === 'orologio_collegato')).toEqual([])
  })

  it('🔴 il ritorno da Garmin con un errore: il messaggio, e il parametro sparisce', async () => {
    montaAtleta({ percorso: '/settings?garmin=errore&motivo=altro_account', rotta: '/settings' })
    expect(await screen.findByText(MESSAGGI_ESITO.motivi.altro_account)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('indirizzo')).toHaveTextContent(/^\/settings$/))
  })

  it('🔴 l\'atleta non ha più la riga qui: sta nel profilo (03/12/2026)', async () => {
    ctrl.stato.valore = COLLEGATO
    montaPagina(<Settings />, { role: 'athlete' })
    await screen.findByRole('button', { name: /Informativa privacy/ })
    expect(screen.queryByText(/Garmin/)).not.toBeInTheDocument()
  })

  it('🔴 il ritorno da Garmin di un atleta si gira al profilo, con l\'esito', async () => {
    render(
      <MemoryRouter initialEntries={['/settings?garmin=ok']}>
        <AuthContext.Provider value={{ user: UTENTE, role: 'athlete' }}>
          <Routes><Route path="/settings" element={<Settings />} /><Route path="*" element={null} /></Routes>
          <Indirizzo />
        </AuthContext.Provider>
      </MemoryRouter>
    )
    await waitFor(() => expect(screen.getByTestId('indirizzo')).toHaveTextContent('/profile/dispositivi?garmin=ok'))
  })
})
