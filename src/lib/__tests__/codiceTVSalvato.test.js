import { describe, it, expect } from 'vitest'
import { codiceDaRiusare, DURATA_CODICE_TV_MS, leggiSegretoTV, ricordaCodiceTV } from '../codiceTVSalvato'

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

// Il segreto della sessione TV (src/lib/sessioneTV.js, 20/12/2026): si riusa
// solo insieme a un codice ancora valido.
describe('leggiSegretoTV', () => {
  const ora = 1_000_000_000_000
  const memoria = () => {
    const m = new Map()
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }
  }
  const segreto = 'a'.repeat(32)

  it('torna il segreto salvato con un codice recente', () => {
    const s = memoria()
    ricordaCodiceTV('1234', ora, s, segreto)
    expect(leggiSegretoTV(ora + 1000, s)).toBe(segreto)
  })
  it('niente segreto se il codice è scaduto, o se non era stato salvato', () => {
    const s = memoria()
    ricordaCodiceTV('1234', ora, s, segreto)
    expect(leggiSegretoTV(ora + DURATA_CODICE_TV_MS + 1, s)).toBeNull()
    const t = memoria()
    ricordaCodiceTV('1234', ora, t)
    expect(leggiSegretoTV(ora, t)).toBeNull()
  })
  it('scarta un segreto rovinato', () => {
    const s = memoria()
    ricordaCodiceTV('1234', ora, s, 'corto')
    expect(leggiSegretoTV(ora, s)).toBeNull()
  })
})
