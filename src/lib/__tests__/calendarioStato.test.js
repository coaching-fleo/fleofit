import { describe, it, expect, beforeEach } from 'vitest'
import { leggiStato, scriviStato, chiaveCalendario } from '../calendarioStato'

beforeEach(() => localStorage.clear())

describe('calendarioStato', () => {
  it('senza niente salvato è spento', () => {
    expect(leggiStato('u1')).toEqual({ acceso: false, calendarioId: null, eventi: {} })
  })
  it('ogni utente ha il suo stato', () => {
    scriviStato('u1', { acceso: true, calendarioId: 'c1', eventi: { 1: { eventoId: 'e', firma: 'f' } } })
    expect(leggiStato('u1').calendarioId).toBe('c1')
    expect(leggiStato('u2')).toEqual({ acceso: false, calendarioId: null, eventi: {} })
    expect(chiaveCalendario('u1')).toBe('pushfit_calendario_u1')
  })
  it('un valore rovinato vale spento', () => {
    localStorage.setItem('pushfit_calendario_u1', '"boh"')
    expect(leggiStato('u1').acceso).toBe(false)
  })
})
