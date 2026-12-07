import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom'
import { montaPagina } from '../../test/montaPagina'
import { AuthContext } from '../../App'
import { salvaBozza, cancellaBozza } from '../../lib/bozzaSettimana'

// «Duplica settimana con IA» dalla scheda atleta (06/12/2026): il bottone del
// calendario apre il foglio sulla settimana del giorno scelto. Il foglio è
// pigro: se l'aggancio si rompe, il bottone c'è e non succede niente.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [{ id: 'a1', name: 'Sara', surname: 'Rossi', photo_url: null, notes: null }],
    athlete_workouts: [{
      id: 'aw1', completed_date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), status: 'pending', notes: null, voice_note_url: null, athlete_id: 'a1',
      workouts: { id: 'w1', title: 'Lungo', sections: { category: 'Running', steps: [] }, coach_notes: '' },
    }],
    personal_records: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const AthleteDetail = (await import('../AthleteDetail')).default

describe('Duplica settimana dalla scheda atleta', () => {
  it('il coach apre il foglio dal menu della scheda', async () => {
    montaPagina(<AthleteDetail />, {
      role: 'admin', user: { id: 'coach', email: 'c@f.it' }, percorso: '/athletes/a1', rotta: '/athletes/:id',
    })
    const user = userEvent.setup()
    // Dal 07/12/2026 sta nel menu ⋯ (il vecchio calendario apribile non c'è più).
    await user.click(await screen.findByLabelText('Altre azioni'))
    await user.click(await screen.findByRole('menuitem', { name: /Duplica settimana con IA/ }))
    const foglio = await screen.findByRole('dialog', { name: 'Duplica settimana' })
    expect(within(foglio).getByText('Lungo')).toBeInTheDocument()
  })

  it('l\'IA lo apre con ?duplica=: il foglio parte dal lunedì chiesto, e il parametro sparisce', async () => {
    // 07/12/2026: lo strumento `apri` dell'IA porta qui con `?duplica=<lunedì>`.
    function Dove() { const l = useLocation(); return <p>dove {l.pathname}{l.search}</p> }
    render(
      <MemoryRouter initialEntries={['/athletes/a1?duplica=2026-11-23']}>
        <AuthContext.Provider value={{ user: { id: 'coach', email: 'c@f.it' }, role: 'admin' }}>
          <Routes><Route path="/athletes/:id" element={<><AthleteDetail /><Dove /></>} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    const foglio = await screen.findByRole('dialog', { name: 'Duplica settimana' })
    expect(within(foglio).getByText(/23 nov/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('dove /athletes/a1')).toBeInTheDocument())
  })

  it('il tasto viola accanto ad Assegna apre l\'IA su questo atleta', async () => {
    montaPagina(<AthleteDetail />, {
      role: 'admin', user: { id: 'coach', email: 'c@f.it' }, percorso: '/athletes/a1', rotta: '/athletes/:id',
    })
    await userEvent.click(await screen.findByRole('button', { name: "Chiedi all'IA" }))
    const foglio = await screen.findByRole('dialog', { name: "Chiedi all'IA" })
    expect(within(foglio).getByText(/^Su Sara/)).toBeInTheDocument()
    expect(await within(foglio).findByRole('button', { name: 'Duplica questa settimana sulla prossima' }, { timeout: 3000 })).toBeInTheDocument()
  })

  it('sul proprio profilo lo staff non ha «Duplica settimana con IA» (il foglio lì non si apre)', async () => {
    montaPagina(<AthleteDetail />, {
      role: 'admin', user: { id: 'a1', email: 'c@f.it' }, percorso: '/athletes/a1', rotta: '/athletes/:id',
    })
    await screen.findAllByText(/Sara/)
    await new Promise(r => setTimeout(r, 50))
    const menu = screen.queryByLabelText('Altre azioni')
    if (menu) await userEvent.click(menu)
    expect(screen.queryByRole('menuitem', { name: /Duplica settimana con IA/ })).toBeNull()
  })

  it('tornando da «Ritocca» si riapre UNA volta: il segno nella cronologia si consuma', async () => {
    salvaBozza('a1', { daLunedi: '2026-11-23', voci: [], fatte: [], scartate: [], troncate: 0, avvisi: [] })
    function Vai() { const n = useNavigate(); return <button type="button" onClick={() => n('/altro')}>Vai altrove</button> }
    function Torna() { const n = useNavigate(); return <button type="button" onClick={() => n(-1)}>Torna</button> }
    render(
      <MemoryRouter initialEntries={['/', { pathname: '/athletes/a1', state: { duplicaSettimana: 'a1' } }]} initialIndex={1}>
        <AuthContext.Provider value={{ user: { id: 'coach', email: 'c@f.it' }, role: 'admin' }}>
          <Vai />
          <Routes>
            <Route path="/athletes/:id" element={<AthleteDetail />} />
            <Route path="/altro" element={<Torna />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )
    const user = userEvent.setup()
    const foglio = await screen.findByRole('dialog', { name: 'Duplica settimana' })
    await user.click(within(foglio).getByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Duplica settimana' })).toBeNull())
    await user.click(screen.getByRole('button', { name: 'Vai altrove' }))
    await user.click(await screen.findByRole('button', { name: 'Torna' }))
    await screen.findByRole('region', { name: 'Calendario completo' })
    await new Promise(r => setTimeout(r, 50))
    expect(screen.queryByRole('dialog', { name: 'Duplica settimana' })).toBeNull()
    cancellaBozza('a1')
  })
})
