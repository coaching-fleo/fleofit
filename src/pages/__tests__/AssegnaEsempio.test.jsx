import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

// Assegnare a Marco, l'atleta di esempio, da ogni foglio che assegna: i veri si
// scrivono nel database, Marco resta sul dispositivo. Nessuna riga, notifica o
// filtro con il suo id deve partire verso Supabase.

const EMOM = {
  category: 'Hyrox', intensity: '5',
  blocks: [{
    id: 'b1', type: 'EMOM', params: { interval: '1:00', rounds: '30' },
    exercises: [{ id: 'e1', name: 'Wall Balls', reps: '20', intensity: '8' }],
  }],
}

const ctrl = await vi.hoisted(async () => ({ assegnazioni: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    workouts: [{ id: 'w1', title: 'Hyrox Strength', date: '2026-09-01', created_at: '2026-09-01', coach_notes: '', sections: EMOM }],
    athlete_workouts: ctrl.assegnazioni,
    athletes: [{ id: 'a1', name: 'Anna', surname: 'Bianchi', photo_url: null, notes: '' }],
    personal_records: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
// L'esito dell'assegnazione è l'avviso in basso (21/12/2026): lo si legge da qui.
vi.mock('../../lib/avviso', async (orig) => ({ ...(await orig()), mostraAvviso: vi.fn() }))
vi.mock('jspdf', () => ({ default: class {}, jsPDF: class {} }))
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn() }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))

const { AuthContext } = await import('../../App')
const WorkoutDetail = (await import('../WorkoutDetail')).default
const { mostraAvviso } = await import('../../lib/avviso')
const avvisato = (testo) => waitFor(() => expect(mostraAvviso).toHaveBeenCalledWith(expect.objectContaining({ testo })))
// L'avviso se ne va senza «Annulla»: partono le notifiche rimandate.
const scadeAvviso = () => mostraAvviso.mock.calls.at(-1)[0].onScade?.()
const AthleteDetail = (await import('../AthleteDetail')).default
const CalendarioTeam = (await import('../CalendarioTeam')).default
const CreateWorkout = (await import('../CreateWorkout')).default
const { assegnazioniEsempio, memoriaEsempio, nascondiEsempio } = await import('../../lib/atletaEsempio')
const { segnaTutorialInCorso, EVENTO_TUTORIAL } = await import('../../lib/tutorialEventi')
const { traccia } = await import('../../lib/avvioStatistiche')
const { EVENTO_MOMENTO } = await import('../../lib/permessoNotifiche')

const COACH = { id: 'coach1', email: 'c@f.it', user_metadata: {} }

// Qualunque cosa passata al database che contenga «esempio»: tabelle, filtri, rpc, funzioni.
const chiamateConEsempio = () => {
  const dalFrom = finto.chiamate.filter(c => JSON.stringify(c.args).includes('esempio'))
  const dalRpc = finto.supabase.rpc.mock.calls.filter(c => JSON.stringify(c).includes('esempio'))
  const dalleFunzioni = finto.supabase.functions.invoke.mock.calls.filter(c => JSON.stringify(c).includes('esempio'))
  const daStorage = finto.supabase.storage.from.mock.calls.filter(c => JSON.stringify(c).includes('esempio'))
  return [...dalFrom, ...dalRpc, ...dalleFunzioni, ...daStorage]
}
const notifiche = () => finto.supabase.functions.invoke.mock.calls.filter(([nome]) => nome === 'send-reminders')
// Le sedute che il coach ha dato a Marco, sul dispositivo.
const diMarco = () => memoriaEsempio(COACH.id).assegnati

function Dove() { const l = useLocation(); return <p data-testid="dove">{`${l.pathname}${l.search}`}</p> }

const monta = (elemento, percorso, rotta) => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user: COACH, role: 'coach' }}>
      <Routes>
        <Route path={rotta} element={elemento} />
        <Route path="*" element={<Dove />} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>
)

