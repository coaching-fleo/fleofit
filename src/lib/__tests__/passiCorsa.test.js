import { describe, it, expect } from 'vitest'
import { passiDaGiri } from '../passiCorsa'

const giro = (n, distanza_m, tempo_s, passo_s, fc = 150) => ({ n, distanza_m, tempo_s, passo_s, fc })

// 5 × 1 km con 1:30 di recupero, dal Forerunner (09/12/2026): l'orologio ha
// chiuso un giro a ogni km anche nel riscaldamento (2 km) e nel defaticamento.
const RIPETUTE_1KM = [
  giro(1, 1004, 311, 309, 123), giro(2, 1000, 280, 280, 142), giro(3, 141, 89, 632, 131),
  giro(4, 1000, 225, 225, 152), giro(5, 134, 89, 664, 150),
  giro(6, 1000, 225, 224, 158), giro(7, 132, 89, 675, 156),
  giro(8, 1000, 224, 223, 163), giro(9, 128, 89, 695, 160),
  giro(10, 1000, 220, 220, 165), giro(11, 123, 89, 722, 162),
  giro(12, 1000, 223, 222, 166), giro(13, 118, 89, 757, 164),
  giro(14, 1003, 300, 299, 153), giro(15, 585, 176, 301, 153),
]

// Ripetute lunghe (≈3,5 km) con 4:00 di recupero: ogni ripetuta è spezzata dai giri al km.
const RIPETUTE_LUNGHE = [
  giro(1, 1004, 323, 322), giro(2, 1001, 317, 317), giro(3, 833, 261, 313),
  giro(4, 1001, 254, 254), giro(5, 1002, 256, 256), giro(6, 1000, 255, 255), giro(7, 530, 136, 257),
  giro(8, 729, 239, 328),
  giro(9, 1005, 259, 258), giro(10, 997, 257, 258), giro(11, 1001, 255, 255), giro(12, 515, 130, 253),
  giro(13, 770, 239, 310),
  giro(14, 1001, 318, 318), giro(15, 621, 199, 320), giro(16, 10, 4, 395),
]

const forma = (passi) => passi.map(p => `${p.tipo}${p.numero ?? ''}:${p.giri.map(g => g.n).join('+')}`)

describe('passiDaGiri', () => {
  it('raggruppa riscaldamento e defaticamento spezzati dai giri al km', () => {
    expect(forma(passiDaGiri(RIPETUTE_1KM))).toEqual([
      'riscaldamento:1+2', 'recupero:3',
      'corsa1:4', 'recupero:5', 'corsa2:6', 'recupero:7', 'corsa3:8', 'recupero:9',
      'corsa4:10', 'recupero:11', 'corsa5:12', 'recupero:13',
      'defaticamento:14+15',
    ])
  })

  it('somma tempo e distanza, passo e FC del passo intero', () => {
    const risc = passiDaGiri(RIPETUTE_1KM)[0]
    expect(risc.tempo_s).toBe(591)
    expect(risc.distanza_m).toBe(2004)
    expect(risc.passo_s).toBe(Math.round(591 / 2.004))
    expect(risc.fc).toBe(Math.round((123 * 311 + 142 * 280) / 591))
  })

  it('una ripetuta spezzata dai giri al km resta una sola, e il recupero in coda si riconosce dalla durata', () => {
    expect(forma(passiDaGiri(RIPETUTE_LUNGHE))).toEqual([
      'riscaldamento:1+2+3',
      'corsa1:4+5+6+7', 'recupero:8', 'corsa2:9+10+11+12',
      'recupero:13', 'defaticamento:14+15+16',
    ])
  })

  it('una corsa a ritmo costante non è una corsa a ripetute', () => {
    const costante = [1, 2, 3, 4, 5, 6].map(n => giro(n, 1000, 300 + n, 300 + n))
    expect(passiDaGiri(costante)).toBeNull()
  })

  // Due corse facili vere (05 e 06/12/2026) che il primo tentativo scambiava per ripetute.
  it('una corsa facile con il ritmo che oscilla non diventa una corsa a ripetute', () => {
    const passi = (lista) => lista.map((p, i) => giro(i + 1, 1000, p, p))
    expect(passiDaGiri(passi([299, 336, 321, 335, 327, 349, 338, 392, 352, 344]))).toBeNull()
    expect(passiDaGiri(passi([330, 468, 428, 489, 505, 461, 363, 374, 469, 544]))).toBeNull()
  })

  it('un solo tratto veloce non basta', () => {
    const progressivo = [giro(1, 1000, 330, 330), giro(2, 1000, 320, 320), giro(3, 1000, 250, 250), giro(4, 1000, 248, 248), giro(5, 1000, 330, 330)]
    expect(passiDaGiri(progressivo)).toBeNull()
  })

  it('giri mancanti o rotti: niente raggruppamento', () => {
    expect(passiDaGiri(null)).toBeNull()
    expect(passiDaGiri([giro(1, 1000, 300, 300)])).toBeNull()
    const rotto = RIPETUTE_1KM.map((g, i) => (i === 4 ? { ...g, passo_s: null } : g))
    expect(passiDaGiri(rotto)).toBeNull()
  })
})

