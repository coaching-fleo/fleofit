import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route, MemoryRouter, useLocation } from 'react-router-dom'
import { render } from '@testing-library/react'
import { AuthContext } from '../../App'
import { montaPagina } from '../../test/montaPagina'

// Marco, l'atleta di esempio, esiste solo sul dispositivo del coach: la sua
// scheda, un suo workout e il suo report si leggono dai dati locali, e dal
// database non parte NIENTE che porti il suo id (né in lettura né in scrittura).

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({}))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
// Lo schermo largo (versione desktop del coach): spento, tranne nel test che lo accende.
const schermo = vi.hoisted(() => ({ largo: false }))
vi.mock('../../useDesktop', async (orig) => ({ ...(await orig()), useSchermoLargo: () => schermo.largo }))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
vi.mock('jspdf', () => ({ default: class {}, jsPDF: class {} }))
vi.mock('html-to-image', () => ({ toPng: vi.fn(), toBlob: vi.fn() }))
vi.mock('@capacitor/network', () => ({ Network: {
  getStatus: vi.fn(() => Promise.resolve({ connected: true })),
  addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
} }))

const AthleteDetail = (await import('../AthleteDetail')).default
const WorkoutDetail = (await import('../WorkoutDetail')).default
const AthleteReport = (await import('../AthleteReport')).default
const { memoriaEsempio } = await import('../../lib/atletaEsempio')

const COACH = { id: 'coach1', email: 'c@f.it', user_metadata: {} }

// Qualunque cosa passata al database che contenga «esempio»: tabelle, filtri, rpc, funzioni.
const chiamateConEsempio = () => {
  const dalFrom = finto.chiamate.filter(c => JSON.stringify(c.args).includes('esempio'))
  const dalRpc = finto.supabase.rpc.mock.calls.filter(c => JSON.stringify(c).includes('esempio'))
  const dalleFunzioni = finto.supabase.functions.invoke.mock.calls.filter(c => JSON.stringify(c).includes('esempio'))
  const daStorage = finto.supabase.storage.from.mock.calls.filter(c => JSON.stringify(c).includes('esempio'))
  return [...dalFrom, ...dalRpc, ...dalleFunzioni, ...daStorage]
}

function Posizione() {
  const l = useLocation()
  return <p data-testid="percorso">{l.pathname}</p>
}

