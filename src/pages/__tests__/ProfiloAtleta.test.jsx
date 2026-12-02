import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthContext } from '../../App'

// Il profilo dell'atleta «basic» (02/12/2026, spec 2026-12-02-scheda-atleta-e-profilo):
// titolo, avatar, nome, il coach, la nota del coach e due gruppi di righe.
// I dati stanno dietro le righe, in pagine loro: niente fogli dal basso.

const dati = await vi.hoisted(async () => ({ atleta: null, coach: null }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athletes: [dati.atleta], athlete_workouts: [], personal_records: [] }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const AthleteDetail = (await import('../AthleteDetail')).default

function Indirizzo() {
  const { pathname } = useLocation()
  return <output aria-label="indirizzo">{pathname}</output>
}

function Dove() {
  const { pathname } = useLocation()
  return <p>Sei su {pathname}</p>
}

const monta = (percorso = '/profile', { role = 'athlete', user = { id: 'a1', email: 'a@f.it' } } = {}) => render(
  <MemoryRouter initialEntries={[percorso]}>
    <AuthContext.Provider value={{ user, role }}>
      <Indirizzo />
      <Routes>
        <Route path="/profile" element={<AthleteDetail />} />
        <Route path="/profile/:sezione" element={<AthleteDetail />} />
        <Route path="*" element={<Dove />} />
      </Routes>
    </AuthContext.Provider>
  </MemoryRouter>,
)
const attendi = () => screen.findByRole('heading', { level: 1, name: 'Marco Ferrero' })

beforeEach(() => {
  localStorage.clear()
  dati.atleta = { id: 'a1', name: 'Marco', surname: 'Ferrero', photo_url: null, notes: null }
  finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: null, error: { message: 'no' } }))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('Il profilo basic', () => {
  it('ha le righe, e i dati non sono in pagina', async () => {
    monta()
    await attendi()
    for (const r of ['Come sto andando', 'Prossimi allenamenti', 'Storico', 'Personal record', 'Modifica profilo', 'Impostazioni']) {
      expect(screen.getByRole('button', { name: r })).toBeInTheDocument()
    }
    expect(screen.queryByRole('heading', { name: 'Come stai andando' })).toBeNull()
    expect(screen.queryByLabelText('Altre azioni')).toBeNull()
    // Un titolo solo, il nome: «Profilo» non è un heading prima dell'h1.
    expect(screen.queryByRole('heading', { name: 'Profilo' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Modifica foto e dati' })).toBeInTheDocument()
  })

  it('la nota del coach sta sotto il nome, senza il marcatore della pausa', async () => {
    dati.atleta.notes = '[PAUSA: 2026-11-01]\nRiposo questa settimana'
    monta()
    await attendi()
    expect(screen.getByText('Dal tuo coach')).toBeInTheDocument()
    expect(screen.getByText('Riposo questa settimana')).toBeInTheDocument()
    expect(screen.queryByText(/\[PAUSA/)).toBeNull()
  })

  it('senza nota non c\'è «Dal tuo coach»', async () => {
    monta()
    await attendi()
    expect(screen.queryByText('Dal tuo coach')).toBeNull()
  })

  it('dice chi è il coach', async () => {
    finto.supabase.functions.invoke.mockImplementation(() => Promise.resolve({ data: { nome: 'Federico' }, error: null }))
    monta()
    await attendi()
    expect(await screen.findByText('Coach Federico')).toBeInTheDocument()
  })

  it('senza coach non scrive niente, e mai «null»', async () => {
    monta()
    await attendi()
    await waitFor(() => expect(finto.supabase.functions.invoke).toHaveBeenCalled())
    expect(screen.queryByText(/^Coach/)).toBeNull()
    expect(screen.queryByText(/null/)).toBeNull()
  })

  it('«Storico» porta alla pagina Storico', async () => {
    monta()
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: 'Storico' }))
    expect(screen.getByText('Sei su /storico')).toBeInTheDocument()
  })

  it('«Impostazioni» porta alle impostazioni', async () => {
    monta()
    await attendi()
    await userEvent.click(screen.getByRole('button', { name: 'Impostazioni' }))
    expect(screen.getByText('Sei su /settings')).toBeInTheDocument()
  })
})

describe('Le sotto-pagine del profilo', () => {
  it('/profile/andamento mostra i numeri, con un titolo solo', async () => {
    monta('/profile/andamento')
    expect(await screen.findByRole('heading', { level: 1, name: 'Come sto andando' })).toBeInTheDocument()
    expect(screen.getByText('30 giorni')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Andamento' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Come stai andando' })).toBeNull()
  })

  it('/profile/record mostra i record e il bottone per aggiungerne', async () => {
    monta('/profile/record')
    expect(await screen.findByRole('button', { name: /Aggiungi personal record/ })).toBeInTheDocument()
  })

  it('/profile/prossimi mostra il programma, senza il calendario del coach', async () => {
    finto.supabase.functions.invoke.mockClear()
    monta('/profile/prossimi')
    expect(await screen.findByRole('heading', { level: 1, name: 'Prossimi allenamenti' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /^Calendario/ })).toBeNull()
  })

  it('/profile/prossimi senza niente in programma lo dice', async () => {
    monta('/profile/prossimi')
    await screen.findByRole('heading', { level: 1, name: 'Prossimi allenamenti' })
    expect(await screen.findByText('Niente in programma per ora.')).toBeInTheDocument()
  })

  it('una sezione che non esiste torna al profilo', async () => {
    monta('/profile/boh')
    await attendi()
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile$/)
    expect(screen.getByRole('button', { name: 'Come sto andando' })).toBeInTheDocument()
  })

  it('uno staff su una sotto-pagina torna al suo /profile', async () => {
    dati.atleta = { ...dati.atleta, id: 'c1' }
    monta('/profile/andamento', { role: 'admin', user: { id: 'c1', email: 'c@f.it' } })
    await attendi()
    expect(screen.getByLabelText('indirizzo')).toHaveTextContent(/^\/profile$/)
    expect(screen.queryByRole('heading', { level: 1, name: 'Come sto andando' })).toBeNull()
  })

  it('«Torna indietro» riporta al profilo', async () => {
    monta('/profile/record')
    await userEvent.click(await screen.findByRole('button', { name: 'Torna indietro' }))
    expect(await screen.findByRole('button', { name: 'Come sto andando' })).toBeInTheDocument()
  })
})
