import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor, render, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'

// «Così lo vede il tuo atleta»: la Home di Marco, fatta con i pezzi veri della
// Home dell'atleta e i dati locali. Nessuna lettura né scrittura sul database.

const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({}))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const HomeEsempio = (await import('../tutorial/HomeEsempio')).default
const { assegnazioniEsempio } = await import('../../lib/atletaEsempio')
const { scegliAssegnazione } = await import('../../lib/assegnazioneScelta')
const { format } = await import('date-fns')

const COACH = { id: 'coach1', email: 'c@f.it', user_metadata: {} }

function Percorso() {
  const l = useLocation()
  return <p data-testid="percorso">{l.pathname}{l.search}</p>
}

function monta({ senzaStoria = false } = {}) {
  const voci = senzaStoria ? ['/athletes/esempio/come-atleta'] : ['/prima', '/athletes/esempio/come-atleta']
  return render(
    <MemoryRouter initialEntries={voci} initialIndex={voci.length - 1}>
      <AuthContext.Provider value={{ user: COACH, role: 'coach' }}>
        <Routes>
          <Route path="/athletes/esempio/come-atleta" element={<HomeEsempio />} />
          <Route path="*" element={<Percorso />} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  )
}

describe('HomeEsempio', () => {
  beforeEach(() => { localStorage.clear(); finto.chiamate.length = 0 })

  it('mostra saluto, eroe, anello della settimana e banner della gara', async () => {
    monta()
    expect(await screen.findByText('Così lo vede il tuo atleta')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Marco')
    expect(screen.getByText(/^Ciao|^Buon/)).toBeInTheDocument()
    const righe = assegnazioniEsempio(new Date(), COACH.id)
    const eroe = scegliAssegnazione(righe.filter(r => r.workouts.sections?.category !== 'Event'),
      { oggi: format(new Date(), 'yyyy-MM-dd') })
    expect(screen.getByRole('heading', { level: 2, name: eroe.workouts.title })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /allenamenti completati su \d+ questa settimana/ })).toBeInTheDocument()
    expect(screen.getByText('Prossimo obiettivo')).toBeInTheDocument()
  })

  it('il tocco su un workout apre la scheda di Marco in sola lettura', async () => {
    monta()
    const eroe = (await screen.findAllByRole('button', { name: /^Apri / }))[0]
    await userEvent.click(eroe)
    await waitFor(() => expect(screen.getByTestId('percorso').textContent)
      .toMatch(/^\/workout\/esempio-w-.*athlete_id=esempio/))
  })

  it('il tocco su un giorno dell\'anello apre quella seduta di Marco', async () => {
    monta()
    const anello = (await screen.findByRole('img', { name: /allenamenti completati su/ })).closest('.flex.flex-col')
    const punto = within(anello).getAllByRole('button', { name: /^Apri / })[0]
    await userEvent.click(punto)
    await waitFor(() => expect(screen.getByTestId('percorso').textContent)
      .toMatch(/^\/workout\/esempio-w-[^?]+\?athlete_id=esempio&aw=esempio-a-/))
  })

  it('il segno di spunta avvisa che è un esempio e non scrive', async () => {
    monta()
    const spunta = await screen.findByRole('button', { name: /Completa|Fatto/ })
    await userEvent.click(spunta)
    expect(await screen.findByText(/È un esempio: qui il tuo atleta segna l.allenamento come fatto\./)).toBeInTheDocument()
    expect(finto.chiamate).toHaveLength(0)
  })

  it('Chiudi torna indietro', async () => {
    monta()
    await userEvent.click(await screen.findByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.getByTestId('percorso')).toHaveTextContent('/prima'))
  })

  it('Chiudi senza una pagina dell\'app dietro (ricarica, link) porta alla scheda di Marco', async () => {
    monta({ senzaStoria: true })
    await userEvent.click(await screen.findByRole('button', { name: 'Chiudi' }))
    await waitFor(() => expect(screen.getByTestId('percorso')).toHaveTextContent(/^\/athletes\/esempio$/))
  })
})
