import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'
import { AuthContext } from '../../App'
import { salvaBozzaWorkout, cancellaBozzaWorkout } from '../../lib/bozzaWorkout'

// «Prepara workout con IA» dalla scheda atleta (08/12/2026): una voce del menu
// ⋯ e `?prepara=1` (lo strumento `apri` dell'IA). Il foglio è pigro: se
// l'aggancio si rompe, la voce c'è e non succede niente.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [{ id: 'a1', name: 'Sara', surname: 'Rossi', photo_url: null, notes: null }],
    athlete_workouts: [],
    personal_records: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const AthleteDetail = (await import('../AthleteDetail')).default
const COACH = { user: { id: 'coach', email: 'c@f.it' }, role: 'admin' }

afterEach(() => { sessionStorage.clear(); cancellaBozzaWorkout('a1') })

describe('Prepara workout dalla scheda atleta', () => {
  it('il coach apre il foglio dal menu della scheda', async () => {
    montaPagina(<AthleteDetail />, { role: 'admin', user: COACH.user, percorso: '/athletes/a1', rotta: '/athletes/:id' })
    const user = userEvent.setup()
    await user.click(await screen.findByLabelText('Altre azioni'))
    await user.click(await screen.findByRole('menuitem', { name: /Prepara workout con IA/ }))
    expect(await screen.findByRole('dialog', { name: 'Prepara workout' })).toBeInTheDocument()
  })

  it('?prepara=1 apre il foglio con la frase, la cancella da sessionStorage e toglie il parametro', async () => {
    sessionStorage.setItem('pushfit_prepara_frase_a1', 'martedì Hyrox con SkiErg')
    function Dove() { const l = useLocation(); return <p>dove {l.pathname}{l.search}</p> }
    render(
      <MemoryRouter initialEntries={['/athletes/a1?prepara=1']}>
        <AuthContext.Provider value={COACH}>
          <Routes><Route path="/athletes/:id" element={<><AthleteDetail /><Dove /></>} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    const foglio = await screen.findByRole('dialog', { name: 'Prepara workout' })
    expect(within(foglio).getByLabelText('Cosa preparare')).toHaveValue('martedì Hyrox con SkiErg')
    await waitFor(() => expect(screen.getByText('dove /athletes/a1')).toBeInTheDocument())
    expect(sessionStorage.getItem('pushfit_prepara_frase_a1')).toBeNull()
  })

  it('interruttore spento: niente voce nel menu', async () => {
    // `prepara_workout` in funzioni_app (09/12/2026): riga assente = spenta.
    globalThis.funzioniSpente = ['prepara_workout']
    montaPagina(<AthleteDetail />, { role: 'admin', user: COACH.user, percorso: '/athletes/a1', rotta: '/athletes/:id' })
    const user = userEvent.setup()
    await user.click(await screen.findByLabelText('Altre azioni'))
    expect(await screen.findByRole('menuitem', { name: /Duplica settimana con IA/ })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /Prepara workout con IA/ })).toBeNull()
  })

  it('interruttore spento: ?prepara=1 porta alla scheda senza foglio', async () => {
    globalThis.funzioniSpente = ['prepara_workout']
    sessionStorage.setItem('pushfit_prepara_frase_a1', 'martedì Hyrox')
    render(
      <MemoryRouter initialEntries={['/athletes/a1?prepara=1']}>
        <AuthContext.Provider value={COACH}>
          <Routes><Route path="/athletes/:id" element={<AthleteDetail />} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    await screen.findByRole('region', { name: 'Calendario completo' })
    await new Promise(r => setTimeout(r, 50))
    expect(screen.queryByRole('dialog', { name: 'Prepara workout' })).toBeNull()
  })

  it('sul proprio profilo lo staff non ha la voce', async () => {
    montaPagina(<AthleteDetail />, { role: 'admin', user: { id: 'a1', email: 'c@f.it' }, percorso: '/athletes/a1', rotta: '/athletes/:id' })
    await screen.findAllByText(/Sara/)
    await new Promise(r => setTimeout(r, 50))
    const menu = screen.queryByLabelText('Altre azioni')
    if (menu) await userEvent.click(menu)
    expect(screen.queryByRole('menuitem', { name: /Prepara workout con IA/ })).toBeNull()
  })

  it('tornando da «Ritocca» si riapre UNA volta, se la bozza c\'è', async () => {
    salvaBozzaWorkout('a1', { frase: 'martedì Hyrox', creata: new Date().toISOString(), voci: [], avvisi: [], scartate: [] })
    function Vai() { const n = useNavigate(); return <button type="button" onClick={() => n('/altro')}>Vai altrove</button> }
    function Torna() { const n = useNavigate(); return <button type="button" onClick={() => n(-1)}>Torna</button> }
    render(
      <MemoryRouter initialEntries={['/', { pathname: '/athletes/a1', state: { preparaWorkout: 'a1' } }]} initialIndex={1}>
        <AuthContext.Provider value={COACH}>
          <Vai />
          <Routes>
            <Route path="/athletes/:id" element={<AthleteDetail />} />
            <Route path="/altro" element={<Torna />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    const user = userEvent.setup()
    const foglio = await screen.findByRole('dialog', { name: 'Prepara workout' })
    await user.click(within(foglio).getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Prepara workout' })).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Vai altrove' }))
    await user.click(await screen.findByRole('button', { name: 'Torna' }))
    await screen.findByRole('region', { name: 'Calendario completo' })
    await new Promise(r => setTimeout(r, 50))
    expect(screen.queryByRole('dialog', { name: 'Prepara workout' })).toBeNull()
  })

  it('senza bozza il segno non riapre niente', async () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/athletes/a1', state: { preparaWorkout: 'a1' } }]}>
        <AuthContext.Provider value={COACH}>
          <Routes><Route path="/athletes/:id" element={<AthleteDetail />} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    await screen.findByRole('region', { name: 'Calendario completo' })
    await new Promise(r => setTimeout(r, 50))
    expect(screen.queryByRole('dialog', { name: 'Prepara workout' })).toBeNull()
  })
})
