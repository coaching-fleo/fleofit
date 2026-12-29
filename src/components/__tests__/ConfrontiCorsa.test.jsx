import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'
import { UTENTE } from '../../test/montaPagina'
import { BRAND } from '../../lib/colori'

// Perché questi test esistono (Task 10 dell'analisi della corsa)
// ───────────────────────────────────────────────────────────────
//  · i confronti stanno nell'URL: una ricarica non li perde;
//  · un confronto che manca o non si legge non rovina il lato dell'atleta;
//  · una risposta arrivata tardi non scrive sui numeri di un altro confronto;
//  · le soglie del coach cambiano la Forma, ognuno con le sue.

const dati = await vi.hoisted(async () => ({
  atleti: [], corse: {}, guasti: new Set(), letture: [], attesa: null,
  soglie: {}, guastoSoglie: false, guastoSoglieDi: new Set(), salva: null, chi: null, programmate: [], funzioni: {},
}))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athletes: dati.atleti, come_stai: [], athlete_workouts: dati.assegnate || [] }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
vi.mock('../../lib/aptica', async (vero) => ({ ...(await vero()), vibraScelta: vi.fn(), battito: vi.fn(), vibraSuccesso: vi.fn(), vibraErrore: vi.fn() }))
vi.mock('../../useFunzione', () => ({ useFunzione: (nome) => dati.funzioni[nome] ?? false }))
vi.mock('../../lib/analisiCorsaDb', async (vero) => ({
  fontiCorse: (await vero()).fontiCorse,
  leggiCorseAnalisi: vi.fn(async (_s, id, da, a) => {
    dati.letture.push({ id, da, a })
    const guasto = dati.guasti.has(id) || dati.guasti.has(`${id}|${da}`)
    const corse = guasto ? [] : (dati.corse[id] || []).filter(c => c.giorno >= da && c.giorno <= a)
    if (dati.attesa) await dati.attesa({ id, da, a })
    return { corse, guasto }
  }),
  leggiChiHaCorso: vi.fn(async () => dati.chi()),
  leggiCorseProgrammate: vi.fn(async () => dati.programmate),
}))
vi.mock('../../lib/soglieDb', async (vero) => ({
  ...(await vero()),
  leggiSoglie: vi.fn(async (_s, id) => (dati.guastoSoglie || dati.guastoSoglieDi.has(id)
    ? { fcMax: null, fcSoglia: null, passoSoglia_s: null, da: null, aggiornatoIl: null, guasto: true }
    : dati.soglie[id] ?? null)),
  leggiSoglieSquadra: vi.fn(async () => ({ soglie: dati.soglie, guasto: dati.guastoSoglie })),
  salvaSoglie: vi.fn(async (_s, id, valori) => dati.salva(id, valori)),
}))
vi.mock('../FoglioCorsaGarmin', () => ({ default: () => <div role="dialog" aria-label="Vedi la corsa" /> }))

const AthleteReport = (await import('../../pages/AthleteReport')).default
const WeeklyReport = (await import('../../pages/WeeklyReport')).default

// Mercoledì 14 ottobre 2026: le 8 settimane vanno dal 24 agosto al 18 ottobre,
// cioè 52 giorni fino a oggi; il periodo prima è 3 luglio – 23 agosto.
const OGGI = new Date('2026-10-14T10:00:00')
const BASE = '/report/s?periodo=8&categoria=Running'

