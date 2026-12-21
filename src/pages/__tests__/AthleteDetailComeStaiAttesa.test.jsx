import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, act, within } from '@testing-library/react'
import { montaPagina } from '../../test/montaPagina'

// Review UX del 20/12/2026: la tessera «Come sta oggi» del coach arrivava
// dopo il resto della scheda e spingeva giù tutto. Ora la scheda resta sul
// segnaposto finché la risposta non è letta (al massimo ATTESA_RECUPERO).

const ctrl = await vi.hoisted(async () => ({ risolvi: null }))
vi.mock('../../lib/comeStai', async (orig) => ({
  ...(await orig()),
  leggiComeStai: () => new Promise(r => { ctrl.risolvi = r }),
}))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return fintoSupabase(() => ({
    athletes: [{ id: 'a5', name: 'Andrea', surname: 'Vitali', photo_url: null, weight: 74, height: 181, birth_date: '1992-04-03', instagram_url: null, strava_url: null, notes: null }],
    athlete_workouts: [], personal_records: [], garmin_giornate: [], come_stai: [],
  }))
})
vi.mock('../../supabaseClient', () => ({ supabase: finto.supabase }))

const AthleteDetail = (await import('../AthleteDetail')).default
const monta = () => montaPagina(<AthleteDetail />,
  { role: 'coach', user: { id: 'coach', email: 'c@f.it' }, percorso: '/athletes/a5', rotta: '/athletes/:id' })
const attendi = (ms) => act(() => new Promise(r => setTimeout(r, ms)))

beforeEach(() => { ctrl.risolvi = null; vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => { vi.useRealTimers() })

describe('«Come sta oggi» non arriva dopo la scheda', () => {
  it('finché la risposta non è letta resta il segnaposto; poi la tessera c\'è subito', async () => {
    monta()
    await attendi(200)
    expect(document.querySelector('[data-scheletro-scheda]')).not.toBeNull()
    expect(screen.queryByRole('region', { name: 'Dati' })).toBeNull()
    await act(async () => { ctrl.risolvi({ sonno: 4, energia: 4, dolori: 5, stress: 4 }) })
    const dati = await screen.findByRole('region', { name: 'Dati' })
    expect(within(dati).getByText('Come sta oggi')).toBeInTheDocument()
  })
  it('se la risposta non arriva, la scheda si mostra lo stesso dopo il tetto', async () => {
    monta()
    expect(await screen.findByRole('region', { name: 'Dati' }, { timeout: 3000 })).toBeInTheDocument()
    expect(document.querySelector('[data-scheletro-scheda]')).toBeNull()
  })
})