beforeEach(() => {
  localStorage.clear()
  ctrl.assegnazioni = []
  vi.setSystemTime(new Date('2026-09-02T09:00:00'))
  finto.chiamate.length = 0
  finto.supabase.rpc.mockClear()
  finto.supabase.functions.invoke.mockClear()
  finto.supabase.storage.from.mockClear()
  traccia.mockClear()
  mostraAvviso.mockClear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('«Assegna» dalla scheda del workout', () => {
  const apriFoglio = async () => {
    monta(<WorkoutDetail />, '/workout/w1', '/workout/:id')
    await screen.findByRole('heading', { name: 'Hyrox Strength' })
    await userEvent.click(screen.getByRole('button', { name: /^Assegna/ }))
    await screen.findByRole('button', { name: /Anna Bianchi/ })
  }

  it('Marco sta in cima alla lista, con la pillola «Esempio»', async () => {
    await apriFoglio()
    const marco = await screen.findByRole('button', { name: /^Marco/ })
    expect(within(marco).getByText('Esempio')).toBeInTheDocument()
    const anna = screen.getByRole('button', { name: /Anna Bianchi/ })
    expect(marco.compareDocumentPosition(anna) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('Marco e un atleta vero: il database riceve solo la riga del vero, Marco resta sul dispositivo', async () => {
    await apriFoglio()
    await userEvent.click(await screen.findByRole('button', { name: /^Marco/ }))
    await userEvent.click(screen.getByRole('button', { name: /Anna Bianchi/ }))
    await userEvent.click(screen.getByRole('button', { name: /Procedi \(2\)/ }))
    ctrl.assegnazioni = [{ id: 'n1', athlete_id: 'a1', completed_date: '2026-09-02' }]
    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }))

    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(1))
    const righe = finto.chiamateA('athlete_workouts', 'insert')[0].args[0]
    expect(righe.map(r => r.athlete_id)).toEqual(['a1'])
    // La push aspetta che l'avviso se ne vada senza «Annulla»: poi una, per Anna.
    await avvisato('Assegnato a 2 atleti · mer 2 set')
    expect(notifiche()).toHaveLength(0)
    scadeAvviso()
    expect(notifiche()).toHaveLength(1)
    expect(notifiche()[0][1].body.record_id).toBe('n1')
    // Marco ha il workout nel suo calendario locale, alla data scelta.
    const sua = assegnazioniEsempio(new Date(), COACH.id)
      .find(a => a.workouts.title === 'Hyrox Strength' && a.completed_date === '2026-09-02')
    expect(sua).toBeTruthy()
    expect(chiamateConEsempio()).toEqual([])
  })

  it('«Annulla» toglie le righe appena scritte e le voci di Marco, e nessuna push parte', async () => {
    await apriFoglio()
    const marcoPrima = diMarco().length
    await userEvent.click(await screen.findByRole('button', { name: /^Marco/ }))
    await userEvent.click(screen.getByRole('button', { name: /Anna Bianchi/ }))
    await userEvent.click(screen.getByRole('button', { name: /Procedi \(2\)/ }))
    ctrl.assegnazioni = [{ id: 'n1', athlete_id: 'a1', completed_date: '2026-09-02' }]
    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }))
    await avvisato('Assegnato a 2 atleti · mer 2 set')
    expect(diMarco()).toHaveLength(marcoPrima + 1)

    await mostraAvviso.mock.calls.at(-1)[0].onAnnulla()
    const tolte = finto.chiamateA('athlete_workouts', 'delete')
    expect(tolte).toHaveLength(1)
    expect(diMarco()).toHaveLength(marcoPrima)
    expect(notifiche()).toHaveLength(0)
  })

  it('solo Marco: nessun insert, nessuna notifica, il workout sul dispositivo', async () => {
    await apriFoglio()
    await userEvent.click(await screen.findByRole('button', { name: /^Marco/ }))
    await userEvent.click(screen.getByRole('button', { name: /Procedi \(1\)/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }))

    await avvisato('Assegnato a Marco · mer 2 set')
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(0)
    expect(notifiche()).toHaveLength(0)
    expect(diMarco().map(a => [a.workouts.title, a.completed_date])).toEqual([['Hyrox Strength', '2026-09-02']])
    expect(chiamateConEsempio()).toEqual([])
  })

  it('solo Marco: niente statistiche d\'uso dell\'assegnazione né invito alle notifiche', async () => {
    const momenti = []
    const ascolta = (e) => momenti.push(e.detail)
    window.addEventListener(EVENTO_MOMENTO, ascolta)
    try {
      await apriFoglio()
      await userEvent.click(await screen.findByRole('button', { name: /^Marco/ }))
      await userEvent.click(screen.getByRole('button', { name: /Procedi \(1\)/ }))
      traccia.mockClear()
      await userEvent.click(screen.getByRole('button', { name: 'Conferma' }))
      await waitFor(() => expect(mostraAvviso).toHaveBeenCalled())
      expect(momenti).toEqual([])
      // Né `workout_assegnato`, né l'esito dell'imbuto «assegna», né (chiuso il foglio) un abbandono.
      const nomi = traccia.mock.calls.map(([nome, p]) => `${nome}:${p?.passo ?? ''}`)
      expect(nomi.filter(n => /workout_assegnato|^assegna:|foglio_chiuso_subito/.test(n))).toEqual([])
    } finally {
      window.removeEventListener(EVENTO_MOMENTO, ascolta)
    }
  })

  it('Marco e un atleta vero: statistiche e invito alle notifiche partono come sempre', async () => {
    const momenti = []
    const ascolta = (e) => momenti.push(e.detail)
    window.addEventListener(EVENTO_MOMENTO, ascolta)
    try {
      await apriFoglio()
      await userEvent.click(await screen.findByRole('button', { name: /^Marco/ }))
      await userEvent.click(screen.getByRole('button', { name: /Anna Bianchi/ }))
      await userEvent.click(screen.getByRole('button', { name: /Procedi \(2\)/ }))
      ctrl.assegnazioni = [{ id: 'n1', athlete_id: 'a1', completed_date: '2026-09-02' }]
      await userEvent.click(screen.getByRole('button', { name: 'Conferma' }))
      await waitFor(() => expect(mostraAvviso).toHaveBeenCalled())
      expect(momenti).toEqual([{ ruolo: 'coach' }])
      expect(traccia.mock.calls.map(([nome]) => nome)).toContain('workout_assegnato')
    } finally {
      window.removeEventListener(EVENTO_MOMENTO, ascolta)
    }
  })

  it('Marco scelto non finisce in un gruppo salvato', async () => {
    await apriFoglio()
    await userEvent.click(await screen.findByRole('button', { name: /^Marco/ }))
    await userEvent.click(screen.getByRole('button', { name: /Anna Bianchi/ }))
    // Con un solo atleta vero non c'è un gruppo da salvare.
    expect(screen.queryByRole('button', { name: 'Salva come gruppo' })).not.toBeInTheDocument()
  })

  it('Marco nascosto (e nessuna guida in corso) non compare nella lista', async () => {
    nascondiEsempio(COACH.id, true)
    await apriFoglio()
    expect(screen.queryByRole('button', { name: /^Marco/ })).not.toBeInTheDocument()
  })

  it('Marco nascosto ma con il tutorial aperto: compare (il capitolo 1 gli assegna il primo workout)', async () => {
    nascondiEsempio(COACH.id, true)
    segnaTutorialInCorso(true)
    try {
      await apriFoglio()
      const marco = await screen.findByRole('button', { name: /^Marco/ })
      expect(marco).toHaveAttribute('data-guida', 'assegna-esempio')
    } finally {
      segnaTutorialInCorso(false)
    }
  })

  it('i passi del tutorial: foglio aperto, Procedi, Conferma, assegnato', async () => {
    const eventi = []
    const ascolta = (e) => eventi.push(e.detail)
    window.addEventListener(EVENTO_TUTORIAL, ascolta)
    try {
      await apriFoglio()
      expect(screen.getByRole('button', { name: /^Assegna/ })).toHaveAttribute('data-guida', 'assegna')
      await userEvent.click(await screen.findByRole('button', { name: /^Marco/ }))
      const procedi = screen.getByRole('button', { name: /Procedi \(1\)/ })
      expect(procedi).toHaveAttribute('data-guida', 'assegna-procedi')
      await userEvent.click(procedi)
      const conferma = screen.getByRole('button', { name: 'Conferma' })
      expect(conferma).toHaveAttribute('data-guida', 'assegna-oggi')
      await userEvent.click(conferma)
      await waitFor(() => expect(mostraAvviso).toHaveBeenCalled())
      expect(eventi).toEqual([
        { tipo: 'foglio-aperto', foglio: 'assegna' },
        { tipo: 'foglio-aperto', foglio: 'assegna-quando' },
        { tipo: 'assegnato', esempio: true },
      ])
    } finally {
      window.removeEventListener(EVENTO_TUTORIAL, ascolta)
    }
  })
})

