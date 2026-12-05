import { describe, it, expect } from 'vitest'
import { mappa, indiceDaClic, SOGLIA_RADICE } from '../barraMisura'
import { SCALE } from '../scaleMisura'

// La barra del desktop (05/12/2026). Due regole che non si vedono a occhio:
// le scale lunghe danno spazio ai valori piccoli, e un clic vicino a un
// valore tondo si posa sul valore tondo.

describe('mappa', () => {
  it('le scale corte sono lineari: 25 ripetizioni stanno a un quarto', () => {
    const { pos } = mappa(SCALE.ripetizioni.voci.length)
    expect(SCALE.ripetizioni.voci.length).toBeLessThanOrEqual(SOGLIA_RADICE)
    expect(pos(24)).toBeCloseTo(24 / 99)
  })

  it('il tempo dà spazio ai valori piccoli: 5:00 non sta nel primo 4%', () => {
    const voci = SCALE.tempo.voci
    const i = voci.findIndex(v => v.valore === '5:00')
    expect(i).toBeGreaterThan(0)
    expect(mappa(voci.length).pos(i)).toBeGreaterThan(0.15)
  })

  it('andata e ritorno tornano allo stesso indice', () => {
    for (const quante of [12, 100, 152, 1440]) {
      const { pos, indice } = mappa(quante)
      for (const i of [0, 1, Math.floor(quante / 3), quante - 1]) expect(indice(pos(i))).toBe(i)
    }
  })

  it('fuori dalla barra si ferma agli estremi', () => {
    const { indice } = mappa(100)
    expect(indice(-0.3)).toBe(0)
    expect(indice(1.4)).toBe(99)
  })
})

describe('indiceDaClic', () => {
  const voci = SCALE.tempo.voci
  const { pos } = mappa(voci.length)
  const venti = voci.findIndex(v => v.valore === '20:00')

  it('vicino a 20:00 si posa su 20:00, non su 19:55', () => {
    expect(voci[venti].tacca).toBeTruthy()
    const accanto = pos(venti - 1)   // 19:55
    expect(indiceDaClic(voci, accanto, 0.01)).toBe(venti)
  })

  it('lontano da un valore tondo resta dove cade', () => {
    const { indice } = mappa(voci.length)
    const f = pos(venti + 13)   // 21:05: nessun valore tondo vicino
    expect(voci[venti + 13].tacca).toBeFalsy()
    expect(indiceDaClic(voci, f, 0.001)).toBe(indice(f))
  })
})
