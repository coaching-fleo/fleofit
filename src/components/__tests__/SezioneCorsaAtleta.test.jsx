import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useParams } from 'react-router-dom'
import { AuthContext } from '../../App'
import { UTENTE } from '../../test/montaPagina'

// Perché questi test esistono (Task 4 dell'analisi della corsa)
// ─────────────────────────────────────────────────────────────
//  · con l'interruttore `analisi_corsa` spento la categoria Corsa del Report
//    resta quella di oggi: la funzione non deve comparire per sbaglio;
//  · acceso, la sezione corsa prende il posto dei riquadri, nell'ordine del
//    design (caselle, Forma, Km, Intensità, Record, Corse);
//  · «nessun numero si inventa»: senza corse una frase e nessun grafico,
//    Forma senza soglie o senza carico una frase e nessuna linea piatta, le
//    corse senza FC dette, lo storico corto detto.

const dati = await vi.hoisted(async () => ({
  atleti: [], assegnazioni: [], pagina: 0, corse: [], guastoCorse: false, funzioni: {}, letture: [],
}))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: dati.atleti,
    come_stai: [],
    get athlete_workouts() { return dati.assegnazioni.slice(dati.pagina * 1000, ++dati.pagina * 1000) },
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))
vi.mock('../../useFunzione', () => ({ useFunzione: (nome) => dati.funzioni[nome] ?? false }))
vi.mock('../../lib/analisiCorsaDb', async (vero) => ({
  fontiCorse: (await vero()).fontiCorse,
  leggiCorseAnalisi: vi.fn(async (_s, athleteId, da, a) => {
    dati.letture.push({ athleteId, da, a })
    return { corse: dati.corse.filter(c => c.giorno >= da && c.giorno <= a), guasto: dati.guastoCorse }
  }),
  leggiChiHaCorso: vi.fn(async () => ({ ids: new Set(), guasto: false })),
  leggiCorseProgrammate: vi.fn(async () => []),
}))
// Il foglio vero porta grafici e letture: qui basta sapere che si apre, e con quale corsa.
vi.mock('../FoglioCorsaGarmin', () => ({
  default: ({ attivita, onChiudi }) => (
    <div role="dialog" aria-label="Vedi la corsa">
      <p>corsa:{attivita.garmin_id || attivita.apple_id}</p>
      <button type="button" aria-label="Chiudi" onClick={onChiudi}>Chiudi</button>
    </div>
  ),
}))

const { default: AnalisiPeriodo, INTERRUTTORE_ANALISI_CORSA } = await import('../AnalisiPeriodo')
const { FUNZIONE_ANALISI_CORSA } = await import('../../lib/analisiCorsa')

function DiUnAtleta() {
  const { id } = useParams()
  return <AnalisiPeriodo atletaId={id} />
}

// Mercoledì 14 ottobre 2026: le 8 settimane vanno dal 24 agosto al 18 ottobre.
const OGGI = new Date('2026-10-14T10:00:00')

const aggiungi = (giorno, n) => {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// Una corsa come la restituisce `leggiCorseAnalisi`.
const corsa = (giorno, { km = 10, passo = 300, fc = 150, fcMax = 195, id, programma = null, giri = null } = {}) => ({
  id: id ?? `g-${giorno}`, fonte: 'garmin', giorno, tipo: 'RUNNING',
  durata_s: km * passo, distanza_m: km * 1000, fc_media: fc, fc_max: fcMax,
  parziali: fc ? Array.from({ length: km }, (_, i) => ({ km: i + 1, tempo_s: passo, passo_s: passo, fc })) : null,
  giri, programma, athlete_workout_id: null,
})
// Una corsa ogni tre giorni fra due date (comprese).
const corseFra = (da, a, opzioni) => {
  const lista = []
  for (let g = da; g <= a; g = aggiungi(g, 3)) lista.push(corsa(g, opzioni))
  return lista
}

let seme = 0
const assegnata = (completed_date, status = 'completed', category = 'Running') => ({
  id: `aw-${++seme}`, athlete_id: 'a1', completed_date, status, notes: '', voice_note_url: null,
  workouts: { id: `w-${seme}`, title: 'Corsa', date: completed_date, sections: { category, steps: [{ type: 'run', duration: '30 min' }] } },
})

const monta = (percorso = '/report/a1?periodo=8&categoria=Running') => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user: UTENTE, role: 'admin' }}>
      <Routes>
        <Route path="/report/:id" element={<DiUnAtleta />} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>
)

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(OGGI)
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  dati.atleti = [{ id: 'a1', name: 'Sara', surname: 'Bianchi', notes: '', photo_url: null }]
  dati.assegnazioni = []
  dati.pagina = 0
  dati.corse = []
  dati.guastoCorse = false
  dati.funzioni = { analisi_corsa: true }
  dati.letture = []
})
afterEach(() => vi.useRealTimers())

