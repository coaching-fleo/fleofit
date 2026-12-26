import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Capacitor } from '@capacitor/core'

// L'iscrizione guidata (10/12/2026, «B+A»), una domanda per schermata, con la
// registrazione aperta (spec 2026-12-09, §4): tre scelte (Atleta · Coach ·
// Centro) per chi arriva senza un codice. Il finto client registra l'ordine
// delle scritture e fa comparire la riga `staff` solo dopo `iscrivimi_staff`,
// come il database vero. Era OnboardingScelta.test.jsx (la schermata unica).

const stato = vi.hoisted(() => ({ ordine: [], staff: [], esito: 'fatto', codici: [], rpc: {}, mail: true, centro: [] }))

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../test/fintoSupabase')
  const { vi: v } = await import('vitest')
  const f = fintoSupabase(() => ({
    athletes: f.chiamateA('athletes', 'upsert').map((c) => c.args[0]).slice(-1),
    staff: stato.staff,
    invitation_codes: stato.codici,
    centro_membri: stato.centro,
    athlete_workouts: [],
    notifications: [],
    ...stato.rpc,
  }))
  const fromVero = f.supabase.from
  f.supabase.from = (tabella) => {
    const c = fromVero(tabella)
    if (tabella !== 'athletes') return c
    return new Proxy(c, { get: (t, p) => (p === 'upsert' ? (...a) => { stato.ordine.push('upsert'); return t.upsert(...a) } : t[p]) })
  }
  const rpcVero = f.supabase.rpc
  f.supabase.rpc = v.fn((nome, args) => {
    if (nome === 'iscrivimi_staff') {
      stato.ordine.push('iscrivimi_staff')
      if (stato.esito === 'fatto') {
        stato.staff = [{ ruolo: 'coach' }]
        return Promise.resolve({ data: { stato: 'fatto', centro_id: args.p_tipo === 'centro' ? 'c1' : null }, error: null })
      }
      if (stato.esito === 'gia_staff') stato.staff = [{ ruolo: 'coach' }]
      if (stato.esito === 'gia_staff') return Promise.resolve({ data: { stato: 'gia_staff' }, error: null })
      if (stato.esito === 'errore') return Promise.resolve({ data: null, error: { code: '500', message: 'rete' } })
      if (stato.esito === 'chiusa') return Promise.resolve({ data: null, error: { code: '42501', message: 'registrazione chiusa' } })
      return Promise.resolve({ data: null, error: { code: 'PGRST202' } })
    }
    return rpcVero(nome, args)
  })
  f.supabase.functions.invoke = v.fn((nome) => {
    stato.ordine.push(nome)
    if (nome === 'richiesta-staff' && stato.mail === 'rete') return Promise.resolve({ data: null, error: { message: 'rete' } })
    return Promise.resolve({ data: nome === 'richiesta-staff' ? { inviata: stato.mail } : null, error: null })
  })
  const utente = {
    id: 'u9', email: 'nuovo@fleofit.it',
    user_metadata: { consenso: { versione: 1, il: '2026-11-02T10:00:00.000Z' } },
  }
  const ascoltatori = []
  f.supabase.auth.getSession = v.fn(() => Promise.resolve({ data: { session: { user: utente } } }))
  f.supabase.auth.onAuthStateChange = v.fn((cb) => {
    ascoltatori.push(cb)
    return { data: { subscription: { unsubscribe: v.fn() } } }
  })
  f.supabase.auth.updateUser = v.fn(async ({ data }) => {
    stato.ordine.push('updateUser')
    utente.user_metadata = { ...utente.user_metadata, ...data }
    ascoltatori.forEach((cb) => cb('USER_UPDATED', { user: { ...utente } }))
    return { data: { user: { ...utente } }, error: null }
  })
  return f
})

vi.mock('../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('@capacitor/network', () => ({
  Network: {
    getStatus: vi.fn(() => Promise.resolve({ connected: true })),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
  },
}))

const { VERSIONE_ACCORDO, VERSIONE_TERMINI } = await import('../lib/consenso')
const P = await import('../test/percorsoIscrizione')
const App = (await import('../App')).default