describe('kmGiro', () => {
  it('due decimali come Garmin: un recupero da 141 m non è «0,1 km»', async () => {
    const { kmGiro } = await import('../corsaGarmin')
    expect(kmGiro(141)).toBe('0,14 km')
    expect(kmGiro(2004)).toBe('2,00 km')
    expect(kmGiro(1588)).toBe('1,59 km')
    expect(kmGiro(null)).toBeNull()
  })
})

// I giri del FIT della corsa del 09/12/2026, coi numeri di Garmin Connect.
const fit = (n, distanza_m, tempo_s, tipo, step) => ({ n, distanza_m, tempo_s, passo_s: Math.round(tempo_s / (distanza_m / 1000)), fc: 150, tipo, step })
const DAL_FIT = [
  fit(1, 1004, 311.2, 'riscaldamento', 0), fit(2, 996, 278.2, 'riscaldamento', 0),
  fit(3, 143, 90.0, 'recupero', 1),
  fit(4, 1000, 224.6, 'corsa', 2), fit(5, 135, 90.0, 'recupero', 3),
  fit(6, 1000, 223.7, 'corsa', 2), fit(7, 134, 90.0, 'recupero', 3),
  fit(8, 1003, 300.0, 'defaticamento', 4), fit(9, 587, 176.5, 'defaticamento', 4),
  { n: 10, distanza_m: 8, tempo_s: 3.1, passo_s: 388, fc: 150 },
]

describe('passiDaGiri con i giri del file FIT', () => {
  it('raggruppa per passo dell\'allenamento, con i numeri esatti di Garmin', () => {
    const passi = passiDaGiri(DAL_FIT)
    expect(forma(passi)).toEqual([
      'riscaldamento:1+2', 'recupero:3', 'corsa1:4', 'recupero:5', 'corsa2:6', 'recupero:7', 'defaticamento:8+9+10',
    ])
    expect(passi.every(p => p.esatto)).toBe(true)
    expect(passi[0].tempo_s).toBe(589.4)
    expect(passi[0].distanza_m).toBe(2000)
    expect(passi[0].passo_s).toBe(295)
    expect(passi[4].tempo_s).toBe(223.7)
  })

  it('la somma dei centesimi dà il tempo di Garmin Connect', async () => {
    const { tempoGiro } = await import('../corsaGarmin')
    // I giri veri del 09/12/2026 (FIT): Garmin Connect dice 9:49.4 e 7:56.5.
    const passi = passiDaGiri([
      fit(1, 1000, 309.26, 'riscaldamento', 0), fit(2, 1000, 280.16, 'riscaldamento', 0), fit(3, 1000, 224.58, 'corsa', 1),
      fit(4, 1000, 299.418, 'defaticamento', 2), fit(5, 589, 177.128, 'defaticamento', 2),
    ])
    expect(tempoGiro(passi[0].tempo_s, true)).toBe('9:49.4')
    expect(tempoGiro(passi[2].tempo_s, true)).toBe('7:56.5')
  })

  it('anche una corsa che le regole del ritmo scarterebbero: i passi del FIT non si indovinano', () => {
    const tempo = [fit(1, 2000, 600, 'riscaldamento', 0), fit(2, 5000, 1450, 'corsa', 1), fit(3, 1000, 330, 'defaticamento', 2)]
    expect(forma(passiDaGiri(tempo))).toEqual(['riscaldamento:1', 'corsa1:2', 'defaticamento:3'])
  })

  it('giri senza passo (corsa libera dal FIT): si torna al ritmo', () => {
    const liberi = RIPETUTE_1KM.map(g => ({ ...g }))
    expect(passiDaGiri(liberi).some(p => p.esatto)).toBe(false)
  })
})

describe('tempoGiro', () => {
  it('il decimale sempre per i giri del FIT, mai per quelli ricostruiti', async () => {
    const { tempoGiro } = await import('../corsaGarmin')
    expect(tempoGiro(223.7, true)).toBe('3:43.7')
    expect(tempoGiro(589.4, true)).toBe('9:49.4')
    expect(tempoGiro(90, true)).toBe('1:30.0')
    expect(tempoGiro(59.96, true)).toBe('1:00.0')
    expect(tempoGiro(224)).toBe('3:44')
    expect(tempoGiro(89.6)).toBe('1:30')
    expect(tempoGiro(null)).toBeNull()
  })
})
