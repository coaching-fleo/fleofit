import { describe, test, expect } from 'vitest'
import { zonaDi, minutiInZona, caricoCorsa, serieForma, stimaSoglie, soglieValide, numeriPeriodo, variazione, settimaneCorsa, intensita, recordPeriodo, corseProgrammate, nelPasso, statoForma } from '../analisiCorsa'

const aggiungi = (giorno, n) => {
  const d = new Date(`${giorno}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
// Carico 25 con fcMax 200: 20 minuti a 150 bpm (75 %, zona 3, peso 3) = 60 di Edwards, diviso 2,4.
const corsaConFc = (giorno) => ({ giorno, tipo: 'running', durata_s: 1200, fc_media: 150, fc_max: null, parziali: null })
const corsaSenzaFc = (giorno) => ({ giorno, tipo: 'running', durata_s: 1200, fc_media: null, fc_max: null, parziali: null })
const corseGiornaliere = (n, fine = '2026-04-10') =>
  Array.from({ length: n }, (_, i) => corsaConFc(aggiungi(fine, -i)))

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
test('caricoCorsa: un\'ora in zona 4 vale 100, la scala su cui sono tarati i limiti di statoForma', () => {
  // 170 su 200 = 85 %, zona 4: 60 minuti × 4 = 240 di Edwards.
  expect(caricoCorsa({ durata_s: 3600, fc_media: 170, parziali: null }, { fcMax: 200 })).toBeCloseTo(100, 9)
  // Un'ora in zona 2 ne vale la metà: 60 × 2 = 120.
  expect(caricoCorsa({ durata_s: 3600, fc_media: 130, parziali: null }, { fcMax: 200 })).toBeCloseTo(50, 9)
})
test('caricoCorsa = somma minuti × peso 1..5, diviso 2,4; null senza FC', () => {
  expect(caricoCorsa({ durata_s: 600, fc_media: 150, parziali: [{ km: 1, tempo_s: 300, fc: 130 }, { km: 2, tempo_s: 300, fc: 185 }] }, { fcMax: 200 })).toBeCloseTo((5 * 2 + 5 * 5) / 2.4, 9)
  expect(caricoCorsa({ durata_s: 600, fc_media: null, parziali: null }, { fcMax: 200 })).toBeNull()
})
test('serieForma: costanti 42 e 7 giorni, parte 42 giorni prima di da, conta le corse senza FC', () => {
  const r = serieForma(corseGiornaliere(100), { fcMax: 200 }, '2026-03-01', '2026-04-10')
  expect(r.punti[0].giorno).toBe('2026-03-01'); expect(r.punti.at(-1).giorno).toBe('2026-04-10')
  expect(r.punti.at(-1).fatica).toBeGreaterThan(r.punti.at(-1).fitness)
  expect(r.punti.at(-1).forma).toBeCloseTo(r.punti.at(-1).fitness - r.punti.at(-1).fatica)
  // un solo giorno di carico 25, il giorno prima di `da`: quel giorno fitness = 25/42 e fatica = 25/7, poi un giorno di riposo
  // (la corsa del 1 dicembre è fuori dalla finestra: serve solo a fare storico)
  const uno = serieForma([corsaConFc('2025-12-01'), corsaConFc('2026-02-28')], { fcMax: 200 }, '2026-03-01', '2026-03-01')
  expect(uno.punti[0].fitness).toBeCloseTo((25 / 42) * (1 - 1 / 42), 5)
  expect(uno.punti[0].fatica).toBeCloseTo((25 / 7) * (1 - 1 / 7), 5)
})
test('serieForma: le corse senza FC restano fuori e si contano a parte', () => {
  const r = serieForma([corsaConFc('2026-03-01'), corsaSenzaFc('2026-04-02'), corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', '2026-04-10')
  expect(r.senzaFc).toBe(1)
  // la corsa senza FC non muove la Forma: solo quella con FC conta
  const solo = serieForma([corsaConFc('2026-03-01'), corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', '2026-04-10')
  expect(r.punti.at(-1).fitness).toBeCloseTo(solo.punti.at(-1).fitness)
})
test('serieForma: affidabile = la corsa con FC più vecchia è ad almeno 28 giorni dalla FINE, dove sta il valore mostrato', () => {
  const affidabile = (primo, da) => serieForma([corsaConFc(primo), corsaConFc('2026-04-03')], { fcMax: 200 }, da, '2026-04-10').affidabile
  expect(affidabile('2026-03-13', '2026-04-01')).toBe(true) // 28 giorni prima del 10 aprile
  expect(affidabile('2026-03-14', '2026-04-01')).toBe(false)
  // una corsa senza FC non fa storico
  expect(serieForma([corsaSenzaFc('2026-01-01'), corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', '2026-04-10').affidabile).toBe(false)
  // otto settimane di corse bastano su ogni periodo, anche se è più lungo dello storico
  const ottoSettimane = corseGiornaliere(56)
  for (const settimane of [4, 8, 12, 26]) {
    expect(serieForma(ottoSettimane, { fcMax: 200 }, aggiungi('2026-04-10', 1 - settimane * 7), '2026-04-10').affidabile).toBe(true)
  }
})
describe('serieForma: la Forma di un giorno non dipende dal periodo scelto', () => {
  const FINE = '2026-04-10'
  const inizio = (settimane) => aggiungi(FINE, 1 - settimane * 7)
  // Un'ora in zona 4 (100) nei giorni di allenamento, da più di un anno.
  const uguale = Array.from({ length: 400 }, (_, i) => aggiungi(FINE, -i))
    .filter(g => [1, 2, 4, 6].includes(new Date(`${g}T12:00:00Z`).getUTCDay()))
    .map(giorno => ({ giorno, durata_s: 3600, fc_media: 170, fc_max: null, parziali: null }))
  const serie = (settimane) => serieForma(uguale, { fcMax: 200 }, inizio(settimane), FINE).punti
  test('carico costante: stesso valore su 4, 8, 12 e 26 settimane', () => {
    const lungo = serie(26).at(-1)
    for (const n of [4, 8, 12]) {
      expect(Math.abs(serie(n).at(-1).forma - lungo.forma)).toBeLessThan(0.5)
      expect(Math.abs(serie(n).at(-1).fitness - lungo.fitness)).toBeLessThan(0.5)
    }
  })
  test('carico costante: la Fitness è piatta dal primo giorno, non sale da zero', () => {
    for (const n of [4, 8, 12, 26]) {
      const fitness = serie(n).map(p => p.fitness)
      expect(Math.max(...fitness) - Math.min(...fitness)).toBeLessThan(6) // l'onda della settimana, non una salita
      expect(Math.abs(fitness.slice(0, 7).reduce((t, v) => t + v, 0) / 7 - (400 / 7))).toBeLessThan(2)
    }
  })
  test('parte dalla media dei 42 giorni (Fitness) e dei 7 giorni (Fatica) prima della finestra', () => {
    // da = 1 marzo, la finestra comincia il 18 gennaio. Una corsa 10 giorni prima, una il giorno prima.
    const g = (n) => aggiungi('2026-01-18', n)
    const r = serieForma([corsaConFc(g(-42)), corsaConFc(g(-10)), corsaConFc(g(-1)), corsaConFc(g(0))], { fcMax: 200 }, '2026-03-01', '2026-03-01')
    const passi = (seme, giorni) => { let v = seme + (25 - seme) / giorni; for (let i = 0; i < 42; i++) v -= v / giorni; return v }
    expect(r.punti[0].fitness).toBeCloseTo(passi(75 / 42, 42), 9)
    expect(r.punti[0].fatica).toBeCloseTo(passi(25 / 7, 7), 9)
  })
  test('corse solo prima della finestra: nessunCarico, non una coda di vecchi allenamenti', () => {
    const r = serieForma([corsaConFc('2026-01-10')], { fcMax: 200 }, '2026-03-01', '2026-04-10')
    expect(r.punti).toBeNull(); expect(r.motivo).toBe('nessunCarico')
  })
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
})
test('serieForma: meno di 28 giorni di corse, niente valore e il giorno da cui ci sarà', () => {
  const serie = (a) => serieForma([corsaConFc('2026-03-20'), corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-04-01', a)
  expect(serie('2026-04-16')).toMatchObject({ punti: null, motivo: 'storicoCorto', disponibileDal: '2026-04-17' })
  expect(serie('2026-04-17')).toMatchObject({ motivo: null, saltati: 0 }) // quel giorno c'è davvero
})
test('serieForma: i giorni prima della prima corsa non sono zeri, la serie comincia da lì', () => {
  const r = serieForma([corsaConFc('2026-03-05'), corsaConFc('2026-04-03')], { fcMax: 200 }, '2026-03-01', '2026-04-10')
  expect(r.punti[0].giorno).toBe('2026-03-05')
  expect(r.saltati).toBe(4)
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
  const a = { giorno: '2026-03-10', fc_media: 164, fc_max: 192, parziali: [p(1, 330, 150), p(2, 320, 160), p(3, 310, 170), p(4, 300, 180), p(5, 290, 190), p(6, 330, 140)] }
  // finestra migliore: km 2-5 (320+310+300+290 = 1220 s) con fc (160*320+170*310+180*300+190*290)/1220 = 174,6
  const lenta = (giorno, fc_max) => ({ giorno, fc_media: 140, fc_max, parziali: [1, 2, 3, 4].map(k => p(k, 330, 140)) })
  const corta = { giorno: '2026-03-14', fc_media: 140, fc_max: 190, parziali: [p(1, 300, 195), p(2, 300, 195), p(3, 300, 195)] }
  const nonIntero = { giorno: '2026-03-16', fc_media: 140, fc_max: null, parziali: [p(1, 400, 199), p(1.5, 400, 199), p(2, 400, 199)] }
  const r = stimaSoglie([a, lenta('2026-03-12', 160), lenta('2026-03-13', 159), corta, nonIntero], OGGI)
  expect(r.fcSoglia).toEqual({ valore: 175, corse: 3 })
  expect(r.passoSoglia_s).toEqual({ valore: Math.round(1220 / 4), corse: 3 })
  // le corse troppo corte o con km a pezzi non fanno numero: due finestre valide non bastano
  expect(stimaSoglie([a, lenta('2026-03-12', 160), corta, nonIntero], OGGI)).toMatchObject({ fcSoglia: null, passoSoglia_s: null })
})
describe('stimaSoglie: una soglia solo da corse dure', () => {
  // Una corsa con la FC che sale un po' (`deriva` battiti dall'inizio alla fine).
  const corre = (giorno, { minuti = 60, fc = 138, max = fc + 12, passo = 360, deriva = 4 } = {}) => {
    const km = Math.round(minuti * 60 / passo)
    return { giorno, durata_s: km * passo, distanza_m: km * 1000, fc_media: fc, fc_max: max,
      parziali: Array.from({ length: km }, (_, i) => ({ km: i + 1, tempo_s: passo, passo_s: passo, fc: Math.round(fc - deriva / 2 + deriva * i / (km - 1)) })) }
  }
  const giorni = (ogni, n = 40, da = 0) => Array.from({ length: n }, (_, i) => aggiungi('2026-04-10', -(da + i * ogni)))
  const soloFacili = giorni(2, 200).map((g, i) => corre(g, { fc: 137 + (i % 4) }))
  const NIENTE = { fcMax: null, fcSoglia: null, passoSoglia_s: null }

  test('una corsa lenta sola, o due: niente', () => {
    expect(stimaSoglie([corre('2026-04-08', { minuti: 40, fc: 132 })], OGGI)).toEqual(NIENTE)
    expect(stimaSoglie([corre('2026-04-08', { minuti: 40, fc: 132 }), corre('2026-04-05', { minuti: 35, fc: 130 })], OGGI)).toEqual(NIENTE)
  })
  test('solo corse facili: niente soglia, e nemmeno la FC massima, che da lì non si vede', () => {
    // La più alta vista è 152: con le percentuali della massima la corsa di sempre (138) sarebbe «dura».
    expect(stimaSoglie(soloFacili, OGGI)).toEqual(NIENTE)
    expect(serieForma(soloFacili, soglieValide(stimaSoglie(soloFacili, OGGI), null), '2026-03-01', '2026-04-10').motivo).toBe('senzaSoglie')
  })
  test('solo corse facili più la FC massima del coach: contano le sue zone, e niente risulta duro', () => {
    const coach = { fcMax: 190, fcSoglia: null, passoSoglia_s: null }
    const s = soglieValide(stimaSoglie(soloFacili, OGGI, coach), coach)
    expect(s).toMatchObject({ fcMax: 190, fcSoglia: null, passoSoglia_s: null, fonte: { fcMax: 'coach', fcSoglia: null } })
    expect(intensita(soloFacili, s).duro).toBe(0)
    // Un'ora così vale 75, non più di un'ora alla soglia (100).
    expect(caricoCorsa(soloFacili[0], s)).toBeCloseTo(75, 0)
  })
  test('la FC massima del coach cambia il risultato: sotto il suo 80% la finestra non è una soglia', () => {
    // Lunghi in cui la FC sale molto: 151 è il 14% più del solito (132), ma è il 77% di 195.
    const corse = [...giorni(2).map(g => corre(g, { fc: 132 })), ...giorni(7, 8, 1).map(g => corre(g, { minuti: 100, fc: 142, max: 162, deriva: 22 }))]
    expect(stimaSoglie(corse, OGGI).fcSoglia.valore).toBe(151)
    expect(stimaSoglie(corse, OGGI, { fcMax: 195 })).toMatchObject({ fcSoglia: null, passoSoglia_s: null })
    expect(stimaSoglie(corse, OGGI, { fcMax: 175 }).fcSoglia).not.toBeNull()
  })
  // Un amatore normale: facili a 140, un medio a settimana con 25 minuti a 166, punte di 182.
  const medio = (giorno) => ({ ...corre(giorno, { fc: 154, max: 181 + (Number(giorno.slice(-2)) % 3) }),
    parziali: [140, 144, 164, 166, 167, 168, 169, 146, 142].map((fc, i) => ({ km: i + 1, tempo_s: i > 1 && i < 7 ? 290 : 360, passo_s: i > 1 && i < 7 ? 290 : 360, fc })) })
  const normale = [...giorni(3).map(g => corre(g, { fc: 140 })), ...giorni(7, 12, 1).map(medio)]
  test('chi fa anche corse dure ha una soglia sensata', () => {
    const r = stimaSoglie(normale, OGGI)
    expect(r.fcSoglia.valore).toBe(167)
    expect(r.passoSoglia_s.valore).toBe(290)
    expect(r.fcMax.valore).toBe(183)
    const i = intensita(normale, soglieValide(r, null))
    expect(i.facile / (i.facile + i.medio + i.duro)).toBeGreaterThan(0.75)
  })
  // Facili vere: la FC cambia da un giorno all'altro (caldo, sonno), e il lungo della settimana è più caldo.
  const SCARTI = [-4, 1, 3, -2, 0, 4, -3, 2, -1, 3, -5, 1, 0, -2, 4, -1, 2, -3]
  const facili = giorni(2).map((g, i) => corre(g, { fc: 140 + SCARTI[i % SCARTI.length], deriva: 6 }))
  const lunghi = giorni(7, 12, 1).map((g, i) => corre(g, { minuti: 100, fc: 144 + SCARTI[i] / 2, max: 162, deriva: 12 }))
  test('corse facili che variano, con un lungo più caldo: nessuna soglia, nemmeno con la FC massima del coach', () => {
    // La finestra migliore di 12 settimane supera del 5% la corsa solita per il solo variare dei giorni.
    expect(stimaSoglie([...facili, ...lunghi], OGGI)).toEqual(NIENTE)
    expect(stimaSoglie([...facili, ...lunghi], OGGI, { fcMax: 185 })).toMatchObject({ fcSoglia: null, passoSoglia_s: null })
  })
  test('le stesse corse più un medio vero a settimana: la soglia c\'è', () => {
    const corse = [...facili, ...lunghi, ...giorni(7, 12, 3).map(medio)]
    expect(stimaSoglie(corse, OGGI)).toMatchObject({ fcSoglia: { valore: 167 }, passoSoglia_s: { valore: 290 }, fcMax: { valore: 183 } })
  })
  test('una soglia stimata non sta mai sopra la FC massima del coach', () => {
    expect(stimaSoglie(normale, OGGI, { fcMax: 165 })).toMatchObject({ fcSoglia: null, passoSoglia_s: null })
  })
  test('scatti brevi senza 20 minuti tirati: la FC massima vale anche senza la soglia', () => {
    const corse = [...giorni(3).map(g => corre(g, { fc: 140 })), ...giorni(7, 6, 1).map(g => corre(g, { fc: 142, max: 184 }))]
    expect(stimaSoglie(corse, OGGI)).toMatchObject({ fcMax: { valore: 184 }, fcSoglia: null, passoSoglia_s: null })
  })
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

// una corsa con un parziale per km intero (tempi al km in s) e, se serve, un ultimo spezzone decimale
const corsaConParziali = (id, tempi, extraKm = null, giorno = '2026-04-01') => {
  const parziali = tempi.map((t, i) => ({ km: i + 1, tempo_s: t, passo_s: t, fc: 150 }))
  if (extraKm) parziali.push({ km: tempi.length + extraKm, tempo_s: 100, passo_s: 100, fc: 150 })
  const durata_s = tempi.reduce((a, b) => a + b, 0)
  return { id, giorno, durata_s, distanza_m: tempi.length * 1000, fc_media: 150, fc_max: null, parziali, giri: null, programma: null }
}

describe('numeriPeriodo e variazione', () => {
  test('numeriPeriodo: km, ore, corse e passo medio sulle sole corse con distanza; null senza distanza', () => {
    const r = numeriPeriodo([
      { durata_s: 3000, distanza_m: 10000 },
      { durata_s: 600, distanza_m: null },
      { durata_s: 1800, distanza_m: 5000 },
    ])
    expect(r.km).toBeCloseTo(15); expect(r.ore).toBeCloseTo(5400 / 3600); expect(r.corse).toBe(3)
    expect(r.passoMedio_s).toBeCloseTo(4800 / 15) // 320 s/km: la corsa senza distanza non entra
    expect(numeriPeriodo([{ durata_s: 600, distanza_m: null }]).passoMedio_s).toBeNull()
  })
  test('numeriPeriodo: i metri di una corsa senza durata contano nella distanza, non nel passo', () => {
    const r = numeriPeriodo([{ durata_s: 3000, distanza_m: 10000 }, { durata_s: null, distanza_m: 5000 }])
    expect(r.km).toBeCloseTo(15)
    expect(r.passoMedio_s).toBeCloseTo(300) // non 200
    expect(numeriPeriodo([{ durata_s: null, distanza_m: 5000 }])).toMatchObject({ km: 5, passoMedio_s: null })
  })
  test('numeriPeriodo: senza corse zero corse, e nessun passo', () => {
    expect(numeriPeriodo([])).toEqual({ km: 0, ore: 0, corse: 0, passoMedio_s: null })
  })
  test('variazione: frazione, null se prima è 0 o manca', () => {
    expect(variazione(15, 10)).toBeCloseTo(0.5); expect(variazione(5, 10)).toBeCloseTo(-0.5)
    expect(variazione(5, 0)).toBeNull(); expect(variazione(5, null)).toBeNull(); expect(variazione(null, 5)).toBeNull()
  })
})
test('settimaneCorsa: una riga per settimana da lunedì, km per settimana, zone null senza FC (mai zeri)', () => {
  const s = { fcMax: 200 }
  const corse = [
    { giorno: '2026-04-06', durata_s: 1200, distanza_m: 4000, fc_media: 150, parziali: null }, // lunedì
    { giorno: '2026-04-12', durata_s: 1200, distanza_m: 6000, fc_media: 150, parziali: null }, // domenica, stessa settimana
    { giorno: '2026-04-20', durata_s: 1200, distanza_m: 3000, fc_media: null, parziali: null },
  ]
  const r = settimaneCorsa(corse, s, '2026-04-06', '2026-04-26')
  expect(r.map(x => x.inizio)).toEqual(['2026-04-06', '2026-04-13', '2026-04-20'])
  expect(r.map(x => x.km)).toEqual([10, 0, 3])
  expect(r[0].zone).toEqual([0, 0, 40, 0, 0])
  expect(r[1].zone).toBeNull(); expect(r[2].zone).toBeNull()
  // da a metà settimana: la prima riga parte comunque dal lunedì
  expect(settimaneCorsa(corse, s, '2026-04-09', '2026-04-12').map(x => x.inizio)).toEqual(['2026-04-06'])
})
test('intensita: minuti per zona, facile Z1-Z2, medio Z3, duro Z4-Z5; null se nessuna corsa ha FC', () => {
  const s = { fcMax: 200 }
  const corse = [
    { durata_s: 600, fc_media: 110, parziali: null }, // Z1 10
    { durata_s: 1200, fc_media: 130, parziali: null }, // Z2 20
    { durata_s: 1800, fc_media: 150, parziali: null }, // Z3 30
    { durata_s: 2400, fc_media: 170, parziali: null }, // Z4 40
    { durata_s: 3000, fc_media: null, parziali: null }, // senza FC: fuori
  ]
  const r = intensita(corse, s)
  expect(r.zone).toEqual([10, 20, 30, 40, 0])
  expect([r.facile, r.medio, r.duro]).toEqual([30, 30, 40])
  expect(intensita([{ durata_s: 3000, fc_media: null, parziali: null }], s)).toBeNull()
  expect(intensita([], s)).toBeNull()
})
describe('recordPeriodo', () => {
  test('recordPeriodo: 1 km = parziale intero più veloce; 5 e 10 = finestra di parziali interi consecutivi più veloce; Mezza = durata × 21097/distanza delle corse ≥ 21097 m; ultimo spezzone decimale escluso', () => {
    const c = corsaConParziali('c1', [300, 290, 280, 295, 300, 310], 0.5) // tempi al km in s, più uno spezzone da 6,5
    const r = recordPeriodo([c])
    expect(r.find(x => x.nome === '1 km')).toMatchObject({ tempo_s: 280, giorno: '2026-04-01', corsaId: 'c1' })
    expect(r.find(x => x.nome === '5 km').tempo_s).toBe(1465) // km 1-5; km 2-6 fa 1475
    expect(r.find(x => x.nome === '10 km')).toEqual({ nome: '10 km', tempo_s: null, giorno: null, corsaId: null })
    expect(r.find(x => x.nome === 'Mezza').tempo_s).toBeNull()
    // lo spezzone decimale, anche se velocissimo (100 s), non diventa il record del km
    expect(r.find(x => x.nome === '1 km').tempo_s).not.toBe(100)
  })
  test('recordPeriodo: la finestra deve essere di km consecutivi (un buco la interrompe)', () => {
    const c = corsaConParziali('c2', [300, 300, 300, 300, 300, 300])
    c.parziali = c.parziali.filter(p => p.km !== 3) // manca il km 3
    expect(recordPeriodo([c]).find(x => x.nome === '5 km').tempo_s).toBeNull()
  })
  test('recordPeriodo: Mezza = tempo proporzionale a 21097 m, vince la migliore; il record più veloce fra più corse', () => {
    const lunga = { id: 'l1', giorno: '2026-04-05', durata_s: 7800, distanza_m: 22000, parziali: null }
    const piu = { id: 'l2', giorno: '2026-04-09', durata_s: 7000, distanza_m: 21097, parziali: null }
    const corta = { id: 's', giorno: '2026-04-10', durata_s: 1000, distanza_m: 21096, parziali: null }
    const m = recordPeriodo([lunga, piu, corta]).find(x => x.nome === 'Mezza')
    expect(m.tempo_s).toBe(Math.round(7000)) ; expect(m.corsaId).toBe('l2'); expect(m.giorno).toBe('2026-04-09')
    expect(recordPeriodo([lunga]).find(x => x.nome === 'Mezza').tempo_s).toBeCloseTo(7800 * 21097 / 22000, 5)
    const veloce = corsaConParziali('v', [250, 300], 0, '2026-04-02')
    expect(recordPeriodo([corsaConParziali('a', [280, 300]), veloce]).find(x => x.nome === '1 km')).toMatchObject({ tempo_s: 250, corsaId: 'v' })
  })
})
describe('nelPasso', () => {
  const g = (n, passo_s) => ({ n, passo_s })
  const prog = (veloce_s, lento_s) => ({ tipo: 'corsa', obiettivo: 'passo', veloce_s, lento_s })
  const corsa = (giri, programma = [prog(290, 310)]) => ({ programma, giri })
  test('nelPasso: null con meno di 3 corse col programma; «dentro» = tutti i giri del confronto con esito dentro (confrontoGiri), quelli senza giudizio non contano', () => {
    const dentro = corsa([g(1, 300)])
    const fuori = corsa([g(1, 400)])
    const misto = { programma: [prog(290, 310), prog(290, 310), { tipo: 'corsa', obiettivo: 'libero' }], giri: [g(1, 300), g(2, 305), g(3, 500)] }
    const senzaGiudizio = { programma: [{ tipo: 'corsa', obiettivo: 'libero' }], giri: [g(1, 300)] }
    const senzaProgramma = { programma: null, giri: [g(1, 300)] }
    // sotto 3 corse valide
    expect(nelPasso([dentro, fuori, senzaGiudizio, senzaProgramma])).toBeNull()
    // il libero (esito null) non rompe «dentro»; senzaGiudizio e senzaProgramma non contano nel totale
    expect(nelPasso([dentro, fuori, misto, senzaGiudizio, senzaProgramma])).toEqual({ dentro: 2, totale: 3 })
    expect(nelPasso([dentro, dentro, dentro])).toEqual({ dentro: 3, totale: 3 })
    // basta un giro fuori per non essere dentro
    expect(nelPasso([dentro, dentro, corsa([g(1, 300), g(2, 400)], [prog(290, 310), prog(290, 310)])])).toEqual({ dentro: 2, totale: 3 })
  })
})
describe('corseProgrammate', () => {
  const run = { steps: [] }
  const FINE = '2026-04-10'
  const riga = (status, sections, completed_date, date = completed_date) => ({ status, athlete_id: 'a', completed_date, workouts: { sections, date } })
  test('conta solo Running fino alla fine compresa; fatte = status completed', () => {
    const righe = [
      riga('completed', run, '2026-04-05'),
      riga('pending', run, '2026-04-10'), // oggi: conta
      riga('pending', run, '2026-04-11'), // futura: fuori
      riga('completed', { category: 'Hyrox' }, '2026-04-05'), // non corsa
      riga('completed', { category: 'Running' }), // senza data: conta
    ]
    expect(corseProgrammate(righe, FINE)).toEqual({ fatte: 2, assegnate: 3 })
    expect(corseProgrammate([riga('completed', { category: 'Hyrox' })], FINE)).toBeNull()
    expect(corseProgrammate([riga('pending', run, '2026-05-01')], FINE)).toBeNull()
    expect(corseProgrammate([], FINE)).toBeNull()
  })
  // Il giorno di un'assegnazione è `completed_date`: la data del workout resta quella di quando è stato scritto.
  test('la stessa corsa in due date, una ancora da venire: ne conta una', () => {
    expect(corseProgrammate([riga('completed', run, '2026-04-06', '2026-04-06'), riga('pending', run, '2026-04-12', '2026-04-06')], FINE)).toEqual({ fatte: 1, assegnate: 1 })
  })
  test('una corsa spostata in avanti non è saltata', () => {
    expect(corseProgrammate([riga('pending', run, '2026-04-12', '2026-04-06')], FINE)).toBeNull()
  })
  test('una corsa anticipata e fatta conta, anche se il workout ha una data futura', () => {
    expect(corseProgrammate([riga('completed', run, '2026-04-10', '2026-04-12')], FINE)).toEqual({ fatte: 1, assegnate: 1 })
  })
  test('senza il giorno dell\'assegnazione vale la data del workout', () => {
    expect(corseProgrammate([riga('pending', run, null, '2026-04-12'), riga('completed', run, null, '2026-04-09')], FINE)).toEqual({ fatte: 1, assegnate: 1 })
  })
})
test('statoForma: -21 troppo, -6 carico, 0 equilibrio, 11 fresco', () => {
  expect([-21, -6, 0, 11].map(statoForma)).toEqual(['troppo', 'carico', 'equilibrio', 'fresco'])
  // i bordi: -20, -5 e 10 stanno dalla parte più calma
  expect([-20, -5, 10].map(statoForma)).toEqual(['carico', 'equilibrio', 'equilibrio'])
})
test('statoForma: senza una Forma vera (null, undefined, NaN) niente stato, mai «equilibrio» inventato', () => {
  expect([null, undefined, NaN].map(statoForma)).toEqual([null, null, null])
  expect(statoForma(0)).toBe('equilibrio')
})
