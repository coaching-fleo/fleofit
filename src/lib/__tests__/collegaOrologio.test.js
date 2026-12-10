import { describe, it, expect } from 'vitest'
import { CHIAVE_COLLEGA_OROLOGIO, giaVista, segnaVista, decidi } from '../collegaOrologio'

const memoria = () => {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  }
}

const libero = { disponibile: true, stato: null }
const senzaApple = { visibile: false, acceso: false }

describe('collegaOrologio · la chiave', () => {
  it('ha il prefisso pushfit_', () => {
    expect(CHIAVE_COLLEGA_OROLOGIO).toBe('pushfit_collega_orologio_')
  })

  it('non vista finché non si segna, e per uid', () => {
    const s = memoria()
    expect(giaVista('u1', s)).toBe(false)
    segnaVista('u1', s)
    expect(giaVista('u1', s)).toBe(true)
    expect(giaVista('u2', s)).toBe(false)
  })

  it('senza uid conta come vista: non si mostra niente', () => {
    expect(giaVista(undefined, memoria())).toBe(true)
  })
})

describe('collegaOrologio · decidi', () => {
  it('nessuno collegato, Garmin leggibile → mostra', () => {
    expect(decidi({ garmin: libero, apple: senzaApple })).toBe('mostra')
  })
  it('Garmin attivo → collegato', () => {
    expect(decidi({ garmin: { disponibile: true, stato: 'attivo' }, apple: senzaApple })).toBe('collegato')
  })
  it('Apple Watch acceso → collegato', () => {
    expect(decidi({ garmin: libero, apple: { visibile: true, acceso: true } })).toBe('collegato')
  })
  it('Garmin non leggibile e niente Apple Watch → niente', () => {
    expect(decidi({ garmin: { disponibile: false, stato: null }, apple: senzaApple })).toBe('niente')
  })
  it('Garmin non leggibile ma Apple Watch c\'è → niente: Garmin potrebbe essere collegato, si riprova', () => {
    expect(decidi({ garmin: { disponibile: false, stato: null }, apple: { visibile: true, acceso: false } })).toBe('niente')
  })
  it('Garmin non leggibile ma Apple Watch acceso → collegato', () => {
    expect(decidi({ garmin: { disponibile: false, stato: null }, apple: { visibile: true, acceso: true } })).toBe('collegato')
  })
  it('Garmin da ricollegare → collegato: l\'ha già collegato, non lo si invita di nuovo', () => {
    expect(decidi({ garmin: { disponibile: true, stato: 'da_ricollegare' }, apple: senzaApple })).toBe('collegato')
  })
  it('Garmin non collegato e Apple Watch disponibile → mostra', () => {
    expect(decidi({ garmin: libero, apple: { visibile: true, acceso: false } })).toBe('mostra')
  })
})