beforeEach(() => {
  window.history.pushState({}, '', '/')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  localStorage.clear()
  stato.ordine = []
  stato.staff = []
  stato.esito = 'fatto'
  stato.codici = []
  stato.rpc = {}
  stato.mail = true
  stato.centro = []
  finto.supabase.auth.updateUser.mockClear()
  finto.supabase.functions.invoke.mockClear()
  finto.chiamate.length = 0
  finto.supabase.rpc.mockClear()
})
// L'utente finto è uno solo, e `updateUser` gli lascia nome e ruolo: ogni test
// riparte da un utente che ha dato solo il consenso (i campi partono vuoti).
beforeEach(async () => {
  const { data } = await finto.supabase.auth.getSession()
  data.session.user.user_metadata = { consenso: { versione: 1, il: '2026-11-02T10:00:00.000Z' } }
})


const registered = () => finto.supabase.functions.invoke.mock.calls.filter(([, o]) => o?.body?.action === 'registered')
const datiSalvati = () => finto.supabase.auth.updateUser.mock.calls[0][0].data

/** Coach o Centro dall'inizio alla fine. */
async function iscriviStaff(utente, nome, { centro = 'Box Nord' } = {}) {
  await P.scegliRuolo(utente, nome)
  if (nome === 'Centro') {
    await utente.type(screen.getByLabelText('Nome del centro'), centro)
    await utente.click(P.continua())
  }
  await P.compilaFinoAlRiepilogo(utente, { staff: true })
  await P.entraDalRiepilogo(utente, { staff: true })
}

/** Atleta (scelta aperta) dall'inizio alla fine. */
async function iscriviAtleta(utente, opzioni) {
  await P.scegliRuolo(utente, 'Atleta')
  await P.compilaFinoAlRiepilogo(utente, opzioni)
  await P.entraDalRiepilogo(utente)
}

describe('Iscrizione guidata: chi sei', () => {
  it('senza codice: si parte da «Chi sei?» con tre scelte, Atleta predefinita, e una barra di 5 segmenti', async () => {
    render(<App />)
    const barra = await P.iscrizione()
    expect(barra).toHaveAttribute('aria-valuemax', '5')
    await P.titolo('Chi sei?')
    expect(screen.getAllByRole('radio')).toHaveLength(3)
    expect(P.scelta('Atleta')).toHaveAttribute('aria-checked', 'true')
    // Prima schermata: niente freccia indietro.
    expect(screen.queryByRole('button', { name: 'Indietro' })).not.toBeInTheDocument()
  })

  it('interruttore `centro` spento: solo Atleta e Coach', async () => {
    globalThis.funzioniSpente = ['centro']
    render(<App />)
    await P.iscrizione()
    await P.titolo('Chi sei?')
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
      expect.stringContaining('Atleta'), expect.stringContaining('Coach'),
    ])
    expect(screen.queryByText('Centro')).not.toBeInTheDocument()
  })

  it('Centro: chiede il nome del centro (massimo 60) e senza non va avanti', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await P.scegliRuolo(utente, 'Centro')
    expect(screen.getByLabelText('Nome del centro')).toHaveAttribute('maxlength', '60')
    await utente.click(P.continua())
    expect(await screen.findByRole('alert')).toHaveTextContent(/nome del centro/i)
    expect(screen.getByRole('heading', { name: 'Come si chiama?' })).toBeInTheDocument()
    await utente.type(screen.getByLabelText('Nome del centro'), 'Box Nord')
    await utente.click(P.continua())
    await P.titolo('Come ti chiami?')
  })

  it('la barra non salta cambiando ruolo: sempre 5 segmenti, e il nome sta al secondo per tutti', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await P.scegliRuolo(utente, 'Coach')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '5')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2')
    await utente.click(screen.getByRole('button', { name: 'Indietro' }))
    await P.scegliRuolo(utente, 'Atleta')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '5')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2')
  })

  it.each([
    ['con un codice già riscattato', () => { localStorage.setItem('pushfit_invite_code', 'ABCD1234'); stato.codici = [{ id: 'c1', code: 'ABCD1234' }] }],
    ['con un codice di coach tenuto in attesa', () => { localStorage.setItem('pushfit_invite_code', 'COACH123'); stato.rpc = { 'rpc:codice_invito_coach': { valido: true, coach: 'Federico', coach_id: 'c1', attuali: [] } } }],
    ['con interruttore spento', () => { globalThis.funzioniSpente = ['registrazione_aperta']; localStorage.setItem('pushfit_invite_code', 'ABCD1234'); stato.codici = [{ id: 'c1', code: 'ABCD1234' }] }],
  ])('%s: niente «Chi sei?», si parte dal nome (barra di 4)', async (_, prepara) => {
    prepara()
    render(<App />)
    await P.titolo('Come ti chiami?')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '4')
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
    expect(screen.queryByRole('heading', { name: 'Chi sei?' })).not.toBeInTheDocument()
  })

  it('codice rifiutato: le tre scelte restano', async () => {
    localStorage.setItem('pushfit_invite_code', 'SBAGLIATO1')
    stato.rpc = { 'rpc:codice_invito_coach': { valido: false }, 'rpc:riscatta_invito_centro': null }
    render(<App />)
    await P.titolo('Chi sei?')
    await screen.findByRole('radio', { name: /Centro/ })
    expect(screen.getAllByRole('radio')).toHaveLength(3)
  })

  it.each([[false, 3], [true, 0]])('profilo salvato senza ruolo (updateUser fallito), atleta di un centro %s: %i scelte (M6)', async (delCentro, scelte) => {
    if (delCentro) stato.centro = [{ centro_id: 'k1' }]
    await finto.supabase.from('athletes').upsert({ id: 'u9', name: 'Luca', surname: 'Bianchi' })
    render(<App />)
    await P.iscrizione()
    if (scelte) await screen.findByRole('radio', { name: /Centro/ })
    expect(screen.queryAllByRole('radio')).toHaveLength(scelte)
    // Il nome già salvato torna nei campi (dai metadati, se ci sono): si riparte da lì.
    if (!scelte) expect(screen.getByRole('heading', { name: 'Come ti chiami?' })).toBeInTheDocument()
  })
})

