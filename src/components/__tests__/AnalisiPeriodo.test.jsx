import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation, useParams } from 'react-router-dom'
import { AuthContext } from '../../App'
import { UTENTE } from '../../test/montaPagina'
import { traccia } from '../../lib/avvioStatistiche'
import { COACHING_ID } from '../../lib/constants'

// Perché questi test esistono
// ────────────────────────────
//  · la lettura A PAGINE: con una squadra grande e 26 settimane le righe
//    superano il limite di una lettura sola, e una pagina troncata in silenzio
//    mostrerebbe un'aderenza più bassa del vero (Review Focus 1 del piano);
//  · la lettura fallita, che non deve sembrare una squadra ferma;
//  · il filtro sull'atleta, che vive nell'URL per poter tornare indietro;
//  · dal 17/12/2026 Analisi sta DENTRO il Report (`?periodo=`): il vecchio
//    indirizzo rimanda lì, e sul telefono la tabella diventa una lista.

const dati = await vi.hoisted(async () => ({ atleti: [], assegnazioni: [], guasti: [], pagina: 0, comeStai: [], paginaCS: 0 }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(
    () => ({
      athletes: dati.atleti,
      // Come `athlete_workouts`: ogni lettura è la pagina successiva da 1000.
      get come_stai() { return dati.comeStai.slice(dati.paginaCS * 1000, ++dati.paginaCS * 1000) },
      // Ogni lettura di `athlete_workouts` è una pagina successiva da 1000.
      // Un getter, perché la funzione gira a ogni `from()` di QUALUNQUE tabella.
      get athlete_workouts() { return dati.assegnazioni.slice(dati.pagina * 1000, ++dati.pagina * 1000) },
    }),
    { erroreSu: () => dati.guasti }
  )
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))
// Statistiche d'uso: `traccia` finta.
vi.mock('../../lib/avvioStatistiche', () => ({ traccia: vi.fn() }))

const Analisi = (await import('../../pages/Analisi')).default
const AnalisiPeriodo = (await import('../AnalisiPeriodo')).default

function DiUnAtleta() {
  const { id } = useParams()
  return <AnalisiPeriodo atletaId={id} />
}

// Mercoledì 14 ottobre 2026.
const OGGI = new Date('2026-10-14T10:00:00')

const atleta = (id, name) => ({ id, name, surname: 'Rossi', notes: '', photo_url: null })

let seme = 0
const fatto = (athlete_id, completed_date) => ({
  id: `aw-${++seme}`, athlete_id, completed_date, status: 'completed', notes: '[RPE: 7/10]', voice_note_url: null,
  workouts: { id: `w-${seme}`, title: 'Allenamento', sections: { category: 'Hyrox', blocks: [{ type: 'AMRAP', params: { duration: '30 min' } }] } },
})

function Sonda() {
  const l = useLocation()
  return <p>rotta:{l.pathname}{l.search}</p>
}
const rotta = () => screen.getByText(/^rotta:/).textContent.replace('rotta:', '')

const monta = (percorso = '/report?periodo=8') => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user: UTENTE, role: 'admin' }}>
      <Sonda />
      <Routes>
        <Route path="/analisi" element={<Analisi />} />
        <Route path="/report" element={<AnalisiPeriodo />} />
        <Route path="/report/:id" element={<DiUnAtleta />} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>
)

