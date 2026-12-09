import { describe, it, expect } from 'vitest'
import { Encoder, Decoder, Stream, Profile } from '@garmin/fitsdk'
import { giriDaLap, tieniGiriFit, conGiriFit } from '../../../supabase/functions/_shared/giriFit.ts'
import { decodificaGiri } from '../../../supabase/functions/_shared/fitGarmin.ts'

// I numeri di Garmin Connect della corsa del 09/12/2026 (5 × 1 km, rec 1:30).
const LAP_09_12 = [
  { totalTimerTime: 311.2, totalDistance: 1004.3, avgHeartRate: 123, intensity: 'warmup', wktStepIndex: 0 },
  { totalTimerTime: 278.2, totalDistance: 995.7, avgHeartRate: 142, intensity: 'warmup', wktStepIndex: 0 },
  { totalTimerTime: 90.0, totalDistance: 142.6, avgHeartRate: 131, intensity: 'rest', wktStepIndex: 1 },
  { totalTimerTime: 224.6, totalDistance: 1000.0, avgHeartRate: 152, intensity: 'active', wktStepIndex: 2 },
  { totalTimerTime: 90.0, totalDistance: 135.7, avgHeartRate: 150, intensity: 'rest', wktStepIndex: 3 },
  { totalTimerTime: 223.7, totalDistance: 1000.0, avgHeartRate: 158, intensity: 'active', wktStepIndex: 2 },
  { totalTimerTime: 476.5, totalDistance: 1590.0, avgHeartRate: 153, intensity: 'cooldown', wktStepIndex: 5 },
]

describe('giriDaLap', () => {
  it('tempo col decimale, distanza al metro, passo, FC, tipo e passo dell\'allenamento', () => {
    const giri = giriDaLap(LAP_09_12)
    expect(giri[5]).toEqual({ n: 6, distanza_m: 1000, tempo_s: 223.7, passo_s: 224, fc: 158, tipo: 'corsa', step: 2 })
    expect(giri.map(g => g.tipo)).toEqual(['riscaldamento', 'riscaldamento', 'recupero', 'corsa', 'recupero', 'corsa', 'defaticamento'])
    expect(giri[2].passo_s).toBe(Math.round(90 / 0.1426))
  })

  it('millisecondi e centimetri restano: somme e passi tornano con Garmin Connect', () => {
    const giri = giriDaLap([{ totalTimerTime: 309.2543, totalDistance: 1000.004 }, { totalTimerTime: 280.1741, totalDistance: 142.634 }])
    expect(giri.map(g => g.tempo_s)).toEqual([309.254, 280.174])
    expect(giri.map(g => g.distanza_m)).toEqual([1000, 142.63])
  })

  it('il passo dalla velocità media del giro, come Garmin Connect', () => {
    // Recupero del 09/12: 90 s, 132,5 m; Garmin Connect dice 11:08 (668 s/km).
    const [g] = giriDaLap([{ totalTimerTime: 90, totalDistance: 132.5, enhancedAvgSpeed: 1.497 }])
    expect(g.passo_s).toBe(668)
    const [senza] = giriDaLap([{ totalTimerTime: 90, totalDistance: 132.5 }])
    expect(senza.passo_s).toBe(679)
  })

  it('corsa libera: niente tipo né step, i numeri restano', () => {
    const [g] = giriDaLap([{ totalTimerTime: 300.04, totalDistance: 1000, intensity: 'other' }])
    expect(g).toEqual({ n: 1, distanza_m: 1000, tempo_s: 300.04, passo_s: 300, fc: null })
  })

  it('un giro senza tempo si salta e la numerazione non ha buchi', () => {
    const giri = giriDaLap([{ totalTimerTime: 0 }, { totalTimerTime: 'x' }, { totalTimerTime: 60, totalDistance: 0 }])
    expect(giri).toEqual([{ n: 1, distanza_m: 0, tempo_s: 60, passo_s: null, fc: null }])
  })
})