describe('Iscrizione guidata: le domande', () => {
  it('nome, cognome e data si controllano passo per passo, con gli stessi testi di prima', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await P.scegliRuolo(utente, 'Atleta')
    await utente.click(P.continua())
    expect(await screen.findByRole('alert')).toHaveTextContent('Scrivi il tuo nome.')
    await utente.type(screen.getByLabelText('Nome'), 'Luca')
    await utente.click(P.continua())
    expect(screen.getByRole('alert')).toHaveTextContent('Scrivi il tuo cognome.')
    await utente.type(screen.getByLabelText('Cognome'), 'Bianchi')
    await utente.click(P.continua())
    await P.titolo('La tua data di nascita')
    await utente.click(P.continua())
    expect(await screen.findByRole('alert')).toHaveTextContent('Manca la data di nascita.')
    // 31 febbraio: una data che non esiste.
    await utente.type(screen.getByLabelText('Giorno di nascita'), '31')
    await utente.type(screen.getByLabelText('Mese di nascita'), '02')
    await utente.type(screen.getByLabelText('Anno di nascita'), '1995')
    await utente.click(P.continua())
    expect(screen.getByRole('alert')).toHaveTextContent('Controlla la data di nascita.')
    expect(finto.chiamateA('athletes', 'upsert')).toHaveLength(0)
  })

  it('Atleta: peso e altezza si possono saltare, e si salvano vuoti', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await iscriviAtleta(utente)
    await waitFor(() => expect(finto.chiamateA('athletes', 'upsert')).toHaveLength(1))
    const riga = finto.chiamateA('athletes', 'upsert')[0].args[0]
    expect(riga).toMatchObject({ name: 'Luca', surname: 'Bianchi', birth_date: '1995-04-12', weight: null, height: null })
  })

  it('Atleta: peso e altezza scritti si salvano (virgola compresa)', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await iscriviAtleta(utente, { misure: { peso: '70,5', altezza: '178' } })
    await waitFor(() => expect(finto.chiamateA('athletes', 'upsert')).toHaveLength(1))
    expect(finto.chiamateA('athletes', 'upsert')[0].args[0]).toMatchObject({ weight: 70.5, height: 178 })
  })

  it.each(['Coach', 'Centro'])('%s: niente peso e altezza', async (nome) => {
    const utente = userEvent.setup()
    render(<App />)
    await P.scegliRuolo(utente, nome)
    if (nome === 'Centro') {
      await utente.type(screen.getByLabelText('Nome del centro'), 'Box Nord')
      await utente.click(P.continua())
    }
    await P.compilaFinoAlRiepilogo(utente, { staff: true })
    expect(screen.queryByText('Peso e altezza')).not.toBeInTheDocument()
  })

  it('dal riepilogo si cambia ruolo tenendo ciò che si è scritto, e si va solo dove manca qualcosa', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await P.scegliRuolo(utente, 'Atleta')
    await P.compilaFinoAlRiepilogo(utente)
    await utente.click(screen.getByRole('button', { name: /profilo/i }))
    await P.titolo('Chi sei?')
    await utente.click(P.scelta('Centro'))
    // Manca il nome del centro: si va lì, col bottone «Fatto».
    await P.titolo('Come si chiama?')
    await utente.type(screen.getByLabelText('Nome del centro'), 'Box Nord')
    await utente.click(screen.getByRole('button', { name: 'Fatto' }))
    // Poi l'accordo, l'unica cosa che manca ancora.
    await P.titolo('Termini e accordo sui dati')
    await utente.click(P.casellaTermini())
    await utente.click(P.casellaAccordo())
    await utente.click(screen.getByRole('button', { name: 'Fatto' }))
    await P.titolo('Tutto pronto, Luca')
    expect(screen.getByText('Luca Bianchi')).toBeInTheDocument()
    expect(screen.getByText('Box Nord')).toBeInTheDocument()
    expect(screen.getByText('12 aprile 1995')).toBeInTheDocument()
  })
})