const schermo = (largo) => {
  window.matchMedia = vi.fn(() => ({ matches: largo, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(OGGI)
  schermo(true)
  dati.atleti = [atleta('a1', 'Anna'), atleta('a2', 'Bruno'), atleta(COACHING_ID, 'Coach')]
  dati.assegnazioni = []
  dati.guasti = []
  dati.pagina = 0
  dati.comeStai = []
  dati.paginaCS = 0
  finto.chiamate.length = 0
  traccia.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('Analisi — statistiche d\'uso', () => {
  it('aprire un periodo lungo dice report_aperto «analisi», una volta sola', async () => {
    monta()
    await screen.findByRole('row', { name: /Anna/ })
    expect(traccia.mock.calls).toEqual([['report_aperto', { tipo: 'analisi' }]])
  })
})

describe('Analisi', () => {
  it('legge a pagine finché ce ne sono, e conta tutte le sedute', async () => {
    const giorni = ['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08']
    dati.assegnazioni = Array.from({ length: 1600 }, (_, i) => fatto('a1', giorni[i % giorni.length]))
    monta()
    const riga = await screen.findByRole('row', { name: /Anna/ })
    // it-IT non raggruppa sotto le 10.000: «1600». Con una pagina sola sarebbe 1000.
    expect(riga.textContent).toMatch(/Anna Rossi1600/)
    expect(finto.chiamateA('athlete_workouts', 'range')).toHaveLength(2)
    // Il coach non è un atleta da seguire.
    expect(screen.queryByRole('row', { name: /Coach/ })).toBeNull()
  })

  it('una lettura fallita lo dice, senza grafici vuoti', async () => {
    dati.guasti = ['athlete_workouts']
    const { container } = monta()
    expect(await screen.findByText(/Non sono riuscito a leggere/)).toBeInTheDocument()
    expect(container.querySelector('svg[role="img"]')).toBeNull()
  })

  it('un clic su un atleta apre il suo report con lo stesso periodo', async () => {
    dati.assegnazioni = [fatto('a1', '2026-10-05'), fatto('a2', '2026-10-06')]
    monta('/report?periodo=12')
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(await screen.findByRole('row', { name: /Bruno/ }))
    await waitFor(() => expect(rotta()).toBe('/report/a2?periodo=12'))
  })

  it('nel report di un atleta ci sono solo i suoi numeri', async () => {
    dati.assegnazioni = [fatto('a1', '2026-10-05'), fatto('a2', '2026-10-06')]
    monta('/report/a1?periodo=8')
    expect(await screen.findByRole('row', { name: /Anna/ })).toBeInTheDocument()
    expect(screen.queryByRole('row', { name: /Bruno/ })).toBeNull()
    // «Atleti attivi 1 su 1» non dice niente su un atleta solo.
    expect(screen.queryByText('Atleti attivi')).toBeNull()
  })

  it('nel report di un atleta si leggono solo le sue righe, in quello di squadra quelle di tutti', async () => {
    dati.assegnazioni = [fatto('a1', '2026-10-05')]
    const { unmount } = monta('/report/a1?periodo=8')
    await screen.findByRole('row', { name: /Anna/ })
    expect(finto.chiamateA('athlete_workouts', 'eq').map(c => c.args)).toEqual([['athlete_id', 'a1']])
    expect(finto.chiamateA('come_stai', 'eq').map(c => c.args)).toEqual([['athlete_id', 'a1']])
    unmount()
    finto.chiamate.length = 0
    dati.pagina = 0
    monta()
    await screen.findByRole('row', { name: /Anna/ })
    expect(finto.chiamateA('athlete_workouts', 'eq')).toEqual([])
    expect(finto.chiamateA('come_stai', 'eq')).toEqual([])
  })

  it('atleta non in rubrica, sul PC: niente «Esporta CSV», che scaricherebbe tutta la squadra a zero', async () => {
    schermo(true)
    monta('/report/tolto?periodo=8')
    await screen.findByText('Questo atleta non è in rubrica')
    expect(screen.queryByRole('button', { name: /Esporta CSV/ })).toBeNull()
  })

  it('un atleta che non è più in rubrica: lo dice, invece di mostrare la squadra al suo posto', async () => {
    monta('/report/tolto?periodo=8')
    expect(await screen.findByText('Questo atleta non è in rubrica')).toBeInTheDocument()
    expect(screen.queryByRole('row')).toBeNull()
  })

  it('lo storico di un esercizio compare solo con un atleta scelto', async () => {
    const conEsercizio = { ...fatto('a1', '2026-10-05') }
    conEsercizio.workouts = { ...conEsercizio.workouts, sections: { category: 'Hyrox', blocks: [{ type: 'For Time', params: { rounds: '1' }, exercises: [{ id: 1, name: 'Wall Balls', reps: '20', kg: '9' }] }] } }
    dati.assegnazioni = [conEsercizio]
    const { unmount } = monta()
    await screen.findByRole('row', { name: /Anna/ })
    expect(screen.queryByRole('heading', { name: 'Storico di un esercizio' })).toBeNull()
    unmount()

    dati.pagina = 0
    monta('/report/a1?periodo=8')
    expect(await screen.findByRole('heading', { name: 'Storico di un esercizio' })).toBeInTheDocument()
    expect(await screen.findByText(/9 kg · 20 rip\./)).toBeInTheDocument()
  })

  it('«Esporta CSV» scarica la tabella degli atleti', async () => {
    dati.assegnazioni = [fatto('a1', '2026-10-05')]
    let blob = null
    const crea = vi.fn((b) => { blob = b; return 'blob:finto' })
    URL.createObjectURL = crea
    URL.revokeObjectURL = vi.fn()
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    monta()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(await screen.findByRole('button', { name: /Esporta CSV/ }))
    expect(crea).toHaveBeenCalledTimes(1)
    // `Blob.text()` toglie il BOM leggendo: lo si cerca nei byte (EF BB BF).
    const byte = new Uint8Array(await blob.arrayBuffer())
    expect([...byte.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const testo = await blob.text()
    expect(testo).toMatch(/^Atleta;In pausa;Sedute/)
    expect(testo).toMatch(/Anna Rossi;;1;100;0,5;7;/)
    expect(clic).toHaveBeenCalled()
    clic.mockRestore()
  })

  it('«Come sta»: la media del periodo per atleta, «—» per chi non ha mai risposto', async () => {
    dati.assegnazioni = [fatto('a1', '2026-10-05'), fatto('a2', '2026-10-06')]
    dati.comeStai = [
      { athlete_id: 'a1', giorno: '2026-10-05', sonno: 4, energia: 5, dolori: null, stress: null },
      { athlete_id: 'a1', giorno: '2026-10-12', sonno: 3, energia: 3, dolori: 3, stress: 3 },
    ]
    monta()
    const anna = await screen.findByRole('row', { name: /Anna/ })
    expect(screen.getByRole('columnheader', { name: /Come sta/ })).toBeInTheDocument()
    // (4,5 + 3) / 2 = 3,8 — la media dei giorni, non delle singole risposte.
    expect(anna.textContent).toMatch(/3,8/)
    expect(screen.getByRole('row', { name: /Bruno/ }).textContent).toMatch(/—/)
    expect(screen.getByRole('heading', { name: 'Come sta' })).toBeInTheDocument()
  })

  it('«Come sta» legge a pagine: oltre mille risposte non se ne perde nessuna', async () => {
    dati.assegnazioni = [fatto('a1', '2026-10-05')]
    // 1200 risposte di Bruno (2) e, per ultima, una di Anna (5): con una
    // lettura sola la sua andrebbe persa e la cella direbbe «—».
    dati.comeStai = [
      ...Array.from({ length: 1200 }, () => ({ athlete_id: 'a2', giorno: '2026-10-05', sonno: 2, energia: 2, dolori: 2, stress: 2 })),
      { athlete_id: 'a1', giorno: '2026-10-06', sonno: 5, energia: 5, dolori: 5, stress: 5 },
    ]
    monta()
    const anna = await screen.findByRole('row', { name: /Anna/ })
    await waitFor(() => expect(anna.textContent).toMatch(/5\/5/))
    expect(finto.chiamateA('come_stai', 'range')).toHaveLength(2)
  })

  it('il vecchio indirizzo /analisi porta al report, con atleta, periodo e categoria', async () => {
    monta('/analisi?atleta=a1&periodo=12&categoria=Running')
    await waitFor(() => expect(rotta()).toBe('/report/a1?periodo=12&categoria=Running'))
    dati.pagina = 0
  })

  it('sul telefono: niente Esporta e la tabella è una lista', async () => {
    schermo(false)
    dati.assegnazioni = [fatto('a1', '2026-10-05')]
    monta()
    const lista = await screen.findByRole('list', { name: 'Atleti' })
    expect(within(lista).getByRole('button', { name: /Anna Rossi/ })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByRole('button', { name: /Esporta CSV/ })).toBeNull()
  })
})

// ── Le date libere (22/12/2026): `?da=&a=` ────────────────────────────────

describe('Analisi — «Dal… al…»', () => {
  const LIBERO = '/report?da=2026-09-09&a=2026-09-22'

  it('conta solo i giorni scelti, anche in mezzo alla settimana', async () => {
    // 8 e 23 settembre stanno nella stessa settimana del primo e dell'ultimo giorno.
    dati.assegnazioni = ['2026-09-08', '2026-09-09', '2026-09-16', '2026-09-22', '2026-09-23'].map(g => fatto('a1', g))
    monta(LIBERO)
    expect((await screen.findByRole('row', { name: /Anna/ })).textContent).toMatch(/Anna Rossi3100%/)
    expect(screen.getByText('9 set – 22 set 2026')).toBeInTheDocument()
  })

  it('legge anche il periodo prima e le quattro settimane dell\'ACWR', async () => {
    monta('/report?da=2026-10-12&a=2026-10-13')
    await screen.findByRole('row', { name: /Anna/ })
    expect(finto.chiamateA('athlete_workouts', 'gte')[0].args).toEqual(['completed_date', '2026-09-14'])
    expect(finto.chiamateA('athlete_workouts', 'lte')[0].args).toEqual(['completed_date', '2026-10-18'])
  })

  it('un periodo passato: l\'ACWR è quello della settimana intera, e il titolo dice quale', async () => {
    // Cinque settimane uguali, tre sedute l'una: ACWR 1. Il periodo finisce di
    // martedì: contando solo due giorni sembrerebbe uno scarico (0,33).
    const lunedi = ['2026-08-24', '2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21']
    const piu = (g, n) => { const d = new Date(`${g}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
    dati.assegnazioni = lunedi.flatMap(g => [0, 3, 5].map(n => fatto('a1', piu(g, n))))
    monta('/report?da=2026-08-26&a=2026-09-22')
    expect((await screen.findByRole('row', { name: /Anna/ })).textContent).toMatch(/-11—/) // scarto -1, ACWR 1, «Come sta» —
    expect(screen.getByRole('heading', { name: 'Carico: ACWR della settimana del 21 set' })).toBeInTheDocument()
  })

  it('un clic su un atleta porta con sé le date', async () => {
    dati.assegnazioni = [fatto('a2', '2026-09-10')]
    monta(`${LIBERO}&categoria=Hyrox`)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(await screen.findByRole('row', { name: /Bruno/ }))
    await waitFor(() => expect(rotta()).toBe('/report/a2?da=2026-09-09&a=2026-09-22&categoria=Hyrox'))
  })

  it('cinquantadue settimane che toccano 53 lunedì: ci sono tutte', async () => {
    monta('/report?da=2020-01-01&a=2026-10-14')
    const mappa = await screen.findByRole('img', { name: 'Aderenza di Anna Rossi' })
    expect(mappa.querySelectorAll('[data-cella]')).toHaveLength(53)
  })
})
