import { describe, it, expect } from 'vitest'

// Perché questo test esiste
// ──────────────────────────
// Le serie di una corsa dell'Apple Watch arrivano separate (percorso, distanza,
// battiti, passi, pause) e il server le fonde in `Campione[]` per lo STESSO
// `compattaCorsa` di Garmin. Se l'unione sbaglia, i parziali mentono (pause
// contate come corsa, tapis roulant senza passo) e, peggio, le coordinate
// potrebbero finire nel database. Qui si prova tutto senza Deno né rete.

// Percorsi in una variabile: con la stringa scritta, `tsc -b` della build seguirebbe
// l'import fino al codice Deno delle Edge Function (Cannot find name 'Deno').
const PERCORSO_1 = '../../../supabase/functions/_shared/corsaApple.ts'
const PERCORSO_2 = '../../../supabase/functions/_shared/compattaCorsa.ts'
const { leggiSerieApple, campioniDaApple, riassuntoCorsa, MASSIMO_PUNTI } =
  await import(/* @vite-ignore */ PERCORSO_1)
const { compattaCorsa } =
  await import(/* @vite-ignore */ PERCORSO_2)

const UUID = '5d1a9e3b-7c42-4f08-8b6e-2a9c0e4d7f13'
const INIZIO = '2026-12-03T07:00:00Z'
const T0 = Date.parse(INIZIO) / 1000
const base = (extra = {}) => ({ uuid: UUID, inizio: INIZIO, ...extra })

// Una corsa rettilinea verso nord a 3 m/s, un punto ogni 2 s: 1 grado di lat ≈ 111320 m.
function rettilineo(metri, v = 3, lat0 = 45.4642, lon0 = 9.19) {
  const percorso = []
  const distanza = []
  const fc = []
  for (let t = 0; t * v <= metri; t += 2) {
    percorso.push([t, lat0 + (t * v) / 111320, lon0, 120, v])
    distanza.push([t, t * v])
    fc.push([t, 150])
  }
  return { percorso, distanza, fc, passi: [[60, 170]], pause: [] }
}

describe('leggiSerieApple', () => {
  it('scarta le tuple storte e tiene le buone', () => {
    const s = leggiSerieApple(base({ percorso: [[0, 45, 9, null, 3], [1, 'x', 9, null, 3], [2, 95, 9, null, 3], [3, 45, 9, 100, null]] }))
    expect(s.apple_id).toBe(UUID)
    expect(s.inizio).toBe(T0)
    expect(s.percorso).toEqual([[0, 45, 9, null, 3], [3, 45, 9, 100, null]])
    expect(s.distanza).toEqual([])
    expect(s.fc).toEqual([])
    expect(s.pause).toEqual([])
  })

  it('null senza uuid o con inizio senza fuso', () => {
    expect(leggiSerieApple({ inizio: INIZIO })).toBeNull()
    expect(leggiSerieApple(base({ inizio: '2026-12-03T07:00:00' }))).toBeNull()
    expect(leggiSerieApple(null)).toBeNull()
  })

  it('scarta battiti e passi fuori scala e pause rovesciate', () => {
    const s = leggiSerieApple(base({ fc: [[0, 0], [1, 150], [2, 400]], passi: [[0, 500], [1, 170]], pause: [[10, 5], [20, 30]] }))
    expect(s.fc).toEqual([[1, 150]])
    expect(s.passi).toEqual([[1, 170]])
    expect(s.pause).toEqual([[20, 30]])
  })

  it('oltre MASSIMO_PUNTI la serie è rifiutata', () => {
    const troppi = Array.from({ length: MASSIMO_PUNTI + 1 }, (_, i) => [i, 150])
    expect(leggiSerieApple(base({ fc: troppi }))).toBeNull()
  })
})

describe('campioniDaApple', () => {
  it('t assoluto, distanza interpolata, battito dal campione più vicino', () => {
    const s = leggiSerieApple(base({ distanza: [[0, 0], [100, 300]], fc: [[48, 150]] }))
    const c = campioniDaApple(s)
    const al50 = campioniDaApple({ ...s, fc: [[48, 150], [50, 151]] }).find((x) => x.t === T0 + 50)
    expect(al50.d).toBeCloseTo(150)
    expect(al50.fc).toBe(151)
    expect(c.find((x) => x.t === T0 + 48).fc).toBe(150)
    expect(c[0].t).toBe(T0)
  })

  it('la pausa non entra e il timer la salta', () => {
    const distanza = []
    for (let t = 0; t <= 600; t += 10) distanza.push([t, t < 200 ? t * 3 : t < 380 ? 600 : 600 + (t - 380) * 3])
    const c = campioniDaApple(leggiSerieApple(base({ distanza, pause: [[200, 380]] })))
    expect(c.some((x) => x.t - T0 > 200 && x.t - T0 < 380)).toBe(false)
    expect(c.find((x) => x.t === T0 + 400).timer).toBe(220)
  })

  it('tapis roulant senza percorso: velocità dalla distanza, niente coordinate', () => {
    const distanza = Array.from({ length: 121 }, (_, i) => [i * 10, i * 10])
    const c = campioniDaApple(leggiSerieApple(base({ distanza })))
    const mezzo = c.find((x) => x.t === T0 + 600)
    expect(mezzo.v).toBeCloseTo(1, 1)
    expect(c.every((x) => x.lat === null && x.lon === null)).toBe(true)
    const d = compattaCorsa(c, [], { tapis: true })
    expect(d.parziali.length).toBe(2)
    expect(d.forma).toBeNull()
  })

  it('una corsa di 3 km all\'aperto dà 3 parziali e una forma, senza coordinate', () => {
    const c = campioniDaApple(leggiSerieApple(base(rettilineo(3000))))
    const d = compattaCorsa(c, [])
    expect(d.versione).toBe(1)
    expect(d.parziali.length).toBe(3)
    expect(d.giri).toEqual([])
    expect(d.forma.punti.length).toBeGreaterThanOrEqual(2)
    const testo = JSON.stringify(d)
    expect(testo).not.toContain('45.46')
    expect(testo).not.toContain('9.19')
  })
})

describe('riassuntoCorsa', () => {
  it('velocità media in movimento e cadenza media', () => {
    const c = campioniDaApple(leggiSerieApple(base(rettilineo(1200))))
    const r = riassuntoCorsa(c)
    expect(r.velocita_media_ms).toBeCloseTo(3, 1)
    expect(r.cadenza_media).toBe(170)
  })

  it('niente chiavi se mancano i dati', () => {
    expect(riassuntoCorsa([])).toEqual({})
  })
})
