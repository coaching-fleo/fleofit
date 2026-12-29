import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'
import { UTENTE } from '../../test/montaPagina'
import { traccia } from '../../lib/avvioStatistiche'

// Perché questi test esistono
// ────────────────────────────
// Questa pagina non riassume: propone. Un numero sbagliato non produce una
// schermata brutta, produce un allenamento sbagliato. I casi presi sono quelli
// in cui la pagina resterebbe **plausibile e sbagliata**:
//
//  · la guardia sul ruolo, che deve anche NON leggere (§9-duodecies: una
//    guardia in due punti si rompe togliendone uno, e a schermo non cambia niente);
//  · una pagina che cambia aspetto cambiando periodo;
//  · «saltato» contro «da fare», che nei dati sono la stessa riga;
//  · una lettura fallita, che qui non si limita a mostrare il vuoto — arriva a
//    proporre di telefonare a un atleta che si è allenato regolarmente.

const dati = await vi.hoisted(async () => ({ atleti: [], assegnazioni: [], attivita: [], guasti: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(
    () => ({ athletes: dati.atleti, athlete_workouts: dati.assegnazioni, garmin_attivita: dati.attivita }),
    { erroreSu: () => dati.guasti }
  )
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
// Statistiche d'uso: `traccia` finta.
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))

const AthleteReport = (await import('../AthleteReport')).default

// Domenica 6 settembre 2026, a settimana finita. La settimana va da lun 31 ago.
const DOMENICA = new Date('2026-09-06T20:00:00')

const hyrox = (blocks, intensity) => ({
  category: 'Hyrox', ...(intensity != null ? { intensity: String(intensity) } : {}), blocks,
})
const amrap = (minuti = 60, esercizi = []) =>
  [{ type: 'AMRAP', params: { duration: `${minuti} min` }, exercises: esercizi }]

let seme = 0
const ass = (data, { done = false, rpe = null, sections, testo = '', vocale = null, minuti = 60, intensity, titolo = 'Seduta' } = {}) => ({
  id: `aw${++seme}`,
  athlete_id: 'a1',
  completed_date: data,
  status: done ? 'completed' : 'pending',
  notes: rpe != null ? `[RPE: ${rpe}/10]\n${testo}` : (testo || null),
  voice_note_url: vocale,
  workouts: { id: `w${seme}`, title: titolo, sections: sections || hyrox(amrap(minuti), intensity) },
})
const fatto = (data, extra = {}) => ass(data, { done: true, ...extra })
const giorniFa = (n) => new Date(DOMENICA.getTime() - n * 86400000).toISOString().split('T')[0]

const ATLETA = { id: 'a1', name: 'Marco', surname: 'Bianchi', notes: '', photo_url: null }

function Sonda() {
  const l = useLocation()
  return <p>rotta:{l.pathname}{l.search}</p>
}

const monta = (role = 'admin', percorso = '/report/a1') => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user: UTENTE, role }}>
      <Sonda />
      <Routes><Route path="/report/:id" element={<AthleteReport />} /></Routes>
    </AuthContext.Provider>
  </MemoryRouter>
)
const rotta = () => screen.getByText(/^rotta:/).textContent.replace('rotta:', '')

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(DOMENICA)
  finto.chiamate.length = 0
  traccia.mockClear()
  dati.atleti = [ATLETA]
  dati.assegnazioni = []
  dati.attivita = []
  dati.guasti = []
  seme = 0
})
afterEach(() => { vi.useRealTimers() })

const PRONTO = { name: 'Cosa fare' }
const pronto = () => screen.findByRole('region', PRONTO, { timeout: 5000 })
const riquadro = (nome) => screen.getByRole('button', { name: new RegExp(`^${nome}`) })
const TITOLI = /^(Allenamenti|Tempo|Carico|Sforzo|Sonno|Battito a riposo|Variabilità|Sedute dure|Corse|Chilometri|Chili|Gradimento|Come sta|Stazioni Hyrox)/
const titoliInPagina = () => [...document.querySelectorAll('button, section')].map(b => b.textContent.match(TITOLI)?.[0]).filter(Boolean)
const tre = () => [fatto(giorniFa(2), { rpe: 7 }), fatto(giorniFa(4), { rpe: 6 }), fatto(giorniFa(6), { rpe: 7 })]