describe('Iscrizione guidata: termini e accordo', () => {
  it('Atleta: senza i termini «Entra» resta spento; con la spunta salva `termini` (versione e data)', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await P.scegliRuolo(utente, 'Atleta')
    await P.compilaFinoAlRiepilogo(utente)
    expect(P.entra()).toBeDisabled()
    expect(screen.queryByRole('checkbox', { name: /accordo/i })).not.toBeInTheDocument()
    await utente.click(P.casellaTermini())
    expect(P.entra()).toBeEnabled()
    await utente.click(P.entra())
    await waitFor(() => expect(finto.supabase.auth.updateUser).toHaveBeenCalled())
    const dati = datiSalvati()
    expect(dati.termini.versione).toBe(VERSIONE_TERMINI)
    expect(Number.isNaN(Date.parse(dati.termini.il))).toBe(false)
    expect(dati.accordo).toBeUndefined()
  })

  it('Atleta invitato da un coach: anche lui accetta i termini', async () => {
    localStorage.setItem('pushfit_invite_code', 'ABCD1234')
    stato.codici = [{ id: 'c1', code: 'ABCD1234' }]
    const utente = userEvent.setup()
    render(<App />)
    await P.compilaFinoAlRiepilogo(utente)
    expect(P.entra()).toBeDisabled()
    await P.entraDalRiepilogo(utente)
    await waitFor(() => expect(finto.supabase.auth.updateUser).toHaveBeenCalled())
    expect(datiSalvati().termini.versione).toBe(VERSIONE_TERMINI)
    expect(datiSalvati().iscrizione).toBeUndefined()
    // Col codice c'è un coach da avvisare.
    expect(registered()).toHaveLength(1)
  })

  it.each(['Coach', 'Centro'])('%s: senza termini E accordo non si va avanti, e niente si salva', async (nome) => {
    const utente = userEvent.setup()
    render(<App />)
    await P.scegliRuolo(utente, nome)
    if (nome === 'Centro') {
      await utente.type(screen.getByLabelText('Nome del centro'), 'Box Nord')
      await utente.click(P.continua())
    }
    await P.compilaFinoAlRiepilogo(utente, { staff: true, accetta: false })
    expect(P.continua()).toBeDisabled()
    await utente.click(P.casellaAccordo())
    expect(P.continua()).toBeDisabled()
    await utente.click(P.casellaAccordo())
    await utente.click(P.casellaTermini())
    expect(P.continua()).toBeDisabled()
    await utente.click(P.casellaAccordo())
    expect(P.continua()).toBeEnabled()
    expect(finto.supabase.rpc).not.toHaveBeenCalledWith('iscrivimi_staff', expect.anything())
    expect(finto.chiamateA('athletes', 'upsert')).toHaveLength(0)
    expect(finto.supabase.auth.updateUser).not.toHaveBeenCalled()
  })

  it('Coach: salva `accordo` e `termini` nei metadati, insieme agli altri', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await iscriviStaff(utente, 'Coach')
    await waitFor(() => expect(finto.supabase.auth.updateUser).toHaveBeenCalled())
    const dati = datiSalvati()
    expect(dati.first_name).toBe('Luca')
    expect(dati.accordo.versione).toBe(VERSIONE_ACCORDO)
    expect(Number.isNaN(Date.parse(dati.accordo.il))).toBe(false)
    expect(dati.termini.versione).toBe(VERSIONE_TERMINI)
  })
})

