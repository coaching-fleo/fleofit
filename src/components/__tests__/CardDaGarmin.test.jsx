import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import CardDaGarmin from '../CardDaGarmin'

const attivita = {
  garmin_id: 'g1', tipo: 'RUNNING', giorno: '2026-11-30', distanza_m: 8400, durata_s: 2700,
  dati: { dispositivo: 'Forerunner 265', velocita_media_ms: 3.11 },
}

describe('CardDaGarmin', () => {
  it('la card senza onVediCorsa non ha il bottone', () => {
    render(<CardDaGarmin attivita={attivita} />)
    expect(screen.getByText('Garmin Forerunner 265')).toBeTruthy()
    expect(screen.queryByText('Vedi la corsa')).toBeNull()
  })

  it('con onVediCorsa il bottone apre la corsa', () => {
    const apri = vi.fn()
    render(<CardDaGarmin attivita={attivita} onVediCorsa={apri} />)
    fireEvent.click(screen.getByRole('button', { name: 'Vedi la corsa' }))
    expect(apri).toHaveBeenCalledTimes(1)
  })

  it('una riga Apple Watch si intitola «Da Apple Watch», senza Garmin', () => {
    render(<CardDaGarmin attivita={{ apple_id: 'a1', tipo: 'RUNNING', durata_s: 2520, distanza_m: 8000, dati: { fc_media: 150 } }} />)
    expect(screen.getByText('Da Apple Watch')).toBeTruthy()
    expect(screen.queryByText(/Garmin/)).toBeNull()
  })
})
