import { describe, it, expect } from 'vitest'

// Percorso non letterale: tsc non deve seguirlo fino al file Deno.
const PERCORSO = '../../../supabase/functions/_shared/appleWatch.ts'
const {
  MINUTI_DOPPIONE, MASSIMO_LOTTO, tipoDaApple, giornoRoma, stessaSeduta,
  inizioCollegamentoApple, leggiRiepilogoApple,
} = await import(/* @vite-ignore */ PERCORSO)
const { CATEGORIE_PER_TIPO } = await import(/* @vite-ignore */ '../../../supabase/functions/_shared/abbinaGarmin.ts')

const ADESSO = '2026-12-03T09:00:00Z'
const UUID = '3F2504E0-4F89-41D3-9A0C-0305E82C3301'
const valido = (o = {}) => ({
  uuid: UUID, inizio: '2026-12-03T07:00:00Z', fine: '2026-12-03T07:45:00Z', durata_s: 2700,
  tipoApple: 'running', indoor: false, distanza_m: 8000, calorie: 600, fc_media: 152, fc_max: 178,
  app: 'Allenamento', dispositivo: 'Apple Watch', daWatch: true, ...o,
})

describe('costanti', () => {
  it('valori', () => {
    expect(MINUTI_DOPPIONE).toBe(5)
    expect(MASSIMO_LOTTO).toBe(200)
  })
})

describe('tipoDaApple', () => {
  it.each([
    ['running', true, 'TREADMILL_RUNNING'], ['running', false, 'RUNNING'],
    ['traditionalStrengthTraining', false, 'STRENGTH_TRAINING'],
    ['functionalStrengthTraining', false, 'STRENGTH_TRAINING'],
    ['coreTraining', false, 'STRENGTH_TRAINING'],
    ['highIntensityIntervalTraining', false, 'HIIT'], ['crossTraining', false, 'HIIT'], ['mixedCardio', false, 'HIIT'],
    ['rowing', true, 'INDOOR_ROWING'],
    ['cycling', true, 'INDOOR_CYCLING'], ['cycling', false, 'CYCLING'],
    ['swimming', true, 'LAP_SWIMMING'], ['swimming', false, 'OPEN_WATER_SWIMMING'],
    ['walking', false, 'WALKING'], ['hiking', false, 'HIKING'], ['elliptical', true, 'ELLIPTICAL'],
    ['stairClimbing', true, 'STAIR_CLIMBING'], ['yoga', true, 'YOGA'], ['other', false, 'OTHER'],
  ])('%s (indoor %s) -> %s', (t, indoor, atteso) => {
    expect(tipoDaApple(t, indoor)).toBe(atteso)
  })
  it('un tipo non elencato non completa niente', () => {
    expect(tipoDaApple('tennis', false)).toBe('SPORT_APPLE')
    expect(CATEGORIE_PER_TIPO['SPORT_APPLE']).toBeUndefined()
  })
})

describe('stessaSeduta', () => {
  it('meno di 5 minuti sì, 5 esatti no, 12 ore no', () => {
    expect(stessaSeduta('2026-12-03T07:00:00Z', '2026-12-03T07:04:59Z')).toBe(true)
    expect(stessaSeduta('2026-12-03T07:04:59Z', '2026-12-03T07:00:00Z')).toBe(true)
    expect(stessaSeduta('2026-12-03T07:00:00Z', '2026-12-03T07:05:00Z')).toBe(false)
    expect(stessaSeduta('2026-12-03T07:00:00Z', '2026-12-03T19:00:00Z')).toBe(false)
  })
})

describe('inizioCollegamentoApple', () => {
  it('vince la prima riga ricevuta', () => {
    expect(inizioCollegamentoApple('2026-11-20T10:00:00Z', '2026-12-01T00:00:00Z', ADESSO)).toBe('2026-11-20T10:00:00Z')
  })
  it('senza prima riga, l\'attivazione se è negli ultimi giorni', () => {
    expect(inizioCollegamentoApple(null, '2026-12-03T08:00:00Z', ADESSO)).toBe('2026-12-03T08:00:00Z')
  })
  it('collega lunedì, si allena mercoledì, apre l\'app venerdì: la seduta di mercoledì conta', () => {
    const attivazione = '2026-11-30T09:00:00Z' // lunedì
    const venerdi = '2026-12-04T09:00:00Z'
    const inizio = inizioCollegamentoApple(null, attivazione, venerdi)
    expect(inizio).toBe(attivazione)
    expect(Date.parse('2026-12-02T07:00:00Z')).toBeGreaterThanOrEqual(Date.parse(inizio)) // mercoledì
  })
  it('non più indietro di GIORNI_MASSIMI giorni', () => {
    expect(inizioCollegamentoApple(null, '2026-11-20T08:00:00Z', ADESSO)).toBe('2026-11-26T09:00:00.000Z')
  })
  it('senza attivazione, adesso', () => {
    expect(inizioCollegamentoApple(null, null, ADESSO)).toBe(ADESSO)
  })
  it('attivazione nel futuro, adesso', () => {
    expect(inizioCollegamentoApple(null, '2026-12-04T08:00:00Z', ADESSO)).toBe(ADESSO)
  })
})

describe('giornoRoma', () => {
  it('il giorno a Roma', () => {
    expect(giornoRoma('2026-12-02T23:30:00Z')).toBe('2026-12-03')
    expect(giornoRoma('2026-07-01T21:59:00Z')).toBe('2026-07-01')
  })
})

