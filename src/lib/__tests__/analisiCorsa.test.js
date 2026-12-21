import { describe, test, expect } from 'vitest'
import { zonaDi, minutiInZona, caricoCorsa, serieForma, stimaSoglie, soglieValide } from '../analisiCorsa'

const aggiungi = (giorno, n) => {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
// Carico 60 con fcMax 200: 20 minuti a 150 bpm (75 %, zona 3, peso 3).
const corsaConFc = (giorno) => ({ giorno, tipo: 'running', durata_s: 1200, fc_media: 150, fc_max: null, parziali: null })
const corsaSenzaFc = (giorno) => ({ giorno, tipo: 'running', durata_s: 1200, fc_media: null, fc_max: null, parziali: null })
const corseGiornaliere = (n, carico, fine = '2026-04-10') =>
  Array.from({ length: n }, (_, i) => ({ ...corsaConFc(aggiungi(fine, -i)), durata_s: (carico / 3) * 60 }))

describe('zonaDi', () => {
  test('con FC soglia: Friel in % della soglia (<85, 85-89, 90-94, 95-99, >=100)', () => {
    const s = { fcMax: 190, fcSoglia: 170 }
    expect(zonaDi(140, s)).toBe(0); expect(zonaDi(146, s)).toBe(1)
    expect(zonaDi(155, s)).toBe(2); expect(zonaDi(163, s)).toBe(3); expect(zonaDi(171, s)).toBe(4)
  })
  test('senza soglia: % della FC max (<60, 60-69, 70-79, 80-89, >=90)', () => {
    const s = { fcMax: 200, fcSoglia: null }
    expect(zonaDi(110, s)).toBe(0); expect(zonaDi(130, s)).toBe(1); expect(zonaDi(150, s)).toBe(2)
    expect(zonaDi(170, s)).toBe(3); expect(zonaDi(185, s)).toBe(4)
  })
  test('senza FC o senza soglie: null', () => {
    expect(zonaDi(null, { fcMax: 190 })).toBeNull(); expect(zonaDi(150, { fcMax: null, fcSoglia: null })).toBeNull()
  })
})
test('minutiInZona usa i parziali (tempo_s per la zona della loro fc); senza parziali tutta la durata nella zona di fc_media', () => {
  const s = { fcMax: 200, fcSoglia: null }
  const conParziali = { durata_s: 600, fc_media: 150, parziali: [{ km: 1, tempo_s: 300, fc: 130 }, { km: 2, tempo_s: 300, fc: 185 }] }
  expect(minutiInZona(conParziali, s)).toEqual([0, 5, 0, 0, 5])
  expect(minutiInZona({ durata_s: 1200, fc_media: 150, parziali: null }, s)).toEqual([0, 0, 20, 0, 0])
  expect(minutiInZona({ durata_s: 1200, fc_media: null, parziali: null }, s)).toBeNull()
})
test('minutiInZona: un parziale senza fc va nella zona della fc media; senza nemmeno quella resta fuori', () => {
  const s = { fcMax: 200, fcSoglia: null }
  const parziali = Array.from({ length: 10 }, (_, i) => ({ km: i + 1, tempo_s: 300, fc: i < 2 ? 150 : null }))
  expect(minutiInZona({ durata_s: 3000, fc_media: 170, parziali }, s)).toEqual([0, 0, 10, 40, 0])
  expect(minutiInZona({ durata_s: 3000, fc_media: null, parziali }, s)).toEqual([0, 0, 10, 0, 0])
})
test('caricoCorsa = somma minuti × peso 1..5; null senza FC', () => {
  expect(caricoCorsa({ durata_s: 600, fc_media: 150, parziali: [{ km: 1, tempo_s: 300, fc: 130 }, { km: 2, tempo_s: 300, fc: 185 }] }, { fcMax: 200 })).toBe(5 * 2 + 5 * 5)
  expect(caricoCorsa({ durata_s: 600, fc_media: null, parziali: null }, { fcMax: 200 })).toBeNull()
})
test('serieForma: costanti 42 e 7 giorni, parte 42 giorni prima di da, conta le corse senza FC', () => {
  const r = serieForma(corseGiornaliere(100, 60), { fcMax: 200 }, '2026-03-01', '2026-04-10')
  expect(r.punti[0].giorno).toBe('2026-03-01'); expect(r.punti.at(-1).giorno).toBe('2026-04-10')
  expect(r.punti.at(-1).fatica).toBeGreaterThan(r.punti.at(-1).fitness)
  expect(r.punti.at(-1).forma).toBeCloseTo(r.punti.at(-1).fitness - r.punti.at(-1).fatica)
  // un solo giorno di carico 60, il giorno prima di `da`: dopo 1 giorno fitness = 60/42, fatica = 60/7
  const uno = serieForma([{ ...corsaConFc('2026-02-28'), durata_s: 1200 }], { fcMax: 200 }, '2026-03-01', '2026-03-01')
  expect(uno.punti[0].fitness).toBeCloseTo((60 / 42) * (1 - 1 / 42), 5)
  expect(uno.punti[0].fatica).toBeCloseTo((60 / 7) * (1 - 1 / 7), 5)
})
test('serieForma: corse senza FC fuori e contate; storico < 28 giorni prima di da = non affidabile', () => {
  const r = serieForma([corsaSenzaFc('2026-04-02'), corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', '2026-04-10')
  expect(r.senzaFc).toBe(1); expect(r.affidabile).toBe(false)
  // la corsa senza FC non muove la Forma: solo quella con FC conta
  const solo = serieForma([corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', '2026-04-10')
  expect(r.punti.at(-1).fitness).toBeCloseTo(solo.punti.at(-1).fitness)
  // con una corsa 28 giorni prima di da: affidabile
  expect(serieForma([corsaConFc('2026-03-04'), corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', '2026-04-10').affidabile).toBe(true)
  expect(serieForma([corsaConFc('2026-03-05')], { fcMax: 200 }, '2026-04-01', '2026-04-10').affidabile).toBe(false)
})
test('serieForma: senza soglie niente serie (punti null) e senzaFc conta solo le corse davvero senza FC', () => {
  const r = serieForma([corsaConFc('2026-04-02'), corsaConFc('2026-04-03'), corsaSenzaFc('2026-04-04')], { fcMax: null, fcSoglia: null }, '2026-04-01', '2026-04-10')
  expect(r.punti).toBeNull(); expect(r.motivo).toBe('senzaSoglie'); expect(r.senzaFc).toBe(1)
  const due = serieForma([corsaConFc('2026-04-02'), corsaConFc('2026-04-03')], {}, '2026-04-01', '2026-04-10')
  expect(due.punti).toBeNull(); expect(due.motivo).toBe('senzaSoglie'); expect(due.senzaFc).toBe(0)
})
test('serieForma: con soglie ma nessuna corsa con carico fino a `a` niente serie (nessunCarico), mai tutti zeri', () => {
  const r = serieForma([corsaSenzaFc('2026-04-02')], { fcMax: 200 }, '2026-04-01', '2026-04-10')
  expect(r.punti).toBeNull(); expect(r.motivo).toBe('nessunCarico'); expect(r.senzaFc).toBe(1)
  const vecchia = serieForma([corsaConFc('2025-12-01')], { fcMax: 200 }, '2026-04-01', '2026-04-10')
  expect(vecchia.punti).toBeNull(); expect(vecchia.motivo).toBe('nessunCarico')
  expect(serieForma([corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', '2026-04-10').motivo).toBeNull()
})
const OGGI = new Date(2026, 3, 10)
const conMax = (giorno, fc_max) => ({ giorno, fc_max, fc_media: null, parziali: null, durata_s: 3000 })
test('stimaSoglie: fcMax ignora un picco isolato (nessun’altra corsa entro 3 bpm); null con meno di 3 corse', () => {
  const corse = [conMax('2026-03-01', 181), conMax('2026-03-05', 183), conMax('2026-03-09', 182), conMax('2026-03-20', 215)]
  expect(stimaSoglie(corse, OGGI).fcMax.valore).toBe(183)
  expect(stimaSoglie(corse.slice(0, 2), OGGI).fcMax).toBeNull()
  // fuori dalle 12 settimane non conta: resta una sola corsa vecchia + due recenti = 2 corse
  expect(stimaSoglie([conMax('2025-12-01', 190), conMax('2026-03-05', 183), conMax('2026-03-09', 182)], OGGI).fcMax).toBeNull()
})
test('stimaSoglie: fcSoglia e passo dalla finestra di parziali consecutivi ≥ 20 minuti più intensa (media fc pesata sul tempo)', () => {
  const p = (km, tempo_s, fc) => ({ km, tempo_s, passo_s: tempo_s, fc })
  const a = { giorno: '2026-03-10', fc_max: null, parziali: [p(1, 330, 150), p(2, 320, 160), p(3, 310, 170), p(4, 300, 180), p(5, 290, 190), p(6, 330, 140)] }
  // finestra migliore: km 2-5 (320+310+300+290 = 1220 s) con fc (160*320+170*310+180*300+190*290)/1220 = 174,6
  const lenta = { giorno: '2026-03-12', fc_max: null, parziali: [1, 2, 3, 4].map(k => p(k, 330, 140)) }
  const corta = { giorno: '2026-03-14', fc_max: null, parziali: [p(1, 300, 195), p(2, 300, 195), p(3, 300, 195)] }
  const nonIntero = { giorno: '2026-03-16', fc_max: null, parziali: [p(1, 400, 199), p(1.5, 400, 199), p(2, 400, 199)] }
  const r = stimaSoglie([a, lenta, corta, nonIntero], OGGI)
  expect(r.fcSoglia.valore).toBe(175)
  expect(r.fcSoglia.corse).toBe(2)
  expect(r.passoSoglia_s.valore).toBe(Math.round(1220 / 4))
  expect(stimaSoglie([corta], OGGI).fcSoglia).toBeNull()
})
test('soglieValide: il valore del coach vince su quello stimato, campo per campo, e lo dice in fonte', () => {
  const stimate = { fcMax: { valore: 190, corse: 5 }, fcSoglia: { valore: 168, corse: 3 }, passoSoglia_s: null }
  const r = soglieValide(stimate, { fcMax: 195, fcSoglia: null, passoSoglia_s: 290 })
  expect(r).toMatchObject({ fcMax: 195, fcSoglia: 168, passoSoglia_s: 290 })
  expect(r.fonte).toEqual({ fcMax: 'coach', fcSoglia: 'stima', passoSoglia_s: 'coach' })
  const senza = soglieValide({ fcMax: null, fcSoglia: null, passoSoglia_s: null }, null)
  expect(senza).toMatchObject({ fcMax: null, fcSoglia: null, passoSoglia_s: null })
  expect(senza.fonte).toEqual({ fcMax: null, fcSoglia: null, passoSoglia_s: null })
})
