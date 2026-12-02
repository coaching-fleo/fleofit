import { describe, it, expect } from 'vitest'
import {
  compattaCorsa, ZONA_PRIVACY_M, PUNTI_FORMA, PUNTI_SERIE, VERSIONE_DETTAGLI,
} from '../../../supabase/functions/_shared/compattaCorsa.ts'

// Tutti i dati sono INVENTATI, attorno a un punto qualunque (45.0, 7.0).
const T0 = 1_700_000_000
const LAT0 = 45.0
const LON0 = 7.0
const M_PER_GRADO = 111320

const campione = (i, d, v, gps, extra = {}) => ({
  t: T0 + i, d, v, fc: 140 + (i % 20), alt: 100 + 5 * Math.sin(i / 60), cad: 170,
  lat: gps ? gps.lat : null, lon: gps ? gps.lon : null, timer: i, ...extra,
})

// Un cerchio di circonferenza `metri` che parte e arriva nello stesso punto.
const sulCerchio = (metri) => (d) => {
  const r = metri / (2 * Math.PI)
  const a = (d / metri) * 2 * Math.PI
  return { lat: LAT0 + (r * Math.sin(a)) / M_PER_GRADO, lon: LON0 + (r * (1 - Math.cos(a))) / (M_PER_GRADO * Math.cos((LAT0 * Math.PI) / 180)) }
}

function genera(metri, { v = 4, gps = null } = {}) {
  const n = Math.ceil(metri / v)
  const out = []
  for (let i = 0; i <= n; i++) {
    const d = Math.min(v * i, metri)
    out.push(campione(i, d, v, gps ? gps(d) : null))
  }
  return out
}

const corsa = (metri) => genera(metri, { gps: sulCerchio(Math.max(metri, 1)) })
const senzaGps = (metri) => genera(metri)
const giroAttorno = (metri) => genera(metri, { gps: sulCerchio(metri) })

// 5 km a 4 m/s con una sosta di 60 s a km 2 (d fermo, v = 0).
// `timerFerma`: l'orologio in pausa non fa avanzare il timer.
function conSosta({ timerFerma = true } = {}) {
  const out = []
  let i = 0
  const dSosta = 2000
  for (let d = 0; d < dSosta; d += 4) out.push(campione(i++, d, 4, null))
  const timerAlla = out[out.length - 1].timer + 1
  for (let k = 0; k < 60; k++) {
    out.push(campione(i, dSosta, 0, null, { timer: timerFerma ? timerAlla : i }))
    i++
  }
  const base = out[out.length - 1].timer
  for (let d = dSosta; d <= 5000; d += 4) {
    const c = campione(i, d, 4, null)
    c.timer = timerFerma ? base + (d - dSosta) / 4 : i
    out.push(c)
    i++
  }
  return out
}

// Percorso con una deviazione verso nord nei primi 200 m e una verso sud negli
// ultimi 200 m: in mezzo, una retta verso est. Se i primi/ultimi 200 m finissero
// nella forma, la forma non sarebbe piatta.
function percorsoConCode(metri = 3000) {
  const out = []
  const n = metri / 4
  for (let i = 0; i <= n; i++) {
    const d = 4 * i
    let nord = 0
    let est = 0
    if (d < ZONA_PRIVACY_M) nord = d
    else if (d <= metri - ZONA_PRIVACY_M) { nord = ZONA_PRIVACY_M; est = d - ZONA_PRIVACY_M }
    else { nord = ZONA_PRIVACY_M - (d - (metri - ZONA_PRIVACY_M)); est = metri - 2 * ZONA_PRIVACY_M }
    out.push(campione(i, d, 4, {
      lat: LAT0 + nord / M_PER_GRADO,
      lon: LON0 + est / (M_PER_GRADO * Math.cos((LAT0 * Math.PI) / 180)),
    }))
  }
  return out
}

// 2 ore a 1 Hz, ritmo che oscilla, su un cerchio largo 22 km.
function dueOre() {
  const out = []
  let d = 0
  const tot = 7200 * 3.1
  const gps = sulCerchio(tot)
  for (let i = 0; i < 7200; i++) {
    const v = 3.1 + 0.4 * Math.sin(i / 300)
    d += v
    const dd = Math.min(d, tot)
    out.push(campione(i, dd, v, gps(dd)))
  }
  return out
}

