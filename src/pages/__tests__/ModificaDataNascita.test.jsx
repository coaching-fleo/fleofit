import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { AuthContext } from '../../App'

// La data di nascita in «Modifica profilo» (26/12/2026): le stesse tre caselle
// dell'iscrizione, con la tastiera dei numeri. Il danno da evitare è silenzioso:
// una data scritta a metà non deve cancellare quella salvata.

const dati = await vi.hoisted(async () => ({ atleta: null }))
vi.mock('../../useCentroAtleta', () => ({ useCentroAtleta: () => ({ tipo: 'personal', centri: [] }) }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({ athletes: [dati.atleta], athlete_workouts: [], personal_records: [] }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const AthleteDetail = (await import('../AthleteDetail')).default

const apri = async () => {
  const utente = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/profile']}>
      <AuthContext.Provider value={{ user: { id: 'a1', email: 'a@f.it' }, role: 'athlete' }}>
        <Routes><Route path="/profile" element={<AthleteDetail />} /></Routes>
      </AuthContext.Provider>
    </MemoryRouter>,
  )
  await utente.click(await screen.findByRole('button', { name: 'Modifica profilo' }))
  return utente
}
const casella = (nome) => screen.getByLabelText(`${nome} di nascita`)
const salva = (utente) => utente.click(screen.getByRole('button', { name: 'Salva Modifiche' }))
const salvati = () => finto.chiamateA('athletes', 'update').map((c) => c.args[0])

beforeEach(() => {
  localStorage.clear()
  finto.chiamate.length = 0
  dati.atleta = { id: 'a1', name: 'Marco', surname: 'Ferrero', birth_date: '1990-04-12', photo_url: null, notes: null }
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('«Modifica profilo»: la data di nascita', () => {
  it('parte dalla data salvata, in tre caselle con la tastiera dei numeri', async () => {
    await apri()
    expect(casella('Giorno')).toHaveValue('12')
    expect(casella('Mese')).toHaveValue('04')
    expect(casella('Anno')).toHaveValue('1990')
    for (const n of ['Giorno', 'Mese', 'Anno']) expect(casella(n)).toHaveAttribute('inputmode', 'numeric')
    // Aprire la modale non deve far salire la tastiera.
    expect(casella('Giorno')).not.toHaveFocus()
  })

  it('si riscrive e si salva', async () => {
    const utente = await apri()
    for (const n of ['Giorno', 'Mese', 'Anno']) await utente.clear(casella(n))
    await utente.type(casella('Giorno'), '03111988')
    await salva(utente)
    await waitFor(() => expect(salvati()).toHaveLength(1))
    expect(salvati()[0].birth_date).toBe('1988-11-03')
  })

  it('🔴 toccando una casella piena si riscrive da capo, senza traboccare in quella dopo', async () => {
    const utente = await apri()
    await utente.click(casella('Giorno'))
    await waitFor(() => expect([casella('Giorno').selectionStart, casella('Giorno').selectionEnd]).toEqual([0, 2]))
    await utente.keyboard('03')
    expect(casella('Giorno')).toHaveValue('03')
    expect(casella('Mese')).toHaveValue('04')
    // Il cursore è saltato sul mese, già selezionato: si continua di fila.
    expect(casella('Mese')).toHaveFocus()
    await utente.keyboard('111988')
    expect([casella('Giorno').value, casella('Mese').value, casella('Anno').value]).toEqual(['03', '11', '1988'])
  })

  it('🔴 scritta a metà, impossibile o nel futuro: non salva e lo dice', async () => {
    const utente = await apri()
    await utente.clear(casella('Anno'))
    for (const anno of ['19', '2999']) {
      await utente.clear(casella('Anno'))
      await utente.type(casella('Anno'), anno)
      await salva(utente)
      expect(await screen.findByText('Controlla la data di nascita.')).toBeInTheDocument()
      await utente.click(screen.getAllByRole('button', { name: 'Chiudi' }).at(-1))
    }
    expect(salvati()).toHaveLength(0)
  })

  it('svuotata del tutto si toglie, come prima', async () => {
    const utente = await apri()
    for (const n of ['Giorno', 'Mese', 'Anno']) await utente.clear(casella(n))
    await salva(utente)
    await waitFor(() => expect(salvati()).toHaveLength(1))
    expect(salvati()[0].birth_date).toBeNull()
  })
})