describe('un FIT vero, scritto e riletto con @garmin/fitsdk', () => {
  // Se l'SDK cambia i nomi dei campi (totalTimerTime, intensity…), cade qui e non in produzione.
  it('i giri escono con i nomi che giriDaLap legge', () => {
    const enc = new Encoder()
    const ora = new Date('2026-12-09T11:29:02Z')
    enc.onMesg(Profile.MesgNum.FILE_ID, { type: 'activity', manufacturer: 'garmin', product: 0, timeCreated: ora, serialNumber: 1 })
    for (const l of LAP_09_12.slice(0, 4)) {
      enc.onMesg(Profile.MesgNum.LAP, { timestamp: ora, startTime: ora, ...l })
    }
    const bytes = enc.close()
    const { messages, errors } = new Decoder(Stream.fromByteArray(bytes)).read()
    expect(errors).toEqual([])
    const giri = giriDaLap(messages.lapMesgs)
    expect(giri.map(g => [g.tempo_s, g.distanza_m, g.tipo, g.step])).toEqual([
      [311.2, 1004.3, 'riscaldamento', 0], [278.2, 995.7, 'riscaldamento', 0],
      [90, 142.6, 'recupero', 1], [224.6, 1000, 'corsa', 2],
    ])
    // E la decodifica del server (fitGarmin.ts) dà gli stessi giri.
    expect(decodificaGiri(bytes)).toEqual(giri)
  })

  it('byte che non sono un FIT, o un FIT senza giri: null', () => {
    expect(decodificaGiri(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]))).toBeNull()
    expect(decodificaGiri(new Uint8Array())).toBeNull()
    const enc = new Encoder()
    enc.onMesg(Profile.MesgNum.FILE_ID, { type: 'activity', manufacturer: 'garmin', product: 0, timeCreated: new Date(), serialNumber: 1 })
    expect(decodificaGiri(enc.close())).toBeNull()
  })
})

describe('tieniGiriFit e conGiriFit', () => {
  const fit = [{ n: 1, tempo_s: 223.7 }]
  it('i dettagli dai campioni non cancellano i giri del FIT', () => {
    const nuovi = { versione: 1, parziali: [1], giri: [{ n: 1, tempo_s: 225 }] }
    expect(tieniGiriFit({ giri: fit, giri_fonte: 'fit' }, nuovi)).toEqual({ versione: 1, parziali: [1], giri: fit, giri_fonte: 'fit' })
    expect(tieniGiriFit({ giri: [{ n: 9 }] }, nuovi)).toBe(nuovi)
    expect(tieniGiriFit(null, nuovi)).toBe(nuovi)
  })
  it('il FIT entra sui dettagli che ci sono, o da zero', () => {
    expect(conGiriFit({ versione: 1, parziali: [1], giri: [{ n: 1, tempo_s: 225 }] }, fit))
      .toEqual({ versione: 1, parziali: [1], giri: fit, giri_fonte: 'fit' })
    expect(conGiriFit(undefined, fit)).toEqual({ versione: 1, giri: fit, giri_fonte: 'fit' })
  })
})

describe('leggiFileAttivita', () => {
  let leggiFileAttivita
  it('tiene i FIT con un indirizzo Garmin, scarta il resto', async () => {
    ({ leggiFileAttivita } = await import('../../../supabase/functions/_shared/giriFit.ts'))
    const voce = (extra) => ({ userId: 'u1', summaryId: '25341515278-file', fileType: 'FIT', callbackURL: 'https://apis.garmin.com/wellness-api/rest/activityFile?id=1&token=x', ...extra })
    const corpo = { activityFiles: [
      voce({ activityId: 25341515278 }),
      voce({}),
      voce({ fileType: 'TCX' }),
      voce({ callbackURL: 'https://cattivo.example.com/garmin.com' }),
      voce({ callbackURL: 'http://apis.garmin.com/x' }),
      voce({ callbackURL: 'https://apis.garmin.com.evil.io/x' }),
      voce({ callbackURL: 'https://notgarmin.com/x' }),
      voce({ userId: null }),
      'storta',
    ] }
    expect(leggiFileAttivita(corpo)).toEqual([
      { garminUserId: 'u1', garmin_id: '25341515278', callbackURL: voce({}).callbackURL },
      { garminUserId: 'u1', garmin_id: '25341515278', callbackURL: voce({}).callbackURL },
    ])
    expect(leggiFileAttivita({})).toEqual([])
    expect(leggiFileAttivita(null)).toEqual([])
  })
})