const aggiungi = (giorno, n) => {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const corsa = (giorno, { km = 10, passo = 300, fc = 150, giri = null, n = '' } = {}) => ({
  id: `g-${giorno}${n}`, fonte: 'garmin', giorno, inizio: `${giorno}T0${n || 6}:00:00Z`, tipo: 'RUNNING',
  durata_s: km * passo, distanza_m: km * 1000, fc_media: fc, fc_max: fc ? fc + 45 : null,
  parziali: fc ? Array.from({ length: km }, (_, i) => ({ km: i + 1, tempo_s: passo, passo_s: passo, fc })) : null,
  giri, programma: null, athlete_workout_id: null,
})
const corseFra = (da, a, ogni = 4, opzioni) => {
  const lista = []
  for (let g = da; g <= a; g = aggiungi(g, ogni)) lista.push(corsa(g, opzioni))
  return lista
}

function Dove() {
  const { pathname, search } = useLocation()
  return <p data-testid="dove">{pathname + search}</p>
}
const dove = () => screen.getByTestId('dove').textContent
const monta = (percorso = BASE) => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user: UTENTE, role: 'admin' }}>
      <Routes>
        <Route path="/report" element={<WeeklyReport />} />
        <Route path="/report/:id" element={<AthleteReport />} />
      </Routes>
      <Dove />
    </AuthContext.Provider>
  </MemoryRouter>
)
const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
const pronta = () => screen.findByRole('list', { name: 'Corse del periodo' }, { timeout: 4000 })
// Quello che si vede nelle caselle: il testo per chi ascolta si prova a parte.
const caselle = () => screen.getAllByTestId('casella-corsa').map(c => {
  const copia = c.cloneNode(true)
  copia.querySelectorAll('.sr-only').forEach(x => x.remove())
  return copia.textContent
})
const pillola = (name) => screen.getByRole('button', { name })
const riquadro = (name) => screen.getByRole('heading', { name }).closest('section')

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(OGGI)
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  window.HTMLElement.prototype.scrollIntoView.mockClear() // finto in setup.js
  dati.atleti = [
    { id: 's', name: 'Sara', surname: 'Bianchi', notes: '', photo_url: null },
    { id: 'm', name: 'Marco', surname: 'Neri', notes: '', photo_url: null },
    { id: 'l', name: 'Luca', surname: 'Verdi', notes: '', photo_url: null },
  ]
  dati.corse = {
    // 13 corse da 10 km nel periodo (24 ago – 11 ott), 13 da 8 km nel periodo prima.
    s: [...corseFra('2026-04-01', '2026-06-30'), ...corseFra('2026-07-04', '2026-08-23', 4, { km: 8, passo: 330 }), ...corseFra('2026-08-24', '2026-10-13')],
    m: corseFra('2026-04-01', '2026-10-13', 7, { km: 6, passo: 280, fc: 160 }),
  }
  dati.guasti = new Set()
  dati.letture = []
  dati.attesa = null
  dati.soglie = {}
  dati.guastoSoglie = false
  dati.guastoSoglieDi = new Set()
  dati.salva = (id, valori) => {
    dati.soglie = { ...dati.soglie, [id]: { ...valori, da: UTENTE.id, aggiornatoIl: '2026-10-14T10:00:00Z' } }
    return { ok: true, errore: null }
  }
  dati.chi = async () => ({ ids: new Set(['s', 'm']), guasto: false })
  dati.programmate = []
  dati.funzioni = { analisi_corsa: true }
})
afterEach(() => vi.useRealTimers())

