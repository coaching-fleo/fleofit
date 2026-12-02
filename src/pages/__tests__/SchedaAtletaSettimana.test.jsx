import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { montaPagina } from '../../test/montaPagina'

// La settimana in cima alla scheda del coach (02/12/2026, spec
// 2026-12-02-scheda-atleta-e-profilo): ogni workout dice se è fatto, saltato o
// da fare, e porta le azioni che prima stavano nella sezione «Oggi».
// Il giorno è fissato a mercoledì 2 dicembre 2026: «ieri» sta nella stessa settimana.

const dati = await vi.hoisted(async () => ({ atleta: null, assegnazioni: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [dati.atleta],
    athlete_workouts: dati.assegnazioni,
    personal_records: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const AthleteDetail = (await import('../AthleteDetail')).default

const amrap = { category: 'Hyrox', blocks: [{ type: 'AMRAP', params: { duration: '20 min' } }] }
const riga = (id, data, status, titolo, sections = amrap) => ({
  id, completed_date: data, status, notes: null, voice_note_url: null,
  workouts: { id: `w-${id}`, title: titolo, sections },
})

const comeCoach = () => montaPagina(<AthleteDetail />, {
  role: 'admin', user: { id: 'coach', email: 'c@f.it' },
  percorso: '/athletes/a1', rotta: '/athletes/:id',
})
const settimana = () => screen.findByRole('region', { name: 'Questa settimana' })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-02T10:00:00'))
  dati.atleta = { id: 'a1', name: 'Marco', surname: 'Ferrero', photo_url: null, notes: null }
  dati.assegnazioni = [
    riga('aw1', '2026-12-02', 'pending', 'Hyrox Strength'),
    riga('aw2', '2026-12-01', 'pending', 'Lungo'),
    riga('aw3', '2026-12-02', 'pending', 'Corsa libera', { category: 'Custom', isAutonomous: true }),
  ]
  finto.chiamate.length = 0
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => vi.useRealTimers())

describe('La settimana del coach', () => {
  it('ieri non fatto è «Saltato»', async () => {
    comeCoach()
    const s = await settimana()
    await userEvent.click(within(s).getAllByRole('tab')[1])
    const lungo = within(s).getByText('Lungo').closest('li')
    expect(within(lungo).getByText('Saltato')).toBeInTheDocument()
  })

  it('oggi è «Da fare», e «Segna fatto» lo segna', async () => {
    comeCoach()
    const s = await settimana()
    const forza = within(s).getByText('Hyrox Strength').closest('li')
    expect(within(forza).getByText('Da fare')).toBeInTheDocument()
    await userEvent.click(within(forza).getByRole('button', { name: 'Segna fatto' }))
    // Come prima dalla sezione «Oggi»: passa dalla finestra dell'RPE.
    await userEvent.click(await screen.findByRole('button', { name: /Fatto!/ }))
    await waitFor(() => expect(finto.chiamateA('athlete_workouts', 'update')
      .some(c => c.args[0]?.status === 'completed')).toBe(true))
  })

  it('l\'allenamento libero non si sposta, ma si elimina', async () => {
    comeCoach()
    const s = await settimana()
    const libero = within(s).getByText('Corsa libera').closest('li')
    expect(within(libero).queryByRole('button', { name: "Sposta l'allenamento" })).toBeNull()
    expect(within(libero).getByRole('button', { name: "Elimina l'allenamento" })).toBeInTheDocument()
    const forza = within(s).getByText('Hyrox Strength').closest('li')
    expect(within(forza).getByRole('button', { name: "Sposta l'allenamento" })).toBeInTheDocument()
  })

  it('una gara passata non è «Saltato», e non si segna fatta', async () => {
    dati.assegnazioni.push(riga('ev1', '2026-12-01', 'pending', 'Gara 10 km', { category: 'Event', isEvent: true, isAutonomous: true }))
    comeCoach()
    const s = await settimana()
    await userEvent.click(within(s).getAllByRole('tab')[1])
    const gara = within(s).getByText('Gara 10 km').closest('li')
    expect(within(gara).queryByText('Saltato')).toBeNull()
    expect(within(gara).queryByRole('button', { name: 'Segna fatto' })).toBeNull()
  })

  it('«Segna fatto» tiene il suo nome e dice lo stato con aria-pressed', async () => {
    dati.assegnazioni[0] = { ...dati.assegnazioni[0], status: 'completed' }
    comeCoach()
    const s = await settimana()
    const forza = within(s).getByText('Hyrox Strength').closest('li')
    expect(within(forza).getByRole('button', { name: 'Segna fatto' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('«Prossimi allenamenti» non ripete quelli della settimana in cima', async () => {
    // Richiesta del committente (02/12/2026): togliere il doppione.
    dati.assegnazioni.push(riga('aw4', '2026-12-04', 'pending', 'Venerdì in settimana'))
    dati.assegnazioni.push(riga('aw5', '2026-12-10', 'pending', 'Giovedì prossimo'))
    comeCoach()
    await settimana()
    const prossimi = screen.getByRole('list', { name: 'Prossimi allenamenti in programma' })
    expect(within(prossimi).getByText('Giovedì prossimo')).toBeInTheDocument()
    expect(within(prossimi).queryByText('Venerdì in settimana')).toBeNull()
  })

  it('«Nota» apre la nota sotto la riga', async () => {
    comeCoach()
    const s = await settimana()
    const forza = within(s).getByText('Hyrox Strength').closest('li')
    const nota = within(forza).getByRole('button', { name: 'Nota' })
    await userEvent.click(nota)
    expect(nota).toHaveAttribute('aria-expanded', 'true')
  })
})