describe('Iscrizione guidata: il salvataggio (le stesse chiamate di prima)', () => {
  it('Coach: upsert, poi iscrivimi_staff, poi richiesta-staff; il ruolo si aggiorna da solo; niente «registered»', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await iscriviStaff(utente, 'Coach')
    await waitFor(() => expect(JSON.parse(localStorage.getItem('pushfit_ruolo_u9'))).toBe('coach'))
    // Solo le scritture dell'iscrizione: la Home del coach, appena entrato, chiama altre funzioni.
    const ordine = stato.ordine.filter((x) => ['upsert', 'iscrivimi_staff', 'richiesta-staff', 'updateUser'].includes(x))
    expect(ordine).toEqual(['upsert', 'iscrivimi_staff', 'richiesta-staff', 'updateUser'])
    expect(registered()).toHaveLength(0)
    // Coach nuovo: la chiave del tutorial c'è, scritta senza caricare il motore.
    expect(JSON.parse(localStorage.getItem('pushfit_tutorial_u9'))).toEqual({ capitolo1: null, capitolo2: { tappa: null, stato: null }, cardChiusa: false })
    expect(screen.queryByRole('progressbar', { name: /quanto manca/i })).not.toBeInTheDocument()
  })

  it('Centro: manda il nome del centro (senza spazi in più) a iscrivimi_staff', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await iscriviStaff(utente, 'Centro', { centro: '  Box Nord  ' })
    await waitFor(() => expect(finto.supabase.rpc).toHaveBeenCalledWith('iscrivimi_staff', { p_tipo: 'centro', p_nome_centro: 'Box Nord' }))
  })

  it('Atleta senza codice: updateUser con iscrizione libera, niente staff e niente «registered»', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await iscriviAtleta(utente)
    await waitFor(() => expect(document.querySelector('nav')).toBeInTheDocument())
    expect(datiSalvati().iscrizione).toBe('libera')
    expect(datiSalvati().role).toBe('athlete')
    expect(stato.ordine).not.toContain('iscrivimi_staff')
    expect(registered()).toHaveLength(0)
  })

  it.each(['assente', 'errore'])('iscrivimi_staff «%s»: si entra da atleta, con l\'avviso e la richiesta da riprovare', async (esito) => {
    stato.esito = esito
    const utente = userEvent.setup()
    render(<App />)
    await iscriviStaff(utente, 'Coach')
    expect(await screen.findByText(/La richiesta da coach non è partita: puoi riprovare dal profilo/)).toBeInTheDocument()
    await waitFor(() => expect(document.querySelector('nav')).toBeInTheDocument())
    expect(JSON.parse(localStorage.getItem('pushfit_richiesta_staff_u9'))).toEqual({ tipo: 'coach' })
    expect(stato.ordine).not.toContain('richiesta-staff')
    // Per il database è un atleta libero: la Home deve saperlo (M5).
    expect(datiSalvati().iscrizione).toBe('libera')
  })

  it('iscrivimi_staff «chiusa» (interruttore spento sul server): resta sul riepilogo col messaggio, poi «Atleta» entra', async () => {
    stato.esito = 'chiusa'
    const utente = userEvent.setup()
    render(<App />)
    await iscriviStaff(utente, 'Coach')
    expect(await screen.findByRole('alert')).toHaveTextContent(/iscrizioni da coach e da centro sono chiuse/)
    expect(finto.supabase.auth.updateUser).not.toHaveBeenCalled()
    expect(localStorage.getItem('pushfit_richiesta_staff_u9')).toBeNull()
    await utente.click(screen.getByRole('button', { name: /profilo/i }))
    await utente.click(P.scelta('Atleta'))
    await P.titolo('Tutto pronto, Luca')
    await utente.click(P.entra())
    await waitFor(() => expect(document.querySelector('nav')).toBeInTheDocument())
    expect(datiSalvati().iscrizione).toBe('libera')
  })

  it('🔴 gia_staff (risposta persa): la mail parte lo stesso e la richiesta da riprovare si toglie', async () => {
    stato.esito = 'gia_staff'
    const utente = userEvent.setup()
    render(<App />)
    await iscriviStaff(utente, 'Coach')
    await waitFor(() => expect(stato.ordine).toContain('richiesta-staff'))
    expect(localStorage.getItem('pushfit_richiesta_staff_u9')).toBeNull()
    // Già staff: può essere un coach già iscritto, il capitolo 1 non parte.
    expect(localStorage.getItem('pushfit_tutorial_u9')).toBeNull()
  })

  it('mail senza risposta: flag per utente, riprovata in silenzio al prossimo avvio finché il server risponde', async () => {
    stato.mail = 'rete'
    const utente = userEvent.setup()
    const { unmount } = render(<App />)
    await iscriviStaff(utente, 'Coach')
    await waitFor(() => expect(JSON.parse(localStorage.getItem('pushfit_mail_staff_u9'))).toBe(true))
    unmount()
    // Avvio successivo: ora è coach con il profilo, il server risponde.
    stato.mail = true
    stato.ordine = []
    render(<App />)
    await waitFor(() => expect(stato.ordine).toContain('richiesta-staff'))
    await waitFor(() => expect(localStorage.getItem('pushfit_mail_staff_u9')).toBeNull())
  })
})

