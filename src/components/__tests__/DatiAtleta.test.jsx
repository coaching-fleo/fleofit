import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

// I dati dell'atleta in Home (02/12/2026): con il Garmin la sezione «Recupero»,
// senza (o se la lettura fallisce) il riquadro della settimana che passa Home.
const leggiGiornate = vi.fn()
vi.mock('../../supabaseClient', () => ({ supabase: {} }))
vi.mock('../../lib/recuperoGarmin', async (orig) => ({ ...(await orig()), leggiGiornate: (...a) => leggiGiornate(...a) }))
vi.mock('../../lib/comeStai', async (orig) => ({ ...(await orig()), leggiComeStai: () => Promise.resolve(null) }))

import DatiAtleta from '../DatiAtleta'
import { oggiItalia, aggiungiGiorni } from '../../lib/recuperoGarmin'

const righe = () => Array.from({ length: 14 }, (_, i) => ({
  athlete_id: 'at-1', giorno: aggiungiGiorni(oggiItalia(), -i),
  hrv: { media_notte: 60 },
  giornata: { fc_riposo: 52, body_battery_carica: 62, stress_medio: 30 },
  sonno: { ore: 7.4, punteggio: 80 },
}))
const monta = () => render(<DatiAtleta athleteId="at-1" altrimenti={<p>Settimana</p>} />)

describe('DatiAtleta', () => {
  beforeEach(() => { leggiGiornate.mockReset() })

  it('con giornate Garmin mostra la sezione Recupero', async () => {
    leggiGiornate.mockResolvedValue(righe())
    monta()
    expect(await screen.findByRole('region', { name: 'Recupero' })).toBeInTheDocument()
    expect(screen.queryByText('Settimana')).toBeNull()
    expect(leggiGiornate.mock.calls[0][1]).toBe('at-1')
  })

  it('senza giornate mostra il riquadro della settimana', async () => {
    leggiGiornate.mockResolvedValue([])
    monta()
    expect(await screen.findByText('Settimana')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Recupero' })).toBeNull()
  })

  it('se la lettura fallisce mostra il riquadro della settimana', async () => {
    leggiGiornate.mockImplementation(async () => { throw new Error('rete giù') })
    monta()
    expect(await screen.findByText('Settimana')).toBeInTheDocument()
  })
})
