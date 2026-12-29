import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'
import { UTENTE } from '../../test/montaPagina'

const dati = await vi.hoisted(async () => ({ atleti: [], guasti: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athletes: dati.atleti }), { erroreSu: () => dati.guasti })
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const { default: AtletiReport, TastoAtleti } = await import('../report/AtletiReport')
const { useScartoReport } = await import('../report/listaAtleti')

const atleta = (id, name, surname, extra = {}) => ({ id, name, surname, notes: '', photo_url: null, deleted_at: null, ...extra })
const TANTI = [
  atleta('a1', 'Marco', 'Rossi'), atleta('a2', 'Niccolò', 'Bianchi'), atleta('a3', 'Anna', 'Verdi'),
  ...Array.from({ length: 9 }, (_, i) => atleta(`x${i}`, 'Zeno', `Prova${i}`)),
]
const veraMedia = window.matchMedia
const finestra = (larga) => {
  window.matchMedia = (q) => ({ matches: larga >= Number(/min-width: (\d+)px/.exec(q)?.[1] ?? Infinity), media: q, addEventListener() {}, removeEventListener() {} })
}

// Come le pagine vere: a ogni atleta riparte da capo.
const Pagina = () => { const l = useLocation(); return <Interna key={l.pathname} l={l} /> }
function Interna({ l }) {
  const [scarto, setScarto] = useScartoReport()
  return <><p>rotta:{l.pathname}{l.search}</p><p>scarto:{scarto}</p><button onClick={() => setScarto(s => s - 1)}>prima</button><TastoAtleti /></>
}
const monta = (percorso = '/report', role = 'admin') => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user: UTENTE, role }}>
      <Routes><Route element={<AtletiReport />}>
        <Route path="/report" element={<Pagina />} /><Route path="/report/:id" element={<Pagina />} />
      </Route></Routes>
    </AuthContext.Provider>
  </MemoryRouter>
)
const elenco = () => screen.findByRole('list', { name: 'Scegli il report' })
const nomi = (ul) => within(ul).queryAllByRole('button').map(b => b.textContent)

beforeEach(() => { dati.atleti = TANTI; dati.guasti = []; finestra(1440) })
afterEach(() => { window.matchMedia = veraMedia })

describe('La lista degli atleti accanto al report', () => {
  it('mostra tutti in ordine alfabetico, senza gli atleti di prova né gli eliminati', async () => {
    dati.atleti = [...TANTI, atleta('t1', 'Finto', 'Test', { notes: '[TEST]' })]
    monta()
    const v = nomi(await elenco())
    expect(v.slice(0, 4)).toEqual(['Tutta la squadra', 'Anna Verdi', 'Marco Rossi', 'Niccolò Bianchi'])
    expect(v).toHaveLength(TANTI.length + 1)
    expect(finto.chiamateA('athletes', 'is').at(-1).args).toEqual(['deleted_at', null])
  })

  it('cerca a parole in qualunque ordine e senza accenti, e lo dice se non trova nessuno', async () => {
    monta()
    const ul = await elenco()
    const campo = screen.getByRole('searchbox', { name: 'Cerca atleta' })
    await userEvent.type(campo, 'bianchi niccolo')
    expect(nomi(ul)).toEqual(['Niccolò Bianchi'])
    await userEvent.type(campo, 'zz')
    expect(within(ul).getByText('Nessun atleta con questo nome.')).toBeInTheDocument()
  })

  it('con pochi atleti non mette la ricerca', async () => {
    dati.atleti = TANTI.slice(0, 3)
    monta()
    await elenco()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('apre un altro atleta sullo stesso periodo e sulla stessa settimana, e la ricerca resta', async () => {
    monta('/report/a1?da=2026-11-02&a=2026-11-22&con=a3')
    const ul = await elenco()
    expect(within(ul).getByRole('button', { name: 'Marco Rossi' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(screen.getByRole('button', { name: 'prima' }))
    await userEvent.type(screen.getByRole('searchbox'), 'anna')
    await userEvent.click(within(ul).getByRole('button', { name: 'Anna Verdi' }))
    expect(await screen.findByText('rotta:/report/a3?da=2026-11-02&a=2026-11-22')).toBeInTheDocument()
    expect(screen.getByText('scarto:-1')).toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveValue('anna')
    expect(within(ul).getByRole('button', { name: 'Anna Verdi' })).toHaveAttribute('aria-current', 'page')
  })

  it('se la lettura fallisce lo dice e si può riprovare', async () => {
    dati.guasti = ['athletes']
    const zitto = vi.spyOn(console, 'error').mockImplementation(() => {})
    monta()
    expect(await screen.findByText('Non sono riuscito a leggere gli atleti.')).toBeInTheDocument()
    dati.guasti = []
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }))
    expect(nomi(await elenco())).toContain('Anna Verdi')
    zitto.mockRestore()
  })

  it('sul telefono e sull’iPhone Duo sta nel foglio, che si chiude quando si sceglie', async () => {
    for (const larga of [390, 951]) {
      finestra(larga)
      const { unmount } = monta('/report?periodo=8')
      const tasto = await screen.findByRole('button', { name: 'Scegli un atleta' })
      expect(screen.queryByRole('list', { name: 'Scegli il report' })).toBeNull()
      await userEvent.click(tasto)
      await userEvent.click(within(await screen.findByRole('dialog', { name: 'Atleti' })).getByRole('button', { name: 'Marco Rossi' }))
      expect(await screen.findByText('rotta:/report/a1?periodo=8')).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      unmount()
    }
  })

  it('l’atleta non vede la lista e non legge nessuno', async () => {
    const da = vi.spyOn(finto.supabase, 'from')
    monta('/report', 'athlete')
    expect(await screen.findByText('rotta:/report')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Scegli un atleta' })).toBeNull()
    expect(screen.queryByRole('complementary')).toBeNull()
    expect(da).not.toHaveBeenCalled()
    da.mockRestore()
  })
})
