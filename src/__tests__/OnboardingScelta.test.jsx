import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Onboarding con la registrazione aperta (spec 2026-12-09, §4): tre scelte
// (Atleta · Coach · Centro) per chi arriva senza un codice. Il finto client
// registra l'ordine delle scritture e fa comparire la riga `staff` solo dopo
// `iscrivimi_staff`, come il database vero.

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

const { VERSIONE_ACCORDO } = await import('../lib/consenso')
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

const compila = async (utente) => {
  await utente.type(screen.getByLabelText('Nome'), 'Luca')
  await utente.type(screen.getByLabelText('Cognome'), 'Bianchi')
  fireEvent.change(screen.getByLabelText('Data di nascita'), { target: { value: '1995-04-12' } })
}
const conferma = () => screen.getByRole('button', { name: /inizia ad usare/i })
const accetta = (utente) => utente.click(screen.getByRole('checkbox', { name: /accordo sul trattamento dei dati/i }))
const scelta = (nome) => screen.getByRole('radio', { name: new RegExp(nome) })

describe('Onboarding: Atleta, Coach o Centro', () => {
  it('senza codice: tre scelte, Atleta predefinita; Centro chiede «Nome del centro»', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await screen.findByRole('button', { name: /inizia ad usare/i })
    expect(await screen.findAllByRole('radio')).toHaveLength(3)
    expect(scelta('Atleta')).toHaveAttribute('aria-checked', 'true')
    expect(screen.queryByLabelText('Nome del centro')).not.toBeInTheDocument()
    await utente.click(scelta('Centro'))
    const campo = screen.getByLabelText('Nome del centro')
    expect(campo).toHaveAttribute('maxlength', '60')
    await compila(utente)
    await utente.click(conferma())
    expect(await screen.findByRole('alert')).toHaveTextContent(/nome del centro/i)
    expect(finto.chiamateA('athletes', 'upsert')).toHaveLength(0)
  })

  it('con un codice già riscattato: nessuna scelta', async () => {
    localStorage.setItem('pushfit_invite_code', 'ABCD1234')
    stato.codici = [{ id: 'c1', code: 'ABCD1234' }]
    render(<App />)
    await screen.findByRole('button', { name: /inizia ad usare/i })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('con un codice di coach tenuto in attesa: nessuna scelta', async () => {
    localStorage.setItem('pushfit_invite_code', 'COACH123')
    stato.rpc = { 'rpc:codice_invito_coach': { valido: true, coach: 'Federico', coach_id: 'c1', attuali: [] } }
    render(<App />)
    await screen.findByRole('button', { name: /inizia ad usare/i })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('con interruttore spento: nessuna scelta', async () => {
    // Spento il cancello è quello di sempre: si arriva qui solo con un codice.
    globalThis.funzioniSpente = ['registrazione_aperta']
    localStorage.setItem('pushfit_invite_code', 'ABCD1234')
    stato.codici = [{ id: 'c1', code: 'ABCD1234' }]
    render(<App />)
    await screen.findByRole('button', { name: /inizia ad usare/i })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryAllByRole('radio')).toHaveLength(0)
  })

  it('Coach: upsert, poi iscrivimi_staff, poi richiesta-staff; il ruolo si aggiorna da solo; niente «registered»', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await screen.findAllByRole('radio')
    await utente.click(scelta('Coach'))
    await accetta(utente)
    await compila(utente)
    await utente.click(conferma())
    await waitFor(() => expect(JSON.parse(localStorage.getItem('pushfit_ruolo_u9'))).toBe('coach'))
    expect(stato.ordine.slice(0, 3)).toEqual(['upsert', 'iscrivimi_staff', 'richiesta-staff'])
    expect(stato.ordine.indexOf('updateUser')).toBeGreaterThan(stato.ordine.indexOf('richiesta-staff'))
    const registered = finto.supabase.functions.invoke.mock.calls.filter(([, o]) => o?.body?.action === 'registered')
    expect(registered).toHaveLength(0)
    expect(screen.queryByText('Completiamo il profilo!')).not.toBeInTheDocument()
  })

  it('Centro: manda il nome del centro a iscrivimi_staff', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await screen.findAllByRole('radio')
    await utente.click(scelta('Centro'))
    await utente.type(screen.getByLabelText('Nome del centro'), '  Box Nord  ')
    await accetta(utente)
    await compila(utente)
    await utente.click(conferma())
    await waitFor(() => expect(finto.supabase.rpc).toHaveBeenCalledWith('iscrivimi_staff', { p_tipo: 'centro', p_nome_centro: 'Box Nord' }))
  })

  it('Atleta senza codice: updateUser con iscrizione libera, niente staff e niente «registered»', async () => {
    const utente = userEvent.setup()
    render(<App />)
    await screen.findAllByRole('radio')
    await compila(utente)
    await utente.click(conferma())
    await waitFor(() => expect(document.querySelector('nav')).toBeInTheDocument())
    expect(finto.supabase.auth.updateUser.mock.calls[0][0].data.iscrizione).toBe('libera')
    expect(stato.ordine).not.toContain('iscrivimi_staff')
    const registered = finto.supabase.functions.invoke.mock.calls.filter(([, o]) => o?.body?.action === 'registered')
    expect(registered).toHaveLength(0)
  })

  it.each(['assente', 'errore'])('iscrivimi_staff «%s»: si entra da atleta, con l\'avviso e la richiesta da riprovare', async (esito) => {
    stato.esito = esito
    const utente = userEvent.setup()
    render(<App />)
    await screen.findAllByRole('radio')
    await utente.click(scelta('Coach'))
    await accetta(utente)
    await compila(utente)
    await utente.click(conferma())
    expect(await screen.findByText(/La richiesta da coach non è partita: puoi riprovare dal profilo/)).toBeInTheDocument()
    await waitFor(() => expect(document.querySelector('nav')).toBeInTheDocument())
    expect(JSON.parse(localStorage.getItem('pushfit_richiesta_staff_u9'))).toEqual({ tipo: 'coach' })
    expect(stato.ordine).not.toContain('richiesta-staff')
    // Per il database è un atleta libero: la Home deve saperlo (M5).
    expect(finto.supabase.auth.updateUser.mock.calls[0][0].data.iscrizione).toBe('libera')
  })

  it('iscrivimi_staff «chiusa» (interruttore spento sul server): resta qui col messaggio, poi «Atleta» entra', async () => {
    stato.esito = 'chiusa'
    const utente = userEvent.setup()
    render(<App />)
    await screen.findAllByRole('radio')
    await utente.click(scelta('Coach'))
    await accetta(utente)
    await compila(utente)
    await utente.click(conferma())
    expect(await screen.findByRole('alert')).toHaveTextContent(/iscrizioni da coach e da centro sono chiuse/)
    expect(finto.supabase.auth.updateUser).not.toHaveBeenCalled()
    expect(localStorage.getItem('pushfit_richiesta_staff_u9')).toBeNull()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
    await utente.click(scelta('Atleta'))
    await utente.click(conferma())
    await waitFor(() => expect(document.querySelector('nav')).toBeInTheDocument())
    expect(finto.supabase.auth.updateUser.mock.calls[0][0].data.iscrizione).toBe('libera')
  })

  it('🔴 gia_staff (risposta persa): la mail parte lo stesso e la richiesta da riprovare si toglie', async () => {
    stato.esito = 'gia_staff'
    const utente = userEvent.setup()
    render(<App />)
    await screen.findAllByRole('radio')
    await utente.click(scelta('Coach'))
    await accetta(utente)
    await compila(utente)
    await utente.click(conferma())
    await waitFor(() => expect(stato.ordine).toContain('richiesta-staff'))
    expect(localStorage.getItem('pushfit_richiesta_staff_u9')).toBeNull()
  })

  it('mail senza risposta: flag per utente, riprovata in silenzio al prossimo avvio finché il server risponde', async () => {
    stato.mail = 'rete'
    const utente = userEvent.setup()
    const { unmount } = render(<App />)
    await screen.findAllByRole('radio')
    await utente.click(scelta('Coach'))
    await accetta(utente)
    await compila(utente)
    await utente.click(conferma())
    await waitFor(() => expect(JSON.parse(localStorage.getItem('pushfit_mail_staff_u9'))).toBe(true))
    unmount()
    // Avvio successivo: ora è coach con il profilo, il server risponde.
    stato.mail = true
    stato.ordine = []
    render(<App />)
    await waitFor(() => expect(stato.ordine).toContain('richiesta-staff'))
    await waitFor(() => expect(localStorage.getItem('pushfit_mail_staff_u9')).toBeNull())
  })

  it.each([[false, 3], [true, 0]])('profilo salvato senza ruolo (updateUser fallito), atleta di un centro %s: %i scelte (M6)', async (delCentro, scelte) => {
    if (delCentro) stato.centro = [{ centro_id: 'k1' }]
    // L'utente finto è uno solo: i test di prima gli hanno dato un ruolo con updateUser.
    const { data } = await finto.supabase.auth.getSession()
    data.session.user.user_metadata = { consenso: { versione: 1, il: '2026-11-02T10:00:00.000Z' } }
    await finto.supabase.from('athletes').upsert({ id: 'u9', name: 'Luca', surname: 'Bianchi' })
    render(<App />)
    await screen.findByRole('button', { name: /inizia ad usare/i })
    if (scelte) {
      expect(await screen.findAllByRole('radio')).toHaveLength(scelte)
    } else {
      // La scelta è pigra (Suspense): si lascia il tempo di arrivare, se dovesse.
      await new Promise((r) => setTimeout(r, 300))
      expect(screen.queryAllByRole('radio')).toHaveLength(0)
    }
  })

  it('codice rifiutato: le tre scelte restano', async () => {
    localStorage.setItem('pushfit_invite_code', 'SBAGLIATO1')
    stato.rpc = { 'rpc:codice_invito_coach': { valido: false }, 'rpc:riscatta_invito_centro': null }
    render(<App />)
    expect(await screen.findAllByRole('radio')).toHaveLength(3)
  })

  describe('l\'accordo sul trattamento dei dati (Coach e Centro)', () => {
    it.each(['Coach', 'Centro'])('%s: senza spunta non procede, non chiama iscrivimi_staff e non salva niente', async (nome) => {
      const utente = userEvent.setup()
      render(<App />)
      await screen.findAllByRole('radio')
      await utente.click(scelta(nome))
      if (nome === 'Centro') await utente.type(screen.getByLabelText('Nome del centro'), 'Box Nord')
      await compila(utente)
      await utente.click(conferma())
      expect(await screen.findByRole('alert')).toHaveTextContent(/accordo sul trattamento dei dati/i)
      expect(finto.supabase.rpc).not.toHaveBeenCalledWith('iscrivimi_staff', expect.anything())
      expect(finto.chiamateA('athletes', 'upsert')).toHaveLength(0)
      expect(finto.supabase.auth.updateUser).not.toHaveBeenCalled()
    })

    it('con la spunta salva `accordo` (versione e data) nei metadati, insieme agli altri', async () => {
      const utente = userEvent.setup()
      render(<App />)
      await screen.findAllByRole('radio')
      await utente.click(scelta('Coach'))
      await accetta(utente)
      await compila(utente)
      await utente.click(conferma())
      await waitFor(() => expect(finto.supabase.auth.updateUser).toHaveBeenCalled())
      const dati = finto.supabase.auth.updateUser.mock.calls[0][0].data
      expect(dati.first_name).toBe('Luca')
      expect(dati.accordo.versione).toBe(VERSIONE_ACCORDO)
      expect(Number.isNaN(Date.parse(dati.accordo.il))).toBe(false)
    })

    it('Atleta: nessuna casella e nessun `accordo`', async () => {
      const utente = userEvent.setup()
      render(<App />)
      await screen.findAllByRole('radio')
      expect(screen.queryByRole('checkbox', { name: /accordo/i })).not.toBeInTheDocument()
      await compila(utente)
      await utente.click(conferma())
      await waitFor(() => expect(finto.supabase.auth.updateUser).toHaveBeenCalled())
      expect(finto.supabase.auth.updateUser.mock.calls[0][0].data.accordo).toBeUndefined()
    })
  })
})
