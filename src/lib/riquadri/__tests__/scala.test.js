import { describe, expect, it } from 'vitest'
import { scalaDi } from '../scala'

const punti = (...valori) => valori.map(valore => ({ valore }))

describe('scalaDi', () => {
  it('le barre partono da zero e arrivano sopra il massimo', () => {
    expect(scalaDi({ grafico: 'barre', punti: punti(848, 2300, null) })).toEqual({ da: 0, a: 3000, tacche: [0, 1000, 2000, 3000] })
  })
  it('conta anche i saltati, che stanno sopra la barra', () => {
    expect(scalaDi({ grafico: 'barre', punti: [{ valore: 5, resto: 4 }] }).a).toBeGreaterThanOrEqual(9)
  })
  it('i conteggi non hanno tacche a metà', () => {
    expect(scalaDi({ grafico: 'barre', punti: punti(1, 0) }).tacche).toEqual([0, 1])
  })
  it('i minuti vanno a ore intere', () => {
    expect(scalaDi({ grafico: 'barre', minuti: true, punti: punti(420, 115) }).tacche).toEqual([0, 180, 360, 540])
  })
  it('una linea comprende la soglia e non parte da zero', () => {
    const s = scalaDi({ grafico: 'linea', punti: punti(7.4, 6.6), soglia: 6 })
    expect(s.da).toBe(6)
    expect(s.a).toBeGreaterThanOrEqual(7.4)
  })
  it('valori tutti uguali: resta un\'altezza da disegnare', () => {
    const s = scalaDi({ grafico: 'linea', punti: punti(9, 9) })
    expect(s.a).toBeGreaterThan(s.da)
  })
})
