import { describe, it, expect } from 'vitest'
import { codiceDaRiusare, DURATA_CODICE_TV_MS } from '../codiceTVSalvato'

describe('codiceDaRiusare', () => {
  const ora = 1_000_000_000_000
  it('riusa un codice recente', () => {
    expect(codiceDaRiusare({ codice: '1234', il: ora - 60_000 }, ora)).toBe('1234')
  })
  it('scarta un codice troppo vecchio', () => {
    expect(codiceDaRiusare({ codice: '1234', il: ora - DURATA_CODICE_TV_MS - 1 }, ora)).toBeNull()
  })
  it('scarta dati rovinati o assenti', () => {
    expect(codiceDaRiusare(null, ora)).toBeNull()
    expect(codiceDaRiusare({ codice: '12a4', il: ora }, ora)).toBeNull()
    expect(codiceDaRiusare({ codice: '1234' }, ora)).toBeNull()
    expect(codiceDaRiusare({ codice: '1234', il: ora + 5000 }, ora)).toBeNull()
  })
})