describe('leggiRiepilogoApple', () => {
  it('un riepilogo valido', () => {
    const r = leggiRiepilogoApple(valido(), ADESSO)
    expect(r).toEqual({
      apple_id: UUID.toLowerCase(), inizio: '2026-12-03T07:00:00.000Z', giorno: '2026-12-03', tipo: 'RUNNING',
      durata_s: 2700, distanza_m: 8000,
      dati: { calorie: 600, fc_media: 152, fc_max: 178, tipoApple: 'running', indoor: false, app: 'Allenamento', dispositivo: 'Apple Watch', velocita_media_ms: 2.963 },
    })
  })
  it('velocita_media_ms solo per le corse con distanza', () => {
    expect(leggiRiepilogoApple(valido({ tipoApple: 'walking' }), ADESSO).dati.velocita_media_ms).toBeUndefined()
    expect(leggiRiepilogoApple(valido({ distanza_m: null }), ADESSO).dati.velocita_media_ms).toBeUndefined()
  })
  it('durata_s con i decimali si arrotonda: la colonna è integer (07/12/2026)', () => {
    // Salute manda HKWorkout.duration in Double (312.734): un intero o Postgres
    // rifiuta tutto il lotto, giornate comprese.
    const r = leggiRiepilogoApple(valido({ durata_s: 312.734, distanza_m: 1000 }), ADESSO)
    expect(r.durata_s).toBe(313)
    expect(Number.isInteger(r.durata_s)).toBe(true)
    expect(r.dati.velocita_media_ms).toBe(3.198)
  })
  it('dislivello_m fuori scala si scarta', () => {
    expect(leggiRiepilogoApple(valido({ dislivello_m: 85 }), ADESSO).dati.dislivello_m).toBe(85)
    expect(leggiRiepilogoApple(valido({ dislivello_m: 20000 }), ADESSO).dati.dislivello_m).toBeUndefined()
    expect(leggiRiepilogoApple(valido({ dislivello_m: -3 }), ADESSO).dati.dislivello_m).toBeUndefined()
  })
  it('scarta ciò che non va', () => {
    expect(leggiRiepilogoApple(valido({ daWatch: false }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ daWatch: undefined }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ uuid: 'non-un-uuid' }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ fine: '2026-12-03T07:00:00Z' }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ durata_s: 0 }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ durata_s: 86401 }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ inizio: '2026-12-03T09:11:00Z', fine: '2026-12-03T10:00:00Z' }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ inizio: '2025-10-01T07:00:00Z', fine: '2025-10-01T07:45:00Z' }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(null, ADESSO)).toBeNull()
    expect(leggiRiepilogoApple('x', ADESSO)).toBeNull()
  })
  it('un numero sbagliato scarta solo quel campo', () => {
    const r = leggiRiepilogoApple(valido({ fc_media: -1, fc_max: NaN, calorie: Infinity, distanza_m: -5 }), ADESSO)
    expect(r.distanza_m).toBeNull()
    expect(r.dati.fc_media).toBeUndefined()
    expect(r.dati.fc_max).toBeUndefined()
    expect(r.dati.calorie).toBeUndefined()
  })
  it('nessun altro campo finisce in dati', () => {
    const r = leggiRiepilogoApple(valido({ intruso: 'x', email: 'a@b.it' }), ADESSO)
    expect(Object.keys(r.dati).sort()).toEqual(['app', 'calorie', 'dispositivo', 'fc_max', 'fc_media', 'indoor', 'tipoApple', 'velocita_media_ms'])
    expect(JSON.stringify(r)).not.toContain('intruso')
  })
})

describe('input non fidato', () => {
  it('tipi con nomi del prototipo non diventano funzioni', () => {
    expect(tipoDaApple('constructor', false)).toBe('SPORT_APPLE')
    expect(tipoDaApple('toString', false)).toBe('SPORT_APPLE')
    expect(leggiRiepilogoApple(valido({ tipoApple: '__proto__' }), ADESSO).tipo).toBe('SPORT_APPLE')
    expect(leggiRiepilogoApple(valido({ tipoApple: 5 }), ADESSO)).toBeNull()
  })
  it('date solo ISO con fuso esplicito, normalizzate', () => {
    expect(leggiRiepilogoApple(valido({ inizio: '2026-12-03T07:00:00' }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ inizio: 'Thu Dec 03 2026 (x)' }), ADESSO)).toBeNull()
    expect(leggiRiepilogoApple(valido({ fine: '2026-12-03T07:45:00' }), ADESSO)).toBeNull()
    const r = leggiRiepilogoApple(valido({ inizio: '2026-12-03T08:00:00+01:00', fine: '2026-12-03T08:45:00+01:00' }), ADESSO)
    expect(r.inizio).toBe('2026-12-03T07:00:00.000Z')
    expect(r.giorno).toBe('2026-12-03')
  })
  it('apple_id in minuscolo', () => {
    expect(leggiRiepilogoApple(valido(), ADESSO).apple_id).toBe(UUID.toLowerCase())
  })
  it('sopra il massimo si scarta solo il campo', () => {
    const r = leggiRiepilogoApple(valido({ distanza_m: 1e308, calorie: 20001, fc_media: 301, fc_max: 301 }), ADESSO)
    expect(r.distanza_m).toBeNull()
    expect(r.dati.calorie).toBeUndefined()
    expect(r.dati.fc_media).toBeUndefined()
    expect(r.dati.fc_max).toBeUndefined()
    const ok = leggiRiepilogoApple(valido({ distanza_m: 1_000_000, calorie: 20000, fc_media: 300 }), ADESSO)
    expect(ok.distanza_m).toBe(1_000_000)
    expect(ok.dati.fc_media).toBe(300)
  })
})
