import { describe, it, expect } from 'vitest'
import { rilevaTocchiRipetuti, creaRilevatoreTocchi, chiusoSubito, indietroSubito, eUnTocco } from '../attrito'

// Statistiche d'uso, segnali di attrito (spec §5.3). Le soglie sono esatte:
// 3+ tocchi entro 1 s nello stesso punto (30 px), foglio chiuso entro 2 s,
// schermata lasciata entro 3 s.

const t = (x, y, ms) => ({ x, y, t: ms })

describe('rilevaTocchiRipetuti', () => {
  it('2 tocchi non bastano', () => {
    expect(rilevaTocchiRipetuti([t(10, 10, 0), t(10, 10, 100)])).toBe(false)
  })

  it('3 tocchi in 999 ms nello stesso punto: sì', () => {
    expect(rilevaTocchiRipetuti([t(10, 10, 0), t(12, 11, 500), t(11, 9, 999)])).toBe(true)
  })

  it('3 tocchi in 1000 ms esatti: sì («entro 1 s»)', () => {
    expect(rilevaTocchiRipetuti([t(10, 10, 0), t(10, 10, 500), t(10, 10, 1000)])).toBe(true)
  })

  it('3 tocchi in 1001 ms: no', () => {
    expect(rilevaTocchiRipetuti([t(10, 10, 0), t(10, 10, 500), t(10, 10, 1001)])).toBe(false)
  })

  it('3 tocchi a 40 px l\'uno dall\'altro: no', () => {
    expect(rilevaTocchiRipetuti([t(0, 0, 0), t(40, 0, 100), t(80, 0, 200)])).toBe(false)
    expect(rilevaTocchiRipetuti([t(0, 0, 0), t(0, 0, 100), t(0, 40, 200)])).toBe(false)
  })

  it('3 tocchi a 30 px esatti: sì', () => {
    expect(rilevaTocchiRipetuti([t(0, 0, 0), t(0, 0, 100), t(30, 0, 200)])).toBe(true)
  })

  it('guarda gli ultimi tre: un tocco vecchio prima non conta', () => {
    expect(rilevaTocchiRipetuti([t(500, 500, 0), t(10, 10, 2000), t(10, 10, 2100), t(10, 10, 2200)])).toBe(true)
  })

  it('niente o spazzatura: no, senza lanciare', () => {
    expect(rilevaTocchiRipetuti()).toBe(false)
    expect(rilevaTocchiRipetuti(null)).toBe(false)
  })
})

describe('creaRilevatoreTocchi: una volta sola per raffica', () => {
  it('sei tocchi nello stesso punto segnalano una volta', () => {
    const rileva = creaRilevatoreTocchi()
    const esiti = [0, 100, 200, 300, 400, 500].map(ms => rileva(t(10, 10, ms)))
    expect(esiti.filter(Boolean)).toHaveLength(1)
    expect(esiti[2]).toBe(true)
  })

  it('dopo una pausa di più di un secondo la raffica nuova si segnala di nuovo', () => {
    const rileva = creaRilevatoreTocchi()
    const prima = [0, 100, 200].map(ms => rileva(t(10, 10, ms)))
    const dopo = [1300, 1400, 1500].map(ms => rileva(t(10, 10, ms)))
    expect(prima.filter(Boolean)).toHaveLength(1)
    expect(dopo.filter(Boolean)).toHaveLength(1)
  })

  it('spostarsi altrove chiude la raffica', () => {
    const rileva = creaRilevatoreTocchi()
    const esiti = [rileva(t(10, 10, 0)), rileva(t(10, 10, 100)), rileva(t(200, 200, 200)),
      rileva(t(200, 200, 300)), rileva(t(200, 200, 400))]
    expect(esiti).toEqual([false, false, false, false, true])
  })
})

describe('chiusoSubito e indietroSubito', () => {
  it('foglio: sotto i 2000 ms sì, da 2000 in su no', () => {
    expect(chiusoSubito(1000, 2999)).toBe(true)
    expect(chiusoSubito(1000, 3000)).toBe(false)
  })

  it('schermata: sotto i 3000 ms sì, da 3000 in su no', () => {
    expect(indietroSubito(1000, 3999)).toBe(true)
    expect(indietroSubito(1000, 4000)).toBe(false)
  })

  it('tempi che mancano: no', () => {
    expect(chiusoSubito(null, 10)).toBe(false)
    expect(indietroSubito(undefined, 10)).toBe(false)
  })
})

describe('eUnTocco', () => {
  it('fino a 10 px fra giù e su è un tocco, oltre è un trascinamento', () => {
    expect(eUnTocco({ x: 0, y: 0 }, { x: 0, y: 10 })).toBe(true)
    expect(eUnTocco({ x: 0, y: 0 }, { x: 0, y: 20 })).toBe(false)
    expect(eUnTocco({ x: 0, y: 0 }, { x: 8, y: 8 })).toBe(false)
  })
})
