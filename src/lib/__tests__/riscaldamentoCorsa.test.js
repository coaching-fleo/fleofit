import { describe, it, expect } from 'vitest'
import {
  MODI_RISCALDAMENTO, modoRiscaldamento, NOMI_FASE, nomeFase, contaKm, conModo,
} from '../riscaldamentoCorsa'

describe('modoRiscaldamento', () => {
  it('senza modo è corsa: i workout di prima restano come sono', () => {
    expect(modoRiscaldamento({ type: 'warmup' })).toBe('corsa')
  })
  it('legge bike e prerun sul riscaldamento', () => {
    expect(modoRiscaldamento({ type: 'warmup', modo: 'bike' })).toBe('bike')
    expect(modoRiscaldamento({ type: 'warmup', modo: 'prerun' })).toBe('prerun')
  })
  it('ignora un modo su una fase che non è il riscaldamento', () => {
    expect(modoRiscaldamento({ type: 'run', modo: 'bike' })).toBe('corsa')
  })
  it('ignora un modo che non esiste', () => {
    expect(modoRiscaldamento({ type: 'warmup', modo: 'nuoto' })).toBe('corsa')
    expect(modoRiscaldamento(null)).toBe('corsa')
  })
  it('elenca i tre modi con il nome a schermo', () => {
    expect(MODI_RISCALDAMENTO.map(m => m.nome)).toEqual(['Corsa', 'Bike', 'Pre-run'])
  })
})

describe('nomeFase', () => {
  it('i nomi di sempre', () => {
    expect(NOMI_FASE.repeat).toBe('Ripetute')
    expect(nomeFase({ type: 'warmup' })).toBe('Riscaldamento')
    expect(nomeFase({ type: 'run' })).toBe('Corsa')
  })
  it('il modo dopo il punto mediano', () => {
    expect(nomeFase({ type: 'warmup', modo: 'bike' })).toBe('Riscaldamento · Bike')
    expect(nomeFase({ type: 'warmup', modo: 'prerun' })).toBe('Riscaldamento · Pre-run')
  })
  it('un modo fuori posto non cambia il nome', () => {
    expect(nomeFase({ type: 'cooldown', modo: 'bike' })).toBe('Defaticamento')
  })
  it('un tipo sconosciuto non ha nome', () => {
    expect(nomeFase({ type: 'boh' })).toBe('')
  })
})

describe('contaKm', () => {
  it('bike e pre-run non sono km di corsa', () => {
    expect(contaKm({ type: 'warmup', modo: 'bike' })).toBe(false)
    expect(contaKm({ type: 'warmup', modo: 'prerun' })).toBe(false)
  })
  it('il resto sì', () => {
    expect(contaKm({ type: 'warmup' })).toBe(true)
    expect(contaKm({ type: 'run', modo: 'bike' })).toBe(true)
  })
})

describe('conModo', () => {
  const corsa = { type: 'warmup', duration: '2 km', pace: '5:30 /km', paceMin: '5:30 /km', paceMax: '-' }

  it('bike: una distanza diventa tempo e un ritmo diventa zona', () => {
    expect(conModo(corsa, 'bike')).toMatchObject({
      modo: 'bike', duration: '10 min', pace: 'Libero', paceMin: 'Libero', paceMax: '-',
    })
  })
  it('bike: tempo e zona validi restano', () => {
    expect(conModo({ ...corsa, duration: '15 min', pace: 'Z2', paceMin: 'Z2' }, 'bike'))
      .toMatchObject({ duration: '15 min', pace: 'Z2', paceMin: 'Z2' })
  })
  it('bike: una durata «7:30» è un tempo e resta', () => {
    expect(conModo({ ...corsa, duration: '7:30' }, 'bike').duration).toBe('7:30')
  })
  it('pre-run: niente passo', () => {
    expect(conModo(corsa, 'prerun')).toMatchObject({
      modo: 'prerun', duration: '10 min', pace: '', paceMin: '', paceMax: '-',
    })
  })
  it('corsa: la chiave modo sparisce', () => {
    const r = conModo({ ...corsa, modo: 'bike' }, 'corsa')
    expect('modo' in r).toBe(false)
    expect(r.duration).toBe('2 km')
  })
  it('non tocca l\'oggetto di partenza', () => {
    const p = { ...corsa }
    conModo(p, 'bike')
    expect(p).toEqual(corsa)
  })
})
