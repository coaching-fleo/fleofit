import { describe, it, expect } from 'vitest'
import { distacco, liscia, metriPerBattito, numeriCorsa, passoInPiano, passoPerBattito, zonePasso } from '../confrontoCorse'
import { alKm, curva, morbida } from '../curve'
import { limitiBattito } from '../../components/corsa/analisi/formato'
import { zonaDi } from '../analisiCorsa'

const km = (n, f) => Array.from({ length: n }, (_, i) => ({ km: i + 1, ...f(i) }))

describe('confrontoCorse', () => {
  it('il distacco somma i secondi km per km e si ferma dove una delle due finisce', () => {
    const a = km(4, () => ({ tempo_s: 300 })), b = km(3, (i) => ({ tempo_s: i ? 290 : 310 }))
    expect(distacco(a, b)).toEqual([{ km: 0, s: 0 }, { km: 1, s: 10 }, { km: 2, s: 0 }, { km: 3, s: -10 }])
    expect(distacco(a, [])).toBeNull()
  })

  it('in salita il passo in piano è più veloce di quello vero, in piano è lo stesso', () => {
    const k = Array.from({ length: 21 }, (_, i) => i / 20)
    const su = passoInPiano({ km: k, passo_s: k.map(() => 300), alt: k.map(x => x * 50) })
    expect(su[10]).toBeLessThan(300)
    expect(passoInPiano({ km: k, passo_s: k.map(() => 300), alt: k.map(() => 80) })[10]).toBeCloseTo(300)
    // Senza altitudine non si sa: niente numero.
    expect(passoInPiano({ km: k, passo_s: k.map(() => 300) }).every(v => v === null)).toBe(true)
  })

  it('metri a battito: 5:00 al km a 150 battiti sono 1,33 metri; senza battito niente', () => {
    expect(metriPerBattito(300, 150)).toBeCloseTo(1.333, 3)
    expect(metriPerBattito(300, null)).toBeNull()
  })

  it('il calo nel finale: stesso passo con più battito è positivo, sotto i 4 km non si dice', () => {
    const corsa = { distanza_m: 4000, durata_s: 1200, fc_media: 150, fc_max: 170 }
    const p = km(4, (i) => ({ tempo_s: 300, passo_s: 300, fc: i < 2 ? 140 : 154 }))
    expect(numeriCorsa(corsa, { parziali: p }).deriva).toBeCloseTo(1 - 140 / 154)
    expect(numeriCorsa(corsa, { parziali: p.slice(0, 3) }).deriva).toBeNull()
    expect(numeriCorsa(corsa, null)).toMatchObject({ deriva: null, meta: null, salita: null, cadenza: null })
  })

  it('le zone di passo senza la soglia non si sanno', () => {
    expect(zonePasso(km(2, () => ({ tempo_s: 300, passo_s: 300 })), null)).toBeNull()
    expect(zonePasso(km(1, () => ({ tempo_s: 240, passo_s: 240 })), 250)).toEqual([0, 0, 0, 0, 4])
  })

  it('il passo allo stesso battito lascia fuori il primo chilometro', () => {
    const k = Array.from({ length: 40 }, (_, i) => i / 10)
    expect(passoPerBattito({ km: k, passo_s: k.map(x => (x < 1 ? 500 : 300)), fc: k.map(() => 151) })).toEqual([{ fc: 150, passo: 300 }])
  })

  it('i buchi restano buchi', () => {
    expect(liscia([10, null, 20], 1)).toEqual([10, null, 20])
  })
})

describe('le curve', () => {
  it('passano per i punti e non inventano quelli che mancano', () => {
    expect(curva([[0, 1], [2, 3]])).toMatch(/^M0,1C.* 2,3$/)
    expect(morbida({ km: [0.1, 5], v: [300, null] }, 10)).toEqual([[0.1, 300]])
    expect(alKm({ km: [1, 2], v: [5, 6] }, 1.9)).toBe(6)
    // Oltre la fine di quella corsa non c'è un valore.
    expect(alKm({ km: [1, 2], v: [5, 6] }, 4)).toBeNull()
  })
})

describe('i battiti delle zone', () => {
  it.each([[{ fcSoglia: 170 }], [{ fcSoglia: null, fcMax: 190 }], [{ fcSoglia: 173, fcMax: 190 }]])('sono gli stessi di zonaDi, %o', (soglie) => {
    limitiBattito(soglie).forEach((testo, z) => {
      const n = testo.match(/\d+/g).map(Number)
      const dentro = z === 0 ? [n[0] - 1] : n
      dentro.forEach(fc => expect(zonaDi(fc, soglie)).toBe(z))
    })
  })
  it('senza soglie non ci sono', () => { expect(limitiBattito({ fcMax: null, fcSoglia: null })).toBeNull() })
})