describe('Report dell\'atleta, categoria Corsa: l\'interruttore', () => {
  it('AnalisiPeriodo legge lo stesso interruttore di analisiCorsa.js', () => {
    expect(INTERRUTTORE_ANALISI_CORSA).toBe(FUNZIONE_ANALISI_CORSA)
  })

  it('spento: restano i riquadri di oggi, nessuna sezione corsa', async () => {
    dati.funzioni = { analisi_corsa: false }
    dati.corse = corseFra('2026-08-25', '2026-10-13')
    monta()
    expect(await screen.findByRole('heading', { name: 'Aderenza per settimana' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Quanta fatica ha addosso' })).toBeNull()
    expect(dati.letture).toHaveLength(0)
  })

  it('acceso ma con un\'altra categoria: restano i riquadri di oggi', async () => {
    dati.corse = corseFra('2026-08-25', '2026-10-13')
    monta('/report/a1?periodo=8&categoria=Hyrox')
    expect(await screen.findByRole('heading', { name: 'Aderenza per settimana' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Quanta fatica ha addosso' })).toBeNull()
  })
})

describe('La sezione corsa del Report dell\'atleta', () => {
  it('acceso: caselle, Forma, Km, Intensità, Record e Corse, in quest\'ordine, al posto dei riquadri', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13')
    dati.assegnazioni = [
      assegnata('2026-09-01'), assegnata('2026-09-08'), assegnata('2026-09-15', 'pending'),
      // Un Hyrox non è una corsa programmata, e un giorno futuro non conta ancora.
      assegnata('2026-09-22', 'completed', 'Hyrox'), assegnata('2026-10-16', 'pending'),
    ]
    monta()
    const titoli = (await screen.findAllByRole('heading')).map(h => h.textContent)
    await waitFor(() => expect(screen.getAllByRole('heading').map(h => h.textContent)).toContain('Corse del periodo'))
    const ordine = screen.getAllByRole('heading').map(h => h.textContent)
      .filter(t => ['Quanta fatica ha addosso', 'Km a settimana', 'Sta migliorando?', 'Intensità del periodo', 'Record del periodo', 'Corse del periodo'].includes(t))
    expect(ordine).toEqual(['Quanta fatica ha addosso', 'Km a settimana', 'Sta migliorando?', 'Intensità del periodo', 'Record del periodo', 'Corse del periodo'])
    expect(titoli).not.toContain('Aderenza per settimana')
    expect(screen.queryByRole('heading', { name: 'Aderenza per settimana' })).toBeNull()

    const caselle = screen.getAllByTestId('casella-corsa').map(c => c.querySelector('p').textContent)
    expect(caselle).toEqual(['Distanza', 'Tempo', 'Passo medio', 'Corse programmate fatte'])
    const programmate = screen.getAllByTestId('casella-corsa')[3]
    expect(programmate.textContent).toMatch(/2 su 3/)
    // Nessuna corsa col programma: niente «nel passo», ma il posto resta.
    expect(programmate.textContent).not.toMatch(/nel passo/)
    expect(within(programmate).getByTestId('riga-nel-passo')).toBeInTheDocument()

    expect(screen.getAllByTestId('casella-corsa')[2].textContent).toMatch('5:00 /km')
    expect(screen.getByText('Le zone possono non coincidere con quelle dell\'orologio dell\'atleta')).toBeInTheDocument()
    // La didascalia dice la finestra vera: dal 24 agosto a oggi (14 ottobre) sono 52 giorni.
    expect(screen.getByText('Le frecce confrontano con i 52 giorni subito prima.')).toBeInTheDocument()
    // Storico lungo e corse tutte con la FC: nessun avviso.
    expect(screen.queryByText(/Lo vedrai/)).toBeNull()
    expect(screen.queryByText(/senza battito/)).toBeNull()
    // Le corse dal periodo prima della Forma (42 giorni) e delle soglie (12 settimane).
    expect(dati.letture[0].athleteId).toBe('a1')
    expect(dati.letture[0].da <= aggiungi('2026-08-24', -84)).toBe(true)
  })

  it('dice da quale orologio vengono i numeri, prima dei riquadri', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13').map(c => ({ ...c, dispositivo: 'Forerunner 265' }))
    monta()
    const fonte = await screen.findByText('Dati da Garmin Forerunner 265')
    const forma = screen.getByRole('heading', { name: 'Quanta fatica ha addosso' })
    expect(fonte.compareDocumentPosition(forma) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('«nel passo: 2 su 3» con almeno tre corse col programma', async () => {
    const prog = [{ tipo: 'corsa', obiettivo: 'passo', veloce_s: 290, lento_s: 310 }]
    dati.corse = [
      ...corseFra('2026-05-01', '2026-09-30'),
      corsa('2026-10-05', { programma: prog, giri: [{ n: 1, passo_s: 300 }] }),
      corsa('2026-10-07', { programma: prog, giri: [{ n: 1, passo_s: 305 }] }),
      corsa('2026-10-09', { programma: prog, giri: [{ n: 1, passo_s: 400 }] }),
    ]
    monta()
    expect(await screen.findByText('nel passo: 2 su 3')).toBeInTheDocument()
  })

  it('sei settimane di corse su un periodo di otto: nessun avviso di poco storico', async () => {
    dati.corse = corseFra('2026-09-01', '2026-10-13')
    monta()
    expect(await screen.findByRole('img', { name: /^Fatica/ })).toBeInTheDocument()
    expect(screen.queryByText(/Lo vedrai/)).toBeNull()
  })

  it('le frecce delle caselle dicono anche a voce se il numero sale o scende', async () => {
    // Nel periodo 10 km a 5:00, in quello prima 8 km a 5:30.
    dati.corse = [...corseFra('2026-05-01', '2026-08-23', { km: 8, passo: 330 }), ...corseFra('2026-08-24', '2026-10-13')]
    monta()
    const caselle = await screen.findAllByTestId('casella-corsa')
    const aVoce = caselle.map(c => c.querySelector('.sr-only')?.parentElement.textContent)
    expect(aVoce[0]).toMatch(/^in aumento (del |dell')\d+%$/)
    expect(aVoce[2]).toBe('più veloce del 9%')
  })

  it('zone dalla sola FC massima: l\'intensità avvisa che una corsa facile può sembrare media', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13') // 150 su 195: nessuno sforzo da soglia
    monta()
    expect(await screen.findByText("Senza la FC di soglia le zone si calcolano sulla FC massima: una corsa facile può risultare di intensità media.")).toBeInTheDocument()
  })
  it('con la FC di soglia nessun avviso', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13').map((c, i) => (i % 3 ? c
      : { ...c, fc_max: 188, parziali: c.parziali.map((p, k) => (k > 1 && k < 8 ? { ...p, fc: 172 } : p)) }))
    monta()
    expect((await screen.findByRole('button', { name: /^Soglie/ })).textContent).toMatch('FC di soglia 172')
    expect(screen.queryByText(/Senza la FC di soglia/)).toBeNull()
  })

  it('solo corse facili: le soglie restano «—», e la riga dice cosa serve', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13', { fc: 138, fcMax: 150 })
    monta()
    const riga = await screen.findByRole('button', { name: /^Soglie/ })
    expect(riga.textContent).toMatch('FC massima — · FC di soglia — · Passo di soglia —')
    expect(riga.textContent).toMatch('Per stimarle servono più corse con il battito, sia facili sia intense. Se le conosci, scrivile tu.')
  })

  it('senza corse nel periodo: una frase, nessun grafico', async () => {
    dati.corse = corseFra('2026-03-01', '2026-06-01')
    const { container } = monta()
    expect(await screen.findByText('Nessuna corsa in questo periodo')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Quanta fatica ha addosso' })).toBeNull()
    expect(container.querySelector('svg[role="img"]')).toBeNull()
  })

  it('le corse senza FC non contano nella Forma, e lo dice', async () => {
    dati.corse = [
      ...corseFra('2026-05-01', '2026-10-10'),
      corsa('2026-10-11', { fc: null, fcMax: null }),
      corsa('2026-10-12', { fc: null, fcMax: null }),
    ]
    monta()
    expect(await screen.findByText('2 corse senza battito qui non contano.')).toBeInTheDocument()
  })

  describe('meno di quattro settimane di corse', () => {
    beforeEach(() => { dati.corse = corseFra('2026-09-20', '2026-10-13') })

    it('niente stato: dice da quando ci sarà, senza grafico', async () => {
      monta()
      expect(await screen.findByText('Per capire qual è il suo solito servono quattro settimane di corse. Lo vedrai dal 18 ottobre.')).toBeInTheDocument()
      expect(document.querySelector('[data-forma]').dataset.forma).toBe('')
      expect(screen.queryByRole('img', { name: /^Fatica/ })).toBeNull()
    })
    it('i km dicono da quando ci sono corse, e i record non sono «dell\'anno»', async () => {
      monta()
      expect(await screen.findByText('Corse registrate dal 20 settembre.')).toBeInTheDocument()
      expect(screen.getAllByText('Migliore dal 20 set').length).toBeGreaterThan(0)
      expect(screen.queryByText(/dell'anno|Nell'anno/)).toBeNull()
    })
    it('i km partono dalla settimana della prima corsa, non da settimane vuote', async () => {
      monta()
      const km = (await screen.findByRole('img', { name: /^Km a settimana/ })).getAttribute('aria-label')
      expect(km).toMatch(/^Km a settimana: settimana del 14 set: /)
      expect(km).not.toMatch(/7 set/)
    })
    it('niente frecce, niente frase sulle frecce e niente posto vuoto', async () => {
      monta()
      const [distanza] = await screen.findAllByTestId('casella-corsa')
      expect(screen.queryByText(/Le frecce confrontano/)).toBeNull()
      expect(distanza.querySelectorAll('div')).toHaveLength(0)
    })
  })

  it('un periodo prima conosciuto solo in parte non dà frecce', async () => {
    dati.corse = corseFra('2026-08-10', '2026-10-13') // il periodo prima comincia il 3 luglio
    monta()
    await screen.findAllByTestId('casella-corsa')
    expect(screen.queryByText(/Le frecce confrontano/)).toBeNull()
  })

  it('il grafico della Forma comincia dalla prima corsa, non da una linea a zero', async () => {
    dati.corse = corseFra('2026-09-10', '2026-10-13')
    monta()
    const linea = (await screen.findByRole('img', { name: /^Fatica/ })).querySelector('[data-linea="ultimi"]')
    expect(linea.getAttribute('d').match(/[MC]/g)).toHaveLength(35) // 10 settembre – 14 ottobre
    expect(screen.getByText('Il grafico parte dalla prima corsa registrata con il battito.')).toBeInTheDocument()
  })

  it('una corsa porta il nome dell\'allenamento, non quello automatico di Garmin', async () => {
    const con = (giorno, title) => {
      const a = assegnata(giorno)
      a.workouts.title = title
      dati.assegnazioni.push(a)
      return { ...corsa(giorno), athlete_workout_id: a.id }
    }
    dati.corse = [...corseFra('2026-05-01', '2026-10-09'), con('2026-10-11', 'Lungo lento'), con('2026-10-12', 'Corsa da Garmin · lun 12 ott')]
    monta()
    const elenco = await screen.findByRole('list', { name: 'Corse del periodo' })
    expect(within(elenco).getByText('Lungo lento')).toBeInTheDocument()
    expect(within(elenco).queryByText(/da Garmin/)).toBeNull()
  })

  it('senza soglie la Forma è una frase, non un grafico piatto', async () => {
    // FC media sì, ma né FC massima né parziali: nessuna soglia stimabile.
    dati.corse = corseFra('2026-05-01', '2026-10-13').map(c => ({ ...c, fc_max: null, parziali: null }))
    monta()
    expect(await screen.findByText('Per saperlo servono più corse registrate con il battito, sia facili sia intense. Se conosci la FC massima dell\'atleta, scrivila nelle soglie.')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /^Fatica/ })).toBeNull()
    // La FC c'è: mancano le soglie. Km e Intensità lo dicono, senza «Senza FC».
    expect(screen.getAllByText('Per le zone servono più corse con il battito, sia facili sia intense.')).toHaveLength(2)
    expect(screen.queryByText('Senza battito')).toBeNull()
    expect(screen.queryByText(/Per l'intensità servono corse/)).toBeNull()
    // I km restano: sono veri.
    expect(screen.getByRole('img', { name: /Km a settimana/ })).toBeInTheDocument()
  })

  it('corse senza distanza: «—», mai «0 km»', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13').map(c => ({ ...c, distanza_m: null }))
    monta()
    const caselle = await screen.findAllByTestId('casella-corsa')
    expect(caselle[0].textContent).toMatch(/^Distanza—/)
    expect(caselle[2].textContent).toMatch(/^Passo medio—/)
    expect(screen.queryByText(/^0 km$/)).toBeNull()
    // Nemmeno l'asse dei km si inventa un «1 km» (quello dei record è un nome, non un valore).
    const volume = screen.getByRole('heading', { name: 'Km a settimana' }).closest('section')
    expect(volume.textContent).not.toMatch(/\d km/)
    expect(screen.getByText('Le corse di questo periodo non hanno la distanza.')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Km a settimana/ })).toBeNull()
  })

  it('una settimana di sole corse senza distanza: a voce non è «0 km»', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13')
      .filter(c => c.giorno < '2026-09-07' || c.giorno > '2026-09-13')
      .map(c => (c.giorno >= '2026-08-31' && c.giorno <= '2026-09-06' ? { ...c, distanza_m: null } : c))
    monta()
    const barre = (await screen.findByRole('img', { name: /Km a settimana/ })).getAttribute('aria-label')
    expect(barre).toMatch('settimana del 31 ago: distanza non registrata')
    expect(barre).toMatch('settimana del 7 set: nessuna corsa')
    expect(barre).not.toMatch(/: 0 km/)
  })

  it('una lettura fallita lo dice, senza grafici', async () => {
    dati.guastoCorse = true
    dati.corse = corseFra('2026-05-01', '2026-10-13')
    const { container } = monta()
    expect(await screen.findByText('Non sono riuscito a leggere le corse')).toBeInTheDocument()
    expect(container.querySelector('svg[role="img"]')).toBeNull()
  })

  it('toccare una corsa apre «Vedi la corsa»', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13')
    monta()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const elenco = await screen.findByRole('list', { name: 'Corse del periodo' })
    // La più recente in cima: il 13 ottobre.
    const prima = within(elenco).getAllByRole('button')[0]
    expect(prima.textContent).toMatch(/13 ott/)
    await user.click(prima)
    const foglio = await screen.findByRole('dialog', { name: 'Vedi la corsa' })
    expect(foglio.textContent).toMatch('corsa:g-2026-10-13')
  })

  it('l\'intensità dice zona per zona quanto e con quali battiti', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13').map((c, i) => (i % 3 ? c
      : { ...c, fc_max: 188, parziali: c.parziali.map((p, k) => (k > 1 && k < 8 ? { ...p, fc: 172 } : p)) }))
    monta()
    const righe = within(await screen.findByRole('table', { name: 'Zona per zona' })).getAllByRole('row').map(r => r.textContent)
    expect(righe).toHaveLength(5)
    // Soglia 172: 85% = 146,2 e 100% = 172, come le conta `zonaDi`.
    expect(righe[0]).toMatch(/sotto 147 bpm\d+%$/)
    expect(righe[4]).toMatch(/da 172 bpm\d+%$/)
    expect(righe.reduce((t, r) => t + Number(r.match(/(\d+)%$/)[1]), 0)).toBeGreaterThanOrEqual(98)
  })

  it('tante corse: solo le ultime, e le altre mese per mese', async () => {
    dati.corse = corseFra('2026-05-01', '2026-10-13')
    monta()
    const u = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const elenco = await screen.findByRole('list', { name: 'Corse del periodo' })
    expect(within(elenco).getAllByRole('button')).toHaveLength(5)
    await u.click(screen.getByRole('button', { name: /^Vedi tutte le \d+ corse$/ }))
    // Il mese più recente è già aperto, uno alla volta.
    const mese = (n) => within(elenco).getByRole('button', { name: n })
    expect(mese(/^Ottobre 2026/)).toHaveAttribute('aria-expanded', 'true')
    await u.click(mese(/^Settembre 2026/))
    expect(mese(/^Ottobre 2026/)).toHaveAttribute('aria-expanded', 'false')
    expect(within(elenco).getByRole('list', { name: 'Settembre 2026' })).toBeInTheDocument()
    await u.click(screen.getByRole('button', { name: 'Mostra solo le più recenti' }))
    expect(within(elenco).getAllByRole('button')).toHaveLength(5)
  })
})
