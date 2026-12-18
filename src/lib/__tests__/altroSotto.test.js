import { describe, it, expect } from 'vitest'
import { altroSotto } from '../altroSotto'

describe('altroSotto', () => {
  it('vede altro quando il contenuto continua sotto il bordo', () => {
    expect(altroSotto({ scrollHeight: 1200, scrollTop: 0, clientHeight: 500 })).toBe(true)
  })

  it('arrivati in fondo non c\'è più niente', () => {
    expect(altroSotto({ scrollHeight: 1200, scrollTop: 700, clientHeight: 500 })).toBe(false)
  })

  it('se tutto ci sta non c\'è niente sotto', () => {
    expect(altroSotto({ scrollHeight: 400, scrollTop: 0, clientHeight: 500 })).toBe(false)
  })

  it('pochi pixel dalla fine contano come fondo (scorrimento frazionario di iOS)', () => {
    expect(altroSotto({ scrollHeight: 1200, scrollTop: 690.5, clientHeight: 500 })).toBe(false)
    expect(altroSotto({ scrollHeight: 1200, scrollTop: 680, clientHeight: 500 })).toBe(true)
  })

  it('senza un elemento risponde falso', () => {
    expect(altroSotto(null)).toBe(false)
  })
})