beforeEach(() => {
  localStorage.clear()
  finto.chiamate.length = 0
  finto.supabase.rpc.mockClear()
  finto.supabase.functions.invoke.mockClear()
  finto.supabase.storage.from.mockClear()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('La scheda di Marco', () => {
  const monta = () => render(
    <MemoryRouter initialEntries={['/athletes/esempio']}>
      <AuthContext.Provider value={{ user: COACH, role: 'coach' }}>
        <Routes>
          <Route path="/athletes/:id" element={<AthleteDetail />} />
          <Route path="/athletes" element={<p>Lista atleti</p>} />
        </Routes>
        <Posizione />
      </AuthContext.Provider>
    </MemoryRouter>
  )

  it('si legge dai dati locali: Marco, gli allenamenti con RPE, nessuna chiamata col suo id', async () => {
    monta()
    expect(await screen.findByRole('heading', { name: /Marco/ })).toBeInTheDocument()
    // Gli allenamenti passati ci sono, con lo sforzo dichiarato nello storico.
    await userEvent.click(screen.getByText('Storico allenamenti'))
    expect((await screen.findAllByText(/Ripetute in pista/)).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Sforzo:/).length).toBeGreaterThan(0)
    expect(chiamateConEsempio()).toEqual([])
  })

  it('sul computer ha il calendario completo in cima (il tutorial ci mostra le settimane assegnate)', async () => {
    schermo.largo = true
    try {
      monta()
      expect(await screen.findByRole('heading', { name: /Marco/ })).toBeInTheDocument()
      const calendario = await screen.findByRole('region', { name: 'Calendario completo' })
      expect(calendario).toHaveAttribute('data-guida', 'calendario-atleta')
      // La card di Marco è una riga: il bottone giallo alla sua misura, non largo quanto la pagina.
      const carta = screen.getByRole('region', { name: 'Atleta di esempio' })
      expect(carta.className).toContain('flex-row')
      expect(within(carta).getByRole('button', { name: "Guarda come lo vede l'atleta" }).className).toContain('px-5')
      // Il «⋯» apre una tendina sotto il tasto, non il foglio che sale dal fondo dello schermo.
      await userEvent.click(screen.getByLabelText('Altre azioni'))
      const menu = await screen.findByRole('menu', { name: "Azioni sull'atleta" })
      expect(menu.className).not.toContain('rounded-t-3xl')
      expect(menu.style.top).not.toBe('')
      expect(within(menu).getByRole('menuitem', { name: 'Report settimanale' })).toBeInTheDocument()
      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
      expect(chiamateConEsempio()).toEqual([])
    } finally {
      schermo.largo = false
    }
  })

  it('non mostra le azioni che scrivono né le sezioni che non hanno senso per lui', async () => {
    monta()
    await screen.findByRole('heading', { name: /Marco/ })
    await userEvent.click(screen.getByText('Storico allenamenti'))
    expect(screen.queryByText(/Invia Nota Vocale/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Elimina l'allenamento")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Cambia lo stato dell'allenamento")).not.toBeInTheDocument()
    expect(screen.queryByText(/Dalle note/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Garmin/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Gruppi:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Allenamento libero/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/codice invito|invita/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/messagg/i)).not.toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Altre azioni'))
    const menu = await screen.findByRole('menu')
    for (const vietata of [/Modifica scheda/, /Esporta dati/, /in pausa/, /Team e gruppi/]) {
      expect(within(menu).queryByText(vietata)).not.toBeInTheDocument()
    }
    expect(chiamateConEsempio()).toEqual([])
  })

  it('«Guarda come lo vede l\'atleta» porta alla vista atleta', async () => {
    monta()
    await screen.findByRole('heading', { name: /Marco/ })
    const tasto = screen.getByRole('button', { name: /Guarda come lo vede l'atleta/ })
    expect(tasto).toHaveAttribute('data-guida', 'guarda-come-atleta')
    await userEvent.click(tasto)
    expect(screen.getByTestId('percorso')).toHaveTextContent('/athletes/esempio/come-atleta')
  })

  it('«Nascondi l\'atleta di esempio» chiede conferma, lo segna nascosto sul dispositivo e torna alla lista', async () => {
    monta()
    await screen.findByRole('heading', { name: /Marco/ })
    await userEvent.click(screen.getByRole('button', { name: /Nascondi l'atleta di esempio/ }))
    // Prima della conferma non è cambiato niente.
    expect(memoriaEsempio(COACH.id).nascosto).toBe(false)
    await userEvent.click(await screen.findByRole('button', { name: 'Nascondi' }))
    await waitFor(() => expect(memoriaEsempio(COACH.id).nascosto).toBe(true))
    expect(await screen.findByText('Lista atleti')).toBeInTheDocument()
    expect(chiamateConEsempio()).toEqual([])
  })
})

describe('Il workout di Marco', () => {
  it('si apre in sola lettura, senza Completa, Modifica né Elimina e senza chiamate col suo id', async () => {
    montaPagina(<WorkoutDetail />, {
      role: 'coach', user: COACH,
      percorso: '/workout/esempio-w-1-1?athlete_id=esempio', rotta: '/workout/:id',
    })
    expect(await screen.findByRole('heading', { name: /Ripetute in pista/ })).toBeInTheDocument()
    expect(screen.queryByText(/Segna come completato/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Assegna ad atleta/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByLabelText(/Altre azioni|Menu/i))
    const menu = await screen.findByRole('menu')
    for (const vietata of [/^Modifica$/, /^Elimina$/, /^Duplica$/, /Sposta/]) {
      expect(within(menu).queryByText(vietata)).not.toBeInTheDocument()
    }
    expect(chiamateConEsempio()).toEqual([])
  })

  it('niente nota vocale per Marco: andrebbe scritta su una riga che non esiste', async () => {
    montaPagina(<WorkoutDetail />, {
      role: 'coach', user: COACH,
      percorso: '/workout/esempio-w-1-1?athlete_id=esempio&aw=esempio-a-1-1', rotta: '/workout/:id',
    })
    expect(await screen.findByRole('heading', { name: /Ripetute in pista/ })).toBeInTheDocument()
    expect(screen.queryByText(/Vocale per/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Tocca per registrare/)).not.toBeInTheDocument()
    expect(chiamateConEsempio()).toEqual([])
  })

  it('sul computer il «⋯» della seduta apre una tendina sotto il tasto', async () => {
    schermo.largo = true
    try {
      montaPagina(<WorkoutDetail />, {
        role: 'coach', user: COACH,
        percorso: '/workout/esempio-w-1-1?athlete_id=esempio&aw=esempio-a-1-1', rotta: '/workout/:id',
      })
      expect(await screen.findByRole('heading', { name: /Ripetute in pista/ })).toBeInTheDocument()
      await userEvent.click(screen.getByLabelText('Altre azioni'))
      const menu = await screen.findByRole('menu')
      expect(menu.className).not.toContain('rounded-t-3xl')
      expect(menu.style.top).not.toBe('')
    } finally {
      schermo.largo = false
    }
  })
})

describe('La gara di Marco (un workout autonomo)', () => {
  it('il menu non ha Modifica né Elimina, che non farebbero niente', async () => {
    montaPagina(<WorkoutDetail />, {
      role: 'coach', user: COACH,
      percorso: '/workout/esempio-w-gara?athlete_id=esempio', rotta: '/workout/:id',
    })
    await screen.findByRole('heading', { level: 1 })
    await userEvent.click(screen.getByLabelText(/Altre azioni|Menu/i))
    const menu = await screen.findByRole('menu')
    for (const vietata of [/^Modifica$/, /^Elimina$/]) {
      expect(within(menu).queryByText(vietata)).not.toBeInTheDocument()
    }
    expect(chiamateConEsempio()).toEqual([])
  })
})

describe('La programmazione completa di Marco', () => {
  it('`/athletes/esempio/programma` torna alla sua scheda, senza leggere il database col suo id', async () => {
    const ProgrammaAtleta = (await import('../ProgrammaAtleta')).default
    render(
      <MemoryRouter initialEntries={['/athletes/esempio/programma']}>
        <AuthContext.Provider value={{ user: COACH, role: 'coach' }}>
          <Routes>
            <Route path="/athletes/:id/programma" element={<ProgrammaAtleta />} />
            <Route path="/athletes/:id" element={<p>Scheda atleta</p>} />
          </Routes>
          <Posizione />
        </AuthContext.Provider>
      </MemoryRouter>
    )
    expect(await screen.findByText('Scheda atleta')).toBeInTheDocument()
    expect(screen.getByTestId('percorso')).toHaveTextContent(/^\/athletes\/esempio$/)
    await new Promise(r => setTimeout(r, 50))
    expect(chiamateConEsempio()).toEqual([])
  })
})

describe('Il foglio «Per chi» in prova (tutorial, capitolo 2)', () => {
  it('con `prova_per_chi=1` mostra «Solo per Marco», non scrive niente, e chiuso toglie il parametro', async () => {
    function Ricerca() { return <p data-testid="ricerca">{useLocation().search}</p> }
    montaPagina(<><WorkoutDetail /><Ricerca /></>, {
      role: 'coach', user: COACH,
      percorso: '/workout/esempio-w-5-0?athlete_id=esempio&prova_per_chi=1', rotta: '/workout/:id',
    })
    const foglio = await screen.findByRole('dialog', { name: 'A chi vale la modifica?' })
    // Sul foglio intero, titolo compreso: il fumetto non deve coprire il titolo (21/12/2026).
    expect(foglio).toHaveAttribute('data-guida', 'per-chi-foglio')
    expect(within(foglio).getByText(/solo una prova/)).toBeInTheDocument()
    await userEvent.click(within(foglio).getByRole('button', { name: 'Per tutto il gruppo' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'A chi vale la modifica?' })).not.toBeInTheDocument())
    expect(screen.getByTestId('ricerca')).toHaveTextContent(/^\?athlete_id=esempio$/)
    expect(finto.chiamate.filter(c => ['insert', 'update', 'upsert', 'delete'].includes(c.metodo))).toEqual([])
    expect(chiamateConEsempio()).toEqual([])
  })

  it('su un workout vero il parametro non apre niente', async () => {
    montaPagina(<WorkoutDetail />, {
      role: 'coach', user: COACH,
      percorso: '/workout/w-vero?prova_per_chi=1', rotta: '/workout/:id',
    })
    await waitFor(() => expect(finto.chiamate.length).toBeGreaterThan(0))
    expect(screen.queryByRole('dialog', { name: 'A chi vale la modifica?' })).not.toBeInTheDocument()
  })
})

describe('Il report di Marco', () => {
  it('si disegna dai dati finti, senza chiamate col suo id', async () => {
    montaPagina(<AthleteReport />, {
      role: 'coach', user: COACH,
      percorso: '/report/esempio', rotta: '/report/:id',
    })
    await waitFor(() => expect(screen.queryByText('Atleta non trovato')).not.toBeInTheDocument())
    expect((await screen.findAllByText(/Marco/)).length).toBeGreaterThan(0)
    expect(chiamateConEsempio()).toEqual([])
  })

  it('con un periodo lungo non mostra il selettore né l\'analisi, e non chiama il database col suo id', async () => {
    montaPagina(<AthleteReport />, {
      role: 'coach', user: COACH,
      percorso: '/report/esempio?periodo=4', rotta: '/report/:id',
    })
    await waitFor(() => expect(screen.queryByText('Atleta non trovato')).not.toBeInTheDocument())
    await new Promise(r => setTimeout(r, 800))
    expect(chiamateConEsempio()).toEqual([])
  })
})