describe('Confronto con un altro periodo', () => {
  it('senza confronto: le frecce, e nessuna pillola accesa', async () => {
    monta()
    await pronta()
    expect(pillola('Periodo prima')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('Le frecce confrontano con i 52 giorni subito prima.')).toBeInTheDocument()
  })

  it('«Periodo prima» va nell\'URL e mette in giallo i numeri di allora, senza frecce', async () => {
    monta()
    await pronta()
    await user().click(pillola('Periodo prima'))
    expect(dove()).toBe(`${BASE}&con=prima`)
    await waitFor(() => expect(caselle()[0]).toBe('Distanza130 km104 km'))
    expect(caselle()[2]).toBe('Passo medio5:00 /km5:30 /km')
    expect(screen.getByText('In giallo: periodo prima, 3 lug – 23 ago.')).toBeInTheDocument()
    expect(screen.queryByText(/^Le frecce/)).toBeNull()
  })

  it('chi ascolta sente di chi sono i numeri gialli, e che nel grafico c\'è la seconda Fitness', async () => {
    monta(`${BASE}&con=prima`)
    await screen.findByText(/^In giallo/)
    expect(screen.getAllByTestId('casella-corsa')[0].textContent).toBe('Distanza130 kmPeriodo prima: 104 km')
    expect(within(riquadro('Quanta fatica ha addosso')).getByRole('img').getAttribute('aria-label'))
      .toBe('Fatica: ultimi 7 giorni e il suo solito, giorno per giorno; tratteggiato, il solito, periodo prima')
    await user().click(pillola('Periodo prima'))
    expect(within(riquadro('Quanta fatica ha addosso')).getByRole('img').getAttribute('aria-label')).toBe('Fatica: ultimi 7 giorni e il suo solito, giorno per giorno')
  })

  it('una ricarica con `con=prima` riapre lo stesso confronto; un altro tocco lo spegne', async () => {
    monta(`${BASE}&con=prima`)
    await waitFor(() => expect(caselle()[0]).toBe('Distanza130 km104 km'))
    expect(pillola('Periodo prima')).toHaveAttribute('aria-pressed', 'true')
    await user().click(pillola('Periodo prima'))
    expect(dove()).toBe(BASE)
    expect(screen.getByText(/^Le frecce/)).toBeInTheDocument()
  })

  it('Fitness tratteggiata, barre gialle accanto, seconda barra d\'intensità e record in giallo', async () => {
    monta(`${BASE}&con=prima`)
    await screen.findByText(/^In giallo/)
    const linee = [...riquadro('Quanta fatica ha addosso').querySelectorAll('path[stroke]')]
    const sua = linee.find(l => l.dataset.lato === 'confronto')
    expect(sua).toHaveAttribute('stroke-dasharray')
    // Il giallo è solo dell'altro lato: la Forma dell'atleta non lo usa.
    expect(sua).toHaveAttribute('stroke', BRAND)
    expect(linee.filter(l => l !== sua).map(l => l.getAttribute('stroke'))).not.toContain(BRAND)
    expect(within(riquadro('Quanta fatica ha addosso')).getByText('Il solito, periodo prima')).toBeInTheDocument()
    expect(riquadro('Km a settimana').querySelectorAll('[data-lato="confronto"]').length).toBe(8)
    expect(within(riquadro('Intensità del periodo')).getAllByRole('img').map(i => i.getAttribute('aria-label').split(',')[0]))
      .toEqual(['Questo periodo: minuti per zona', 'Periodo prima: minuti per zona'].map(t => expect.stringContaining(t)))
    // 5 km: 25:00 adesso, 27:30 allora.
    expect(riquadro('Record del periodo').textContent).toMatch(/5 km25:0027:30/)
  })

  it('«Anno scorso» legge 12 settimane prima dello stesso intervallo di un anno fa', async () => {
    dati.corse.s.push(...corseFra('2025-07-01', '2025-10-14', 4, { km: 5 }))
    monta(`${BASE}&con=anno`)
    expect(await screen.findByText('In giallo: anno scorso, 24 ago – 14 ott 2025.')).toBeInTheDocument()
    expect(dati.letture).toContainEqual({ id: 's', da: '2025-06-01', a: '2025-10-14' })
    expect(within(riquadro('Quanta fatica ha addosso')).getByText('Il solito, anno scorso')).toBeInTheDocument()
  })

  it('nessuna corsa nel periodo di confronto: lo dice, e il lato dell\'atleta resta intero', async () => {
    monta(`${BASE}&con=anno`)
    expect(await screen.findByText('Nessuna corsa nel periodo di confronto: 24 ago – 14 ott 2025.')).toBeInTheDocument()
    expect(caselle()[0]).toBe('Distanza130 km—')
    expect(caselle().join()).not.toMatch(/(^|\D)0 (km|min)/)
    expect(screen.getByRole('img', { name: /^Fatica/ })).toBeInTheDocument()
    expect(document.querySelector('[data-lato="confronto"]')).toBeNull()
  })

  it('il confronto non si legge: lo dice, «Riprova» rilegge, l\'atleta resta', async () => {
    dati.guasti = new Set(['s|2025-06-01'])
    monta(`${BASE}&con=anno`)
    const avviso = await screen.findByRole('alert')
    expect(avviso.textContent).toMatch('Non sono riuscito a leggere le corse del confronto.')
    expect(caselle()[0]).toMatch(/^Distanza130 km/)
    dati.guasti = new Set()
    dati.corse.s.push(...corseFra('2025-08-24', '2025-10-14', 4, { km: 5 }))
    await user().click(within(avviso).getByRole('button', { name: 'Riprova' }))
    expect(await screen.findByText(/^In giallo: anno scorso/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('finché il confronto nuovo si legge non restano i numeri di quello vecchio', async () => {
    dati.attesa = ({ da }) => (da === '2025-06-01' ? new Promise(() => {}) : null)
    monta(`${BASE}&con=prima`)
    await waitFor(() => expect(caselle()[0]).toBe('Distanza130 km104 km'))
    await user().click(pillola('Anno scorso'))
    expect(await screen.findByText('Leggo le corse del confronto…')).toBeInTheDocument()
    expect(caselle()[0]).toBe('Distanza130 km')
  })

  it('cambiato il confronto, la risposta vecchia che arriva tardi non si mostra', async () => {
    let sblocca
    dati.attesa = ({ da }) => (da === '2025-06-01' ? new Promise(r => { sblocca = r }) : null)
    dati.corse.s.push(...corseFra('2025-08-24', '2025-10-14', 4, { km: 5 }))
    monta(`${BASE}&con=anno`)
    await screen.findByText('Leggo le corse del confronto…')
    await user().click(pillola('Periodo prima'))
    await screen.findByText(/^In giallo: periodo prima/)
    sblocca()
    await new Promise(r => setTimeout(r, 30))
    expect(caselle()[0]).toBe('Distanza130 km104 km')
  })
})

describe('Confronto con un altro atleta', () => {
  it('`con=<id>`: stesso periodo, i numeri dell\'altro in giallo e i due nomi in testata', async () => {
    dati.programmate = [
      { id: 1, status: 'completed', workouts: { date: '2026-09-01', sections: { category: 'Running' } } },
      { id: 2, status: 'pending', workouts: { date: '2026-09-08', sections: { category: 'Running' } } },
    ]
    monta(`${BASE}&con=m`)
    expect(await screen.findByText('In giallo: Marco, stesso periodo.')).toBeInTheDocument()
    expect(caselle()[0]).toBe('Distanza130 km42 km')
    expect(caselle()[3]).toMatch(/^Corse programmate fatte—1 su 2/)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sara vs Marco')
    expect(pillola('Con Marco')).toHaveAttribute('aria-pressed', 'true')
    expect(dati.letture).toContainEqual({ id: 'm', da: '2026-06-01', a: '2026-10-14' })
    // Spento il confronto torna il nome intero.
    await user().click(pillola('Con Marco'))
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sara Bianchi'))
  })

  it.each([['sconosciuto', 'chissa'], ['se stesso', 's']])('un id %s si ignora, senza errori', async (_, id) => {
    monta(`${BASE}&con=${id}`)
    await pronta()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sara Bianchi')
    expect(screen.getByText(/^Le frecce/)).toBeInTheDocument()
    expect(new Set(dati.letture.map(l => l.id))).toEqual(new Set(['s']))
  })

  it('le sue soglie non si leggono: lo dice, e «Riprova» le rilegge', async () => {
    dati.soglie = { m: { fcMax: 230, fcSoglia: 215, passoSoglia_s: null, da: null, aggiornatoIl: null } }
    dati.guastoSoglieDi = new Set(['m'])
    monta(`${BASE}&con=m`)
    const avviso = await screen.findByRole('alert')
    expect(avviso.textContent).toMatch('Non sono riuscito a leggere le soglie di Marco: per ora valgono le stime.')
    const forma = () => riquadro('Quanta fatica ha addosso').querySelector('[data-forma]').dataset.formaConfronto
    const stimata = forma()
    dati.guastoSoglieDi = new Set()
    await user().click(within(avviso).getByRole('button', { name: 'Riprova' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    await screen.findByText(/^In giallo: Marco/)
    expect(forma()).not.toBe(stimata)
  })

  it('le sue corse programmate non si leggono: lo dice, invece di un «—» che sembra «nessuna»', async () => {
    dati.programmate = null
    monta(`${BASE}&con=m`)
    const avviso = await screen.findByRole('alert')
    expect(avviso.textContent).toMatch('Non sono riuscito a leggere le corse programmate del confronto.')
    expect(caselle()[3]).toMatch(/^Corse programmate fatte——/)
    dati.programmate = [{ id: 1, status: 'completed', completed_date: '2026-09-01', workouts: { date: '2026-09-01', sections: { category: 'Running' } } }]
    await user().click(within(avviso).getByRole('button', { name: 'Riprova' }))
    await waitFor(() => expect(caselle()[3]).toMatch(/^Corse programmate fatte—1 su 1/))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('l\'altro non ha corse: lo dice col suo nome', async () => {
    monta(`${BASE}&con=l`)
    expect(await screen.findByText('Nessuna corsa nel periodo di confronto: Luca, stesso periodo.')).toBeInTheDocument()
    expect(caselle()[0]).toBe('Distanza130 km—')
  })

  it('la scelta elenca solo chi ha corso, e il tocco lo mette nell\'URL', async () => {
    monta()
    await pronta()
    await user().click(pillola('Con un atleta'))
    const foglio = await screen.findByRole('dialog', { name: 'Con chi lo confronti?' })
    expect(await within(foglio).findByRole('button', { name: /Marco Neri/ })).toBeInTheDocument()
    expect(within(foglio).queryByRole('button', { name: /Luca|Sara/ })).toBeNull()
    await user().click(within(foglio).getByRole('button', { name: /Marco Neri/ }))
    await waitFor(() => expect(dove()).toBe(`${BASE}&con=m`))
  })

  it('una lettura fallita non dice «nessun altro»: conta chi manca, e «Riprova» rilegge', async () => {
    dati.chi = async () => ({ ids: new Set(['m']), guasto: true })
    monta()
    await pronta()
    await user().click(pillola('Con un atleta'))
    const foglio = await screen.findByRole('dialog', { name: 'Con chi lo confronti?' })
    expect(await within(foglio).findByText('Non sono riuscito a leggere le corse di 1 atleta.')).toBeInTheDocument()
    dati.chi = async () => ({ ids: new Set(['m', 'l']), guasto: false })
    await user().click(within(foglio).getByRole('button', { name: 'Riprova' }))
    expect(await within(foglio).findByRole('button', { name: /Luca Verdi/ })).toBeInTheDocument()
    expect(within(foglio).queryByRole('alert')).toBeNull()
  })

  it('con «Tutti i dati» si torna ai riquadri e il confronto esce dall\'URL', async () => {
    monta(`${BASE}&con=prima`)
    await pronta()
    await user().click(screen.getByRole('button', { name: 'Tutti i dati' }))
    expect(dove()).toBe('/report/s?periodo=8')
  })
})

describe('Due corse', () => {
  const righe = () => within(screen.getByRole('list', { name: 'Corse del periodo' })).getAllByRole('button')

  it('se ne scelgono due, si apre il foglio e prende il focus; chiuso, si torna al bottone', async () => {
    monta()
    await pronta()
    const u = user()
    await u.click(pillola('Confronta'))
    expect(pillola('Scegli due corse')).toBeDisabled()
    await u.click(righe()[0])
    expect(screen.queryByRole('dialog')).toBeNull() // non apre «Vedi la corsa»
    expect(righe()[0]).toHaveAttribute('aria-pressed', 'true')
    expect(pillola("Scelta 11 ott: ora scegli l'altra")).toBeDisabled()
    await u.click(righe()[1])
    // La terza prende il posto della prima scelta: ne restano due.
    await u.click(righe()[2])
    expect(righe().map(r => r.getAttribute('aria-pressed')).slice(0, 3)).toEqual(['false', 'true', 'true'])
    await u.click(pillola(/^Confronta \d+ \S+ e \d+ \S+$/))
    const titolo = await screen.findByRole('heading', { name: 'Due corse a confronto' })
    expect(titolo).toHaveFocus()
    // La scelta è finita: un tocco apre di nuovo la corsa.
    expect(righe()[0]).not.toHaveAttribute('aria-pressed')
    await u.click(within(screen.getByRole('dialog', { name: 'Due corse a confronto' })).getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Due corse a confronto' })).toBeNull())
    expect(pillola('Confronta')).toHaveFocus()
  })

  it('due corse dello stesso giorno: in ordine di ora, col totale del giorno', async () => {
    dati.corse.s = [...corseFra('2026-05-01', '2026-10-10'), corsa('2026-10-12', { km: 4, n: '7' }), corsa('2026-10-12', { km: 9, n: '9' })]
    monta()
    await pronta()
    expect(righe().slice(0, 2).map(r => r.textContent)).toEqual([expect.stringContaining('4 km'), expect.stringContaining('9 km')])
    expect(screen.getByText('· 2 corse').closest('p')).toHaveTextContent('lun 12 ott · 2 corsein tutto 13 km')
  })

  it('con una corsa sola non c\'è niente da confrontare', async () => {
    dati.corse.s = [corsa('2026-10-12')]
    monta()
    await pronta()
    expect(screen.queryByRole('button', { name: 'Confronta' })).toBeNull()
  })
})

describe('Le soglie del coach', () => {
  it('la riga dice i valori e da dove vengono', async () => {
    dati.soglie = { s: { fcMax: 192, fcSoglia: null, passoSoglia_s: null, da: 'u2', aggiornatoIl: '2026-10-01T10:00:00Z' } }
    // Un medio a settimana: sei km a 4:20 con 172 battiti, punta di 188.
    dati.corse.s.push(...corseFra('2026-07-02', '2026-10-13', 7, { n: 9 }).map(c => ({
      ...c, fc_max: 188, parziali: c.parziali.map((p, i) => (i > 1 && i < 8 ? { ...p, fc: 172, tempo_s: 260, passo_s: 260 } : p)),
    })))
    monta()
    await pronta()
    const riga = pillola(/^Soglie/)
    expect(riga.textContent).toMatch('FC massima 192 · FC di soglia 172 · Passo di soglia 4:20 /km')
    expect(riga.textContent).toMatch(/In parte scritte dal coach, in parte stimate dalle corse$/)
  })

  it('manca la FC di soglia: la riga dice cosa serve per stimarla', async () => {
    dati.soglie = { s: { fcMax: 192, fcSoglia: null, passoSoglia_s: null, da: 'u2', aggiornatoIl: '2026-10-01T10:00:00Z' } }
    monta()
    await pronta()
    expect(pillola(/^Soglie/).textContent).toMatch(/Scritte dal coach\. Per stimare la FC di soglia servono più corse, sia facili sia intense\.$/)
  })

  it('dalla fatica si apre il foglio; salvate, i numeri si rifanno e la firma è «te»', async () => {
    monta()
    await pronta()
    const forma = () => document.querySelector('[data-forma]').dataset.forma
    const primaDi = forma()
    const u = user()
    await u.click(pillola('Apri le soglie'))
    const foglio = await screen.findByRole('dialog', { name: 'Soglie' })
    await u.type(within(foglio).getByRole('textbox', { name: 'FC massima, valore del coach' }), '205')
    await u.type(within(foglio).getByRole('textbox', { name: 'FC di soglia, valore del coach' }), '190')
    await u.click(within(foglio).getByRole('button', { name: 'Salva' }))
    await waitFor(() => expect(pillola(/^Soglie/).textContent).toMatch('FC massima 205 · FC di soglia 190'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(forma()).not.toBe(primaDi)
    // Le corse non si rileggono: sono le stesse.
    expect(dati.letture).toHaveLength(1)
    await u.click(pillola(/^Soglie/))
    expect(await screen.findByText('Scritto da te il 14 ottobre 2026')).toBeInTheDocument()
  })

  it('l\'autore è un altro coach: il suo nome', async () => {
    dati.soglie = { s: { fcMax: 192, fcSoglia: null, passoSoglia_s: null, da: 'altro', aggiornatoIl: '2026-10-01T10:00:00Z' } }
    // `leggiAutore` cerca la riga `athletes` con quell'id: il finto torna la prima.
    monta()
    await pronta()
    await user().click(pillola(/^Soglie/))
    expect(await screen.findByText('Scritto da Sara Bianchi il 1 ottobre 2026')).toBeInTheDocument()
  })

  it('l\'autore non si trova: solo la data', async () => {
    dati.soglie = { s: { fcMax: 192, fcSoglia: null, passoSoglia_s: null, da: 'altro', aggiornatoIl: '2026-10-01T10:00:00Z' } }
    monta()
    await pronta()
    dati.atleti = [] // il finto non trova più nessuna riga con quell'id
    await user().click(pillola(/^Soglie/))
    await waitFor(() => expect(finto.supabase.rpc).toHaveBeenCalledWith('elenco_staff'))
    expect(await screen.findByText('Scritto il 1 ottobre 2026')).toBeInTheDocument()
  })

  it('le soglie non si leggono: valgono le stime, lo dice, e il foglio non lascia scrivere', async () => {
    dati.guastoSoglie = true
    monta()
    await pronta()
    const riga = pillola(/^Soglie/)
    expect(riga.textContent).toMatch('Non sono riuscito a leggere quelle scritte dal coach: per ora valgono le stime.')
    await user().click(riga)
    const foglio = await screen.findByRole('dialog', { name: 'Soglie' })
    expect(within(foglio).getByText(/Non sono riuscito a leggere le soglie già scritte/)).toBeInTheDocument()
    // «Riprova» rilegge davvero: il primo tentativo fallisce ancora, il secondo riesce.
    const riprova = () => within(foglio).getByRole('button', { name: 'Riprova' })
    const valore = () => within(foglio).getByRole('textbox', { name: 'FC massima, valore del coach' })
    await user().click(riprova())
    await waitFor(() => expect(riprova()).toBeEnabled())
    expect(valore()).toBeDisabled()
    dati.guastoSoglie = false
    dati.soglie = { s: { fcMax: 192, fcSoglia: null, passoSoglia_s: null, da: UTENTE.id, aggiornatoIl: '2026-10-01T10:00:00Z' } }
    await user().click(riprova())
    await waitFor(() => expect(valore()).toHaveValue('192'))
    expect(valore()).toBeEnabled()
    expect(within(foglio).queryByText(/Non sono riuscito/)).toBeNull()
    expect(within(foglio).getByRole('button', { name: 'Salva' })).toBeDisabled() // niente di cambiato
    expect(pillola(/^Soglie/).textContent).toMatch('FC massima 192')
    expect(dati.letture).toHaveLength(1) // le corse no: sono le stesse
  })

  it('nemmeno le corse si leggono: «Riprova» rilegge e la sezione torna', async () => {
    dati.guasti = new Set(['s'])
    monta()
    expect(await screen.findByText('Non sono riuscito a leggere le corse')).toBeInTheDocument()
    dati.guasti = new Set()
    await user().click(screen.getByRole('button', { name: 'Riprova' }))
    await pronta()
    expect(caselle()[0]).toMatch(/^Distanza130 km/)
  })

  it('la nota sulle zone dalla FC massima c\'è anche se la soglia manca solo all\'altro', async () => {
    const scritta = { fcMax: 192, fcSoglia: 172, passoSoglia_s: null, da: 'u2', aggiornatoIl: '2026-10-01T10:00:00Z' }
    const NOTA = /^Senza la FC di soglia le zone si calcolano sulla FC massima/
    dati.soglie = { s: scritta }
    const { unmount } = monta(`${BASE}&con=m`)
    await pronta()
    expect(await screen.findByText(NOTA)).toBeInTheDocument()
    unmount()
    dati.soglie = { s: scritta, m: scritta }
    monta(`${BASE}&con=m`)
    await pronta()
    await waitFor(() => expect(within(riquadro('Intensità del periodo')).getAllByRole('img')).toHaveLength(2))
    expect(screen.queryByText(NOTA)).toBeNull()
  })

  it('nel confronto ognuno usa le sue: quelle di Marco non toccano la Forma di Sara', async () => {
    const { unmount } = monta(`${BASE}&con=m`)
    await screen.findByText(/^In giallo: Marco/)
    const valori = () => { const { forma, formaConfronto } = document.querySelector('[data-forma]').dataset; return [forma, formaConfronto] }
    const [sara, marco] = valori()
    unmount()
    dati.soglie = { m: { fcMax: 230, fcSoglia: 215, passoSoglia_s: null, da: null, aggiornatoIl: null } }
    monta(`${BASE}&con=m`)
    await screen.findByText(/^In giallo: Marco/)
    const [sara2, marco2] = valori()
    expect(sara2).toBe(sara)
    expect(marco2).not.toBe(marco)
  })
})

describe('Troppe corse senza frequenza cardiaca', () => {
  it('né stato né linea: solo il perché', async () => {
    dati.corse.s = [...corseFra('2026-05-01', '2026-09-27'), ...corseFra('2026-09-28', '2026-10-14', 1, { km: 18, fc: null })]
    monta()
    await pronta()
    expect(document.querySelector('[data-forma]').dataset.forma).toBe('')
    expect(screen.getByText('Nelle sei settimane fino al 14 ott troppe corse sono senza battito: sembrerebbe più riposo del vero.')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /^Fatica/ })).toBeNull()
  })
})

describe('Un periodo passato', () => {
  it('le barre dei km partono dal primo giorno scelto, non dal lunedì di quella settimana', async () => {
    monta('/report/s?da=2026-07-08&a=2026-08-16&categoria=Running') // un mercoledì
    await pronta()
    const km = riquadro('Km a settimana')
    expect(within(km).getByRole('img').getAttribute('aria-label')).toMatch(/^Km a settimana: settimana dell'8 lug: /)
    expect(within(km).getByText('8 lug')).toBeInTheDocument()
    expect(within(km).queryByText('6 lug')).toBeNull()
  })


  it('lo stato è quello dell\'ultimo giorno del periodo, non di oggi', async () => {
    monta('/report/s?da=2026-07-06&a=2026-08-16&categoria=Running')
    await pronta()
    expect(document.querySelector('[data-forma] p').textContent).toMatch(/16 ago$/)
    expect(screen.queryByText(/^oggi$/i)).toBeNull()
  })
})

describe('La squadra', () => {
  const lista = () => screen.findByRole('list', { name: 'Atleti che corrono' }, { timeout: 4000 })

  it('categoria Corsa e nessun atleta: la lista di chi corre, con le soglie del coach in una lettura', async () => {
    const { leggiSoglieSquadra } = await import('../../lib/soglieDb')
    leggiSoglieSquadra.mockClear()
    monta('/report?periodo=8&categoria=Running')
    expect(within(await lista()).getAllByRole('button')).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: 'Atleta per atleta' })).toBeNull()
    expect(leggiSoglieSquadra).toHaveBeenCalledTimes(1)
  })

  it('le soglie di un atleta cambiano la sua Forma nella lista, e coincidono col suo report', async () => {
    dati.soglie = { s: { fcMax: 230, fcSoglia: 215, passoSoglia_s: null, da: null, aggiornatoIl: null } }
    const { unmount } = monta('/report?periodo=8&categoria=Running')
    const nellaLista = within(await lista()).getByRole('button', { name: /Sara/ }).dataset.forma
    expect(nellaLista).toMatch(/^-?\d+$/)
    unmount()
    monta()
    await pronta()
    expect(document.querySelector('[data-forma]').dataset.forma).toBe(nellaLista)
  })

  it('interruttore spento: il report di sempre, nessuna corsa letta', async () => {
    dati.funzioni = { analisi_corsa: false }
    monta('/report?periodo=8&categoria=Running')
    expect(await screen.findByRole('heading', { name: 'Atleta per atleta' })).toBeInTheDocument()
    expect(dati.letture).toHaveLength(0)
  })

  it('acceso, dalla settimana: la tessera Corsa apre l\'analisi sulle date di quella settimana', async () => {
    dati.corse.s.push(corsa('2026-10-12', { n: 7 }))
    dati.assegnate = [{ id: 'aw-1', athlete_id: 's', completed_date: '2026-10-12', status: 'completed', notes: '',
      workouts: { id: 'w-1', title: 'Corsa', sections: { category: 'Running', steps: [{ type: 'run', duration: '30 min' }] } } }]
    monta('/report')
    const tempo = await screen.findByRole('region', { name: 'Tempo' })
    await user().click(within(tempo).getByRole('button', { name: /Corsa/ }))
    await user().click(await screen.findByRole('button', { name: 'Apri l’analisi della corsa' }))
    await lista()
    dati.assegnate = null
    expect(dove()).toBe('/report?da=2026-10-12&a=2026-10-14&categoria=Running')
  })

  it('con le date libere il tocco le porta nel report dell\'atleta', async () => {
    monta('/report?da=2026-09-01&a=2026-10-10&categoria=Running')
    await user().click(within(await lista()).getByRole('button', { name: /Marco Neri/ }))
    expect(dove()).toBe('/report/m?da=2026-09-01&a=2026-10-10&categoria=Running')
  })

  it('le soglie non si leggono: la lista c\'è, e lo dice', async () => {
    dati.guastoSoglie = true
    monta('/report?periodo=8&categoria=Running')
    await lista()
    expect(screen.getByRole('alert').textContent).toMatch('Non sono riuscito a leggere le soglie scritte dal coach: per ora valgono le stime.')
    dati.guastoSoglie = false
    await user().click(screen.getByRole('button', { name: 'Riprova' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })
})

describe('Interruttore della corsa spento', () => {
  it('un link alla corsa di un atleta mostra i riquadri, non la vecchia pagina', async () => {
    dati.funzioni = { analisi_corsa: false }
    monta(BASE)
    expect(await screen.findByRole('region', { name: 'Cosa fare' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Periodo prima' })).toBeNull()
  })
})
