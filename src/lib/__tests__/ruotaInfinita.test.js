import { describe, it, expect } from 'vitest'
import { GIRI, indiceDi, rigaIniziale, rigaRicentrata, aspettoRiga } from '../ruotaInfinita'

describe('ruotaInfinita', () => {
  it('dopo il 59 viene lo 0, prima dello 0 il 59', () => {
    const inizio = rigaIniziale(59, 60)
    expect(indiceDi(inizio, 60)).toBe(59)
    expect(indiceDi(inizio + 1, 60)).toBe(0)
    expect(indiceDi(rigaIniziale(0, 60) - 1, 60)).toBe(59)
  })

  it('parte dal giro di mezzo', () => {
    expect(Math.floor(rigaIniziale(10, 60) / 60)).toBe(Math.floor(GIRI / 2))
  })

  it('a ruota ferma la riporta al centro solo se si è allontanata, con lo stesso valore', () => {
    expect(rigaRicentrata(rigaIniziale(7, 60) + 60, 60)).toBe(null)
    const lontana = 2 * 60 + 7
    const nuova = rigaRicentrata(lontana, 60)
    expect(indiceDi(nuova, 60)).toBe(7)
    expect(Math.floor(nuova / 60)).toBe(Math.floor(GIRI / 2))
  })

  it('le righe dietro il cilindro non si disegnano, quella al centro è piena', () => {
    expect(aspettoRiga(0)).toEqual({ angolo: 0, opacita: 1 })
    expect(aspettoRiga(5)).toBe(null)
    expect(aspettoRiga(2).opacita).toBeLessThan(aspettoRiga(1).opacita)
  })
})