describe('compattaCorsa', () => {
  it('le costanti', () => {
    expect([ZONA_PRIVACY_M, PUNTI_FORMA, PUNTI_SERIE, VERSIONE_DETTAGLI]).toEqual([200, 300, 200, 1])
  })

  it('parziali al km: 3 interi + lo spezzone da 0,2', () => {
    const p = compattaCorsa(corsa(3200), []).parziali
    expect(p.map((x) => x.km)).toEqual([1, 2, 3, 3.2])
    expect(p[0].tempo_s).toBe(250)
    expect(p[0].passo_s).toBe(250)
    expect(p[3].tempo_s).toBe(50)
    expect(p[3].passo_s).toBe(250)
  })

  it('lo spezzone sotto i 100 m non c\'è', () => {
    expect(compattaCorsa(corsa(3050), []).parziali.map((x) => x.km)).toEqual([1, 2, 3])
  })

  it('il parziale porta fc, cadenza, salita e discesa (null se mancano)', () => {
    const [p] = compattaCorsa(corsa(2000), []).parziali
    expect(p.fc).toBeGreaterThan(139)
    expect(p.cadenza).toBe(170)
    expect(p.salita_m).not.toBeNull()
    const nudi = senzaGps(2000).map((c) => ({ ...c, fc: null, alt: null, cad: null }))
    const [q] = compattaCorsa(nudi, []).parziali
    expect([q.fc, q.cadenza, q.salita_m, q.discesa_m]).toEqual([null, null, null, null])
  })

  it('la sosta a velocità 0 è un buco, non un picco', () => {
    const s = compattaCorsa(conSosta(), []).serie
    expect(s.passo_s.some((x) => x === null)).toBe(true)
    expect(Math.max(...s.passo_s.filter((x) => x != null))).toBeLessThan(600)
  })

  it('il tempo del parziale esclude la pausa dell\'orologio (timer)', () => {
    const p = compattaCorsa(conSosta({ timerFerma: true }), []).parziali
    // il terzo km contiene la sosta, ma il timer era fermo: 250 s di corsa
    expect(p[2].tempo_s).toBe(250)
    const senzaTimer = conSosta().map((c) => ({ ...c, timer: null }))
    expect(compattaCorsa(senzaTimer, []).parziali[2].tempo_s).toBe(310)
  })

  it('giri dai laps, agganciati per ISTANTE e non per indice', () => {
    const c = corsa(3200)
    const g = compattaCorsa(c, [T0, T0 + 200, T0 + 400, T0 + 600]).giri
    expect(g).toHaveLength(4)
    expect(g[0].n).toBe(1)
    expect(g[0].tempo_s).toBe(200)
    expect(g[0].distanza_m).toBe(800)
    expect(g[0].passo_s).toBe(250)
    expect(g[3].tempo_s).toBe(c[c.length - 1].t - (T0 + 600))
    // campioni senza tempo sono scartati a monte: togliendone uno i giri non slittano
    const bucato = c.filter((_, i) => i !== 5)
    expect(compattaCorsa(bucato, [T0, T0 + 200]).giri[0].tempo_s).toBe(200)
  })

  it('privacy: nessuna coordinata nel pacchetto', () => {
    const c = compattaCorsa(giroAttorno(5000), [])
    expect(JSON.stringify(c)).not.toMatch(/lat|lon/i)
    expect(c.forma).not.toBeNull()
    c.forma.punti.forEach(([x, y, f]) => {
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1)
      expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1)
      expect([0, 1, 2, 3, 4]).toContain(f)
    })
  })

  it('privacy: nella forma non entrano i primi e gli ultimi 200 m', () => {
    // Le code (nord/sud) stanno solo nei primi/ultimi 200 m: se non sono state
    // tagliate la forma non è una retta orizzontale.
    const { forma } = compattaCorsa(percorsoConCode(3000), [])
    expect(forma).not.toBeNull()
    forma.punti.forEach(([, y]) => expect(y).toBe(0.5))
    const xs = forma.punti.map((p) => p[0])
    expect(Math.min(...xs)).toBe(0)
    expect(Math.max(...xs)).toBe(1)
  })

  it('forma: proporzioni mantenute, lato lungo da 0 a 1', () => {
    const { forma } = compattaCorsa(percorsoConCode(3000), [])
    const ys = forma.punti.map((p) => p[1])
    expect(Math.max(...ys) - Math.min(...ys)).toBe(0)
  })

  it('tapis, senza GPS o sotto i 600 m → forma null, il resto c\'è', () => {
    expect(compattaCorsa(corsa(3200), [], { tapis: true }).forma).toBeNull()
    expect(compattaCorsa(senzaGps(3200), []).forma).toBeNull()
    expect(compattaCorsa(giroAttorno(550), []).forma).toBeNull()
    expect(compattaCorsa(senzaGps(3200), []).parziali.length).toBe(4)
  })

  it('≤ 300 punti di forma, ≤ 200 di serie, < 25 000 caratteri per 2 ore', () => {
    const c = compattaCorsa(dueOre(), [T0, T0 + 1800, T0 + 3600, T0 + 5400])
    expect(c.forma.punti.length).toBeLessThanOrEqual(300)
    expect(c.serie.km.length).toBeLessThanOrEqual(200)
    expect(JSON.stringify(c).length).toBeLessThan(25000)
    expect(c.versione).toBe(1)
  })

  it('serie: l\'altitudine è relativa al punto più basso (0 m), non la quota vera', () => {
    // Al grafico serve solo il profilo; la quota assoluta direbbe dove si corre.
    const s = compattaCorsa(senzaGps(3000), []).serie
    const alt = s.alt.filter((x) => x !== null)
    expect(alt.length).toBeGreaterThan(1)
    expect(Math.min(...alt)).toBe(0)
    expect(Math.max(...alt)).toBeLessThan(11)
    for (const x of alt) expect(Math.round(x * 10) / 10).toBe(x)
  })

  it('serie: finestra senza valori → null, mai zero', () => {
    const nudi = senzaGps(3000).map((c) => ({ ...c, fc: null, alt: null }))
    const s = compattaCorsa(nudi, []).serie
    expect(s.fc.every((x) => x === null)).toBe(true)
    expect(s.alt.every((x) => x === null)).toBe(true)
    expect(s.passo_s.every((x) => x === 250)).toBe(true)
  })

  it('nessun campione → parziali e giri vuoti, serie e forma null', () => {
    expect(compattaCorsa([], [])).toEqual({ versione: 1, parziali: [], giri: [], serie: null, forma: null })
  })

  it('serie: in una corsa lunga una sosta di 45 s non è un picco di passo', () => {
    // 20 km a 3,1 m/s (323 s/km), con un semaforo di 45 s al km 10: finestre da 100 m
    const out = []
    let i = 0
    let d = 0
    for (; d < 10000; d += 3.1) out.push(campione(i++, d, 3.1, null))
    for (let k = 0; k < 45; k++) out.push(campione(i++, d, 0, null))
    for (; d <= 20000; d += 3.1) out.push(campione(i++, d, 3.1, null))
    const s = compattaCorsa(out, []).serie
    const validi = s.passo_s.filter((x) => x != null)
    expect(Math.max(...validi)).toBeLessThan(323 * 1.5)
    expect(s.passo_s.some((x) => x === null)).toBe(true)
  })

  it('l\'ultimo spezzone non si scambia per un km intero (3960 m)', () => {
    const km = compattaCorsa(corsa(3960), []).parziali.map((x) => x.km)
    expect(km).toEqual([1, 2, 3, 3.9])
    expect(Number.isInteger(km[3])).toBe(false)
  })

  it('un giro che comincia fuori dai campioni non dà una riga a zero', () => {
    const g = compattaCorsa(corsa(3200), [T0, T0 + 400, T0 + 5000]).giri
    expect(g).toHaveLength(2)
    expect(g.map((x) => x.n)).toEqual([1, 2])
    g.forEach((x) => { expect(x.tempo_s).toBeGreaterThan(0); expect(x.distanza_m).toBeGreaterThan(0) })
  })
})