describe('Iscrizione guidata: il tasto indietro di Android', () => {
  it('tocca la freccia «Indietro» della schermata (che sta fuori da #root) e non cambia pagina', async () => {
    const { gestisciIndietro } = await import('../lib/indietroAndroid')
    const utente = userEvent.setup()
    const radice = document.createElement('div')
    radice.id = 'root'
    document.body.appendChild(radice)
    render(<App />, { container: radice })
    await P.scegliRuolo(utente, 'Atleta')
    // Il punto in cima allo schermo è la schermata dell'iscrizione.
    const schermata = document.querySelector('[data-iscrizione]')
    expect(radice.contains(schermata)).toBe(false)
    document.elementFromPoint = () => schermata
    const torna = vi.fn()
    const esito = gestisciIndietro({ puoTornare: true, torna, esci: vi.fn() })
    expect(esito).toBe('modale')
    expect(torna).not.toHaveBeenCalled()
    await P.titolo('Chi sei?')
    delete document.elementFromPoint
    radice.remove()
  })
})

// 26/12/2026, visto nel simulatore: con la tastiera aperta il primo tocco su
// «Continua» la chiudeva soltanto, la pagina si riallungava e il tocco andava
// perso. Sulla data pesa di più: la tastiera numerica non ha il tasto Invio.
describe('Iscrizione guidata: a tastiera aperta basta un tocco', () => {
  it('🔴 «Continua» e «Salta» non tolgono il fuoco al campo che si sta scrivendo', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await P.scegliRuolo(utente, 'Atleta')
    await utente.type(screen.getByLabelText('Nome'), 'Luca')
    await utente.type(screen.getByLabelText('Cognome'), 'Bianchi')
    await utente.click(P.continua())
    await P.titolo('La tua data di nascita')
    await utente.type(screen.getByLabelText('Giorno di nascita'), '12041995')

    // Nell'app nativa `App.jsx` chiude la tastiera al `touchstart` fuori dai campi:
    // questi bottoni devono restarne fuori, il resto della pagina no.
    const nativa = vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    try {
      fireEvent.touchStart(P.continua())
      expect(screen.getByLabelText('Anno di nascita')).toHaveFocus()
      // `fireEvent` torna false quando qualcuno ha chiamato preventDefault.
      expect(fireEvent.mouseDown(P.continua())).toBe(false)
      fireEvent.touchStart(screen.getByRole('heading', { name: 'La tua data di nascita' }))
      expect(screen.getByLabelText('Anno di nascita')).not.toHaveFocus()
    } finally {
      nativa.mockRestore()
    }

    await utente.click(P.continua())
    await P.titolo('Peso e altezza')
    expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Salta' }))).toBe(false)
  })
})
