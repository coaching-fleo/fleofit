import { describe, it, expect } from 'vitest'
import {
  REGOLE_PREDEFINITE, LIMITI, SPEGNIBILI, normalizzaRegole, rigaDaRegole, attiva, uguali,
} from '../regoleReport'

describe('regoleReport', () => {
  it('senza riga valgono i valori iniziali di oggi', () => {
    expect(normalizzaRegole(null)).toEqual(REGOLE_PREDEFINITE)
    expect(REGOLE_PREDEFINITE).toEqual({
      acwrAlto: 1.5, acwrBasso: 0.8, aumentoMassimo: 15, aderenzaAlta: 80, aderenzaBassa: 50,
      scartoRpe: 1.5, giorniTrascurato: 21, spente: [],
    })
  })

  it('legge la riga del database e tiene solo le indicazioni spegnibili', () => {
    const r = normalizzaRegole({ acwr_alto: 2, spente: ['meno', 'fermo'] })
    expect(r.acwrAlto).toBe(2)
    expect(r.spente).toEqual(['meno'])
    expect(r.acwrBasso).toBe(0.8)
  })

  it('un numeric arriva come stringa da PostgREST', () => {
    expect(normalizzaRegole({ acwr_alto: '1.8' }).acwrAlto).toBe(1.8)
  })

  it('un valore fuori limite torna all iniziale, gli altri restano', () => {
    const r = normalizzaRegole({ acwr_alto: 0.2, scarto_rpe: 2 })
    expect(r.acwrAlto).toBe(1.5)
    expect(r.scartoRpe).toBe(2)
  })

  it('una coppia incrociata torna tutta e due all iniziale', () => {
    const r = normalizzaRegole({ aderenza_bassa: 85, aderenza_alta: 80 })
    expect(r.aderenzaBassa).toBe(50)
    expect(r.aderenzaAlta).toBe(80)
    const a = normalizzaRegole({ acwr_basso: 0.9, acwr_alto: 1.1 })
    expect(a.acwrBasso).toBe(0.9)
    expect(a.acwrAlto).toBe(1.1)
  })

  it('accetta anche le chiavi JS', () => {
    expect(normalizzaRegole({ giorniTrascurato: 14 }).giorniTrascurato).toBe(14)
  })

  it('rigaDaRegole scrive le colonne del database', () => {
    expect(rigaDaRegole(normalizzaRegole({ acwr_alto: 2 }))).toEqual({
      acwr_alto: 2, acwr_basso: 0.8, aumento_massimo: 15, aderenza_alta: 80, aderenza_bassa: 50,
      scarto_rpe: 1.5, giorni_trascurato: 21, spente: [],
    })
  })

  it('attiva e uguali', () => {
    expect(attiva(REGOLE_PREDEFINITE, 'meno')).toBe(true)
    expect(attiva({ ...REGOLE_PREDEFINITE, spente: ['meno'] }, 'meno')).toBe(false)
    expect(uguali(REGOLE_PREDEFINITE, normalizzaRegole({}))).toBe(true)
    expect(uguali(REGOLE_PREDEFINITE, { ...REGOLE_PREDEFINITE, spente: ['rpe'] })).toBe(false)
  })

  it('limiti e spegnibili dello spec', () => {
    expect(LIMITI.acwrAlto).toEqual({ min: 1.1, max: 2.5, passo: 0.1 })
    expect(LIMITI.giorniTrascurato).toEqual({ min: 7, max: 56, passo: 7 })
    expect(SPEGNIBILI).toEqual(['scarica', 'carica', 'piuLeggero', 'piuDuro', 'meno', 'trascurati', 'rpe'])
  })
})