describe('«Assegna» dalla scheda di Marco', () => {
  it('scrive sul dispositivo, chiude il foglio e non tocca il database', async () => {
    monta(<AthleteDetail />, '/athletes/esempio', '/athletes/:id')
    await screen.findByRole('heading', { name: /Marco/ })
    await userEvent.click(screen.getByRole('button', { name: /^Assegna$/ }))
    await userEvent.click(await screen.findByText('Hyrox Strength'))
    await userEvent.click(screen.getByRole('button', { name: /Procedi \(1\)/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Conferma' }))

    await waitFor(() => expect(diMarco()).toHaveLength(1))
    expect(diMarco()[0].workouts.title).toBe('Hyrox Strength')
    expect(diMarco()[0].completed_date).toBe('2026-09-02')
    await waitFor(() => expect(screen.queryByText('Assegna Workout')).not.toBeInTheDocument())
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(0)
    expect(notifiche()).toHaveLength(0)
    expect(chiamateConEsempio()).toEqual([])
  })
})

describe('Il calendario del team (desktop)', () => {
  // Settimana 31 ago – 6 set 2026; ogni riga ha sette celle.
  const celle = () => screen.getAllByTitle(/Doppio clic per creare un workout/)
  const trascina = (cella, dati) => fireEvent.drop(cella, { dataTransfer: { getData: () => JSON.stringify(dati) } })
  const apri = async () => {
    monta(<CalendarioTeam onVistaMese={() => {}} />, '/calendar', '/calendar')
    await screen.findByText('Anna Bianchi')
    await screen.findByText('Marco')
  }

  it('Marco è la prima riga, con la pillola «Esempio»', async () => {
    await apri()
    const nomi = screen.getAllByRole('button', { name: /^Copia la settimana di/ }).map(b => b.getAttribute('aria-label'))
    expect(nomi[0]).toBe('Copia la settimana di Marco')
    expect(screen.getByText('Esempio')).toBeInTheDocument()
    // La pillola sta sotto il nome, non sulla stessa riga: accanto, nella colonna stretta,
    // lasciava a «Marco» lo spazio di una lettera.
    const nome = screen.getByText('Marco', { selector: 'span' })
    expect(nome.parentElement).toContainElement(screen.getByText('Esempio'))
    expect(nome.parentElement.className).toContain('flex-col')
  })

  it('trascinare un workout su Marco lo assegna sul dispositivo, senza insert né notifica', async () => {
    await apri()
    trascina(celle()[0], { tipo: 'libreria', id: 'w1' })
    expect(await screen.findByText(/assegnato a Marco/)).toBeInTheDocument()
    expect(diMarco().map(a => [a.workouts.title, a.completed_date])).toEqual([['Hyrox Strength', '2026-08-31']])
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(0)
    expect(notifiche()).toHaveLength(0)
    expect(chiamateConEsempio()).toEqual([])
  })

  it('trascinare su un atleta vero scrive come sempre', async () => {
    await apri()
    trascina(celle()[7], { tipo: 'libreria', id: 'w1' })
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(1))
    expect(finto.chiamateA('athlete_workouts', 'insert')[0].args[0].athlete_id).toBe('a1')
    expect(diMarco()).toHaveLength(0)
  })

  it('copiare la settimana di un atleta vero a Marco resta sul dispositivo', async () => {
    ctrl.assegnazioni = [{ id: 's1', athlete_id: 'a1', workout_id: 'w1', completed_date: '2026-09-01', status: 'pending', notes: '',
      workouts: { id: 'w1', title: 'Hyrox Strength', sections: EMOM, coach_notes: '' } }]
    await apri()
    await userEvent.click(screen.getByRole('button', { name: 'Copia la settimana di Anna Bianchi' }))
    const foglio = await screen.findByRole('dialog', { name: /Copia la settimana di Anna Bianchi/ })
    await userEvent.selectOptions(within(foglio).getByRole('combobox'), 'esempio')
    await userEvent.click(within(foglio).getByRole('button', { name: 'Copia a Marco' }))
    await waitFor(() => expect(diMarco().map(a => [a.workouts.title, a.completed_date])).toEqual([['Hyrox Strength', '2026-09-01']]))
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(0)
    expect(notifiche()).toHaveLength(0)
    expect(chiamateConEsempio()).toEqual([])
  })

  it('la settimana di Marco si copia solo a lui (la settimana dopo), sul dispositivo', async () => {
    await apri()
    // La settimana prossima (7–13 set) ha già le sue sedute: si copia quella, verso il 14–20.
    await userEvent.click(screen.getByRole('button', { name: 'Settimana successiva' }))
    await screen.findByText(/7 – 13 settembre/)
    await userEvent.click(screen.getByRole('button', { name: 'Copia la settimana di Marco' }))
    const foglio = await screen.findByRole('dialog', { name: /Copia la settimana di Marco/ })
    // Gli altri atleti non sono fra le destinazioni: i suoi workout non esistono nel database.
    expect(within(foglio).getAllByRole('option')).toHaveLength(1)
    await userEvent.click(within(foglio).getByRole('button', { name: 'Copia a Marco' }))
    await waitFor(() => expect(diMarco().length).toBeGreaterThan(0))
    // Una seconda copia non raddoppia.
    const quante = diMarco().length
    await userEvent.click(screen.getByRole('button', { name: 'Copia la settimana di Marco' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: /Copia la settimana di Marco/ })).getByRole('button', { name: 'Copia a Marco' }))
    expect(await screen.findByText('Marco ha già tutti questi allenamenti')).toBeInTheDocument()
    expect(diMarco()).toHaveLength(quante)
    expect(diMarco().every(a => a.completed_date >= '2026-09-14' && a.completed_date <= '2026-09-20')).toBe(true)
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(0)
    expect(chiamateConEsempio()).toEqual([])
  })

  it('le sedute di Marco non si spostano: nessun update', async () => {
    await apri()
    const sua = assegnazioniEsempio(new Date(), COACH.id)
      .find(a => a.status === 'pending' && a.completed_date >= '2026-09-02' && a.completed_date <= '2026-09-06')
    const giorno = ['2026-08-31', '2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06']
    const altro = giorno.findIndex(g => g !== sua.completed_date)
    trascina(celle()[altro], { tipo: 'sessione', id: sua.id })
    expect(await screen.findByText(/non si spostano/)).toBeInTheDocument()
    expect(finto.chiamateA('athlete_workouts', 'update')).toHaveLength(0)
    expect(chiamateConEsempio()).toEqual([])
  })

  it('Marco nascosto non c\'è', async () => {
    nascondiEsempio(COACH.id, true)
    monta(<CalendarioTeam onVistaMese={() => {}} />, '/calendar', '/calendar')
    await screen.findByText('Anna Bianchi')
    expect(screen.queryByText('Marco')).not.toBeInTheDocument()
  })
})

describe('Crea un workout per Marco (`/create?athlete_id=esempio`)', () => {
  it('il workout si salva, l\'assegnazione resta sul dispositivo e si apre la sua copia', async () => {
    monta(<CreateWorkout />, '/create?duplicate=w1&athlete_id=esempio&date=2026-09-03', '/create')
    await waitFor(() => expect(document.querySelector('[data-codice]')).toHaveTextContent('EM 30′ @8'))
    await userEvent.click(screen.getByRole('button', { name: /Salva workout/ }))
    await waitFor(() => expect(finto.chiamateA('workouts', 'insert')).toHaveLength(1))

    await waitFor(() => expect(diMarco()).toHaveLength(1))
    expect(diMarco()[0].completed_date).toBe('2026-09-03')
    expect(diMarco()[0].workouts.sections.category).toBe('Hyrox')
    expect(finto.chiamateA('athlete_workouts', 'insert')).toHaveLength(0)
    expect(notifiche()).toHaveLength(0)
    expect(await screen.findByTestId('dove')).toHaveTextContent(`/workout/${diMarco()[0].workouts.id}?athlete_id=esempio`)
    expect(chiamateConEsempio()).toEqual([])
  })
})