describe('Report atleta — solo il coach', () => {
  it('il coach che apre il report dice report_aperto «atleta»', async () => {
    monta('admin')
    await waitFor(() => expect(traccia.mock.calls).toEqual([['report_aperto', { tipo: 'atleta' }]]))
  })
  // 🔴 Non basta il redirect: una versione che rimanda alla Home DOPO aver
  // scaricato lo storico sul dispositivo dell'atleta a schermo è identica.
  it('rimanda l\'atleta alla Home, non legge niente e non conta', async () => {
    monta('athlete')
    await waitFor(() => expect(rotta()).toBe('/'))
    expect(finto.chiamateA('athlete_workouts')).toHaveLength(0)
    expect(finto.chiamateA('athletes')).toHaveLength(0)
    expect(traccia).not.toHaveBeenCalled()
  })
  it('legge solo le assegnazioni di quell\'atleta', async () => {
    dati.assegnazioni = tre()
    monta()
    expect(await screen.findByRole('heading', { name: 'Marco Bianchi' })).toBeInTheDocument()
    expect(finto.chiamateA('athlete_workouts', 'eq').every(c => c.args[0] === 'athlete_id' && c.args[1] === 'a1')).toBe(true)
  })
})

describe('Report atleta — una pagina sola per ogni periodo', () => {
  // La settimana aveva una grafica e i periodi lunghi un'altra: mai più.
  it('settimana, 8 e 26 settimane: stessi dati nello stesso ordine', async () => {
    dati.assegnazioni = tre()
    monta()
    await pronto()
    const settimana = titoliInPagina()
    // Quattordici, anche quando un dato manca: una riga che sparisce sposta tutte le altre.
    expect(settimana).toHaveLength(14)
    expect(riquadro('Sonno').textContent).toContain('—')
    expect(riquadro('Sonno')).toBeDisabled()
    for (const nome of ['Allenamento', 'Recupero', 'Corsa e forza']) expect(screen.getByRole('region', { name: nome })).toBeInTheDocument()
    for (const nome of ['Ultime 8 settimane', 'Ultime 26 settimane']) {
      await userEvent.click(screen.getByRole('button', { name: nome }))
      await waitFor(() => expect(screen.getByRole('button', { name: nome })).toHaveAttribute('aria-pressed', 'true'))
      await pronto()
      expect(titoliInPagina()).toEqual(settimana)
    }
  })
  it('una riga si apre e mostra il dettaglio con i valori', async () => {
    dati.assegnazioni = [...tre(), ass(giorniFa(3))]
    monta()
    await pronto()
    expect(riquadro('Allenamenti').textContent).toMatch(/1 saltato3su 4/)
    await userEvent.click(riquadro('Allenamenti'))
    const foglio = await screen.findByRole('dialog', { name: 'Allenamenti' })
    expect(within(foglio).getAllByRole('listitem')).toHaveLength(4)
  })
  it('nessuna emoji in pagina', async () => {
    dati.assegnazioni = tre()
    monta()
    await pronto()
    expect(document.body.textContent).not.toMatch(/\p{Extended_Pictographic}/u)
  })
  it.each([['telefono', false], ['desktop', true]])('«Dal… al…» su %s: la testata dice le date', async (_, largo) => {
    const originale = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: largo, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    monta('admin', '/report/a1?da=2026-07-01&a=2026-08-15')
    await pronto()
    expect(screen.getByText('1 lug – 15 ago', { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Settimana precedente' })).toBeNull()
    window.matchMedia = originale
  })
  it('sul desktop, nella corsa, date, «Tutti i dati» e «Stampa» stanno nella testata e una volta sola', async () => {
    const originale = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const { container } = monta('admin', '/report/a1?da=2026-08-03&a=2026-08-20&categoria=Running')
    const testata = within(await waitFor(() => container.querySelector('header')))
    expect(testata.getByRole('button', { name: 'Stampa' })).toBeInTheDocument()
    expect(testata.getByText(/3 ago.*20 ago/)).toBeInTheDocument()
    await waitFor(() => expect(container.querySelector('.cascata .animate-pulse')).toBeNull())
    expect(screen.getAllByRole('button', { name: 'Stampa' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Tutti i dati' })).toHaveLength(1)
    await userEvent.click(testata.getByRole('button', { name: 'Tutti i dati' }))
    await waitFor(() => expect(rotta()).toBe('/report/a1?da=2026-08-03&a=2026-08-20'))
    window.matchMedia = originale
  })
  it('sul desktop Scheda atleta sta in testata', async () => {
    const originale = window.matchMedia
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const { container } = monta()
    await pronto()
    expect(container.querySelector('[data-disposizione="desktop"]')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /Scheda atleta/ }))
    expect(rotta()).toBe('/athletes/a1')
    window.matchMedia = originale
  })
})

describe('Report atleta — cosa fare', () => {
  it('con pochi dati non dice «Continua così»', async () => {
    dati.assegnazioni = [fatto(giorniFa(2), { rpe: 9, minuti: 90 })]
    monta()
    expect((await pronto()).textContent).toContain('Ancora pochi dati')
  })
  it('dice se la settimana prossima è vuota, e solo allora', async () => {
    dati.assegnazioni = tre()
    const { unmount } = monta()
    expect((await pronto()).textContent).toContain('Non ha ancora allenamenti per la settimana prossima')
    unmount()
    dati.assegnazioni = [...tre(), ass('2026-09-09')]
    monta()
    expect((await pronto()).textContent).not.toContain('settimana prossima')
    // La seduta della settimana prossima non entra nei conti di questa.
    expect(riquadro('Allenamenti').textContent).toContain('3su 3')
  })
  it('chi non chiude allenamenti da giorni va sentito prima', async () => {
    dati.assegnazioni = [20, 22, 24].map(d => fatto(giorniFa(d), { rpe: 7 }))
    monta()
    expect((await pronto()).textContent).toMatch(/Sentilo prima di programmare.*da 20 giorni/)
  })
  it('chi è in pausa non va rincorso', async () => {
    dati.atleti = [{ ...ATLETA, notes: '[PAUSA: 2026-08-20]' }]
    dati.assegnazioni = [20, 22, 24].map(d => fatto(giorniFa(d), { rpe: 7 }))
    monta()
    const card = await pronto()
    expect(card.textContent).toContain('È in pausa')
    expect(card.textContent).not.toContain('settimana prossima')
  })
})

describe('Report atleta — seduta per seduta', () => {
  // 🔴 Nei dati sono la stessa riga e per chi legge sono opposti.
  it('distingue il saltato da quello ancora da fare', async () => {
    vi.setSystemTime(new Date('2026-09-02T10:00:00'))   // mercoledì
    dati.assegnazioni = [
      fatto('2026-08-31', { rpe: 7, titolo: 'Lunedì Hyrox' }),
      ass('2026-09-01', { titolo: 'Martedì saltato' }),
      ass('2026-09-02', { titolo: 'Mercoledì da fare' }),
      ass('2026-09-04', { titolo: 'Venerdì da fare' }),
    ]
    monta()
    expect(await screen.findByRole('button', { name: /Lunedì Hyrox: Fatto/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Martedì saltato: Saltato/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Mercoledì da fare: Da fare/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Venerdì/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Vedi tutte (4)' }))
    expect(await screen.findByRole('button', { name: /Venerdì da fare: Da fare/ })).toBeInTheDocument()
  })
  it('mostra sforzo, previsto e nota, e apre il workout di quell\'atleta', async () => {
    dati.assegnazioni = [fatto(giorniFa(2), { rpe: 9, intensity: 6, titolo: 'Simulazione', testo: 'Gambe pesanti' })]
    monta()
    const riga = await screen.findByRole('button', { name: /Simulazione: Fatto/ })
    expect(riga.textContent).toContain('Sforzo 9, previsto 6')
    expect(riga.textContent).toContain('«Gambe pesanti»')
    await userEvent.click(riga)
    expect(rotta()).toBe('/workout/w1?athlete_id=a1&aw=aw1')
  })
})

describe('Report atleta — orologio e guasti', () => {
  const corsa = { garmin_id: 'g1', athlete_id: 'a1', giorno: giorniFa(1), tipo: 'RUNNING', durata_s: 3000, distanza_m: 10000, dati: {}, athlete_workout_id: null }
  it('tempo e chilometri veri, dicendo quanto è stimato', async () => {
    dati.assegnazioni = [fatto(giorniFa(2), { rpe: 7, minuti: 60 })]
    dati.attivita = [corsa]
    monta()
    await pronto()
    expect(riquadro('Tempo').textContent).toContain('1 su 2 dall’orologio')
    expect(riquadro('Chilometri').textContent).toMatch(/10km5:00 al km di media/)
    // 🔴 La fonte accanto ai dati: la vogliono le linee guida di Garmin.
    expect(document.body.textContent).toMatch(/Tempo, chilometri: dati da Garmin\./)
    await userEvent.click(riquadro('Tempo'))
    expect(document.body.textContent).toMatch(/Fuori programma/)
    // Senza dettagli scaricabili il grafico non si promette.
    expect(screen.queryByRole('button', { name: 'Grafico, giri e parziali' })).toBeNull()
  })
  it('una corsa fuori programma apre grafico, giri e parziali', async () => {
    dati.attivita = [{ ...corsa, dettagli_v: 1 }]
    monta()
    await pronto()
    await userEvent.click(riquadro('Tempo'))
    await userEvent.click(screen.getByRole('button', { name: 'Grafico, giri e parziali' }))
    expect(screen.getByRole('button', { name: 'Nascondi grafico, giri e parziali' })).toHaveAttribute('aria-expanded', 'true')
  })
  it('orologio non letto: lo dice, non «serve l\'orologio»', async () => {
    dati.assegnazioni = tre()
    dati.guasti = ['garmin_attivita']
    monta()
    await pronto()
    expect(document.body.textContent).toMatch(/l’orologio non si legge/i)
    expect(document.body.textContent).not.toMatch(/serve l’orologio/i)
  })
  // 🔴 Senza righe la pagina direbbe «non si è allenato»: un errore travestito da dato.
  it('una lettura fallita lo dice, non propone niente, e «Riprova» rilegge', async () => {
    dati.assegnazioni = tre()
    dati.guasti = ['athlete_workouts']
    const errori = vi.spyOn(console, 'error').mockImplementation(() => {})
    monta()
    const riprova = await screen.findByRole('button', { name: 'Riprova' })
    expect(screen.queryByRole('region', PRONTO)).toBeNull()
    dati.guasti = []
    await userEvent.click(riprova)
    expect(await pronto()).toBeInTheDocument()
    errori.mockRestore()
  })
  it('non si va in una settimana non ancora successa, e si torna alla squadra', async () => {
    monta()
    await pronto()
    expect(screen.getByRole('button', { name: 'Settimana successiva' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Settimana precedente' }))
    expect(screen.getByRole('button', { name: 'Settimana successiva' })).not.toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Torna al report della squadra' }))
    expect(rotta()).toBe('/report')
  })
})

describe('Report atleta — «Dal… al…» nell\'indirizzo', () => {
  it('scelte dal foglio finiscono nell\'URL con categoria e confronto, e lì restano cambiando le settimane', async () => {
    monta('admin', '/report/a1?periodo=8&categoria=Running&con=prima')
    await userEvent.click(await screen.findByRole('button', { name: 'Dal… al…' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Dal giorno' }, { timeout: 5000 }))
    await userEvent.click(screen.getByRole('button', { name: 'Mese precedente' }))
    await userEvent.click(screen.getByRole('button', { name: '3' }))
    // «Al» si apre sul mese scelto in «Dal».
    await userEvent.click(screen.getByRole('button', { name: 'Al giorno' }))
    await userEvent.click(screen.getByRole('button', { name: '20' }))
    await userEvent.click(screen.getByRole('button', { name: 'Mostra il periodo' }))
    await waitFor(() => expect(rotta()).toBe('/report/a1?da=2026-08-03&a=2026-08-20&categoria=Running&con=prima'))
    await userEvent.click(screen.getByRole('button', { name: 'Ultime 12 settimane' }))
    await waitFor(() => expect(rotta()).toBe('/report/a1?periodo=12&categoria=Running&con=prima'))
  })
})
