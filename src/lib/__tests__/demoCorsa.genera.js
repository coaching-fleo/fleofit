// Il generatore di src/demoCorsa.json: due corse INVENTATE di Sara per
// l'ambiente di prova, ridotte con `compattaCorsa` come fa il webhook.
// Lo usa solo demoCorsa.test.js (che confronta e, con RIGENERA_DEMO_CORSA=1,
// riscrive il JSON). Sta qui, fra i test, perché importa dalle Edge Function:
// l'app non deve mai farlo (porterebbe codice del server nel bundle).
//
// 🔒 Nessun dato vero. I campioni sono calcolati, senza caso (seni e coseni),
// attorno a un punto qualunque; le coordinate non escono da qui: `compattaCorsa`
// le riduce a una forma 0–1 senza i primi e gli ultimi 200 m.
import { compattaCorsa } from '../../../supabase/functions/_shared/compattaCorsa.ts'
import { programmaDaGarmin, programmaPerGiri } from '../../../supabase/functions/_shared/programmaCorsa.ts'
import { corsaVersoGarmin } from '../../../supabase/functions/_shared/workoutGarmin.ts'
import { firmaWorkout } from '../../../supabase/functions/_shared/garminTraining.ts'
import { semi } from '../../demoSemi'

const T0 = 1_700_000_000
const PASSO_T = 2 // secondi fra due campioni
const LAT0 = 44.0
const LON0 = 10.0
const M_PER_GRADO = 111320

const versoGps = ([x, y]) => ({
  lat: LAT0 + y / M_PER_GRADO,
  lon: LON0 + x / (M_PER_GRADO * Math.cos((LAT0 * Math.PI) / 180)),
})

/**
 * Corre le fasi una dopo l'altra. Ogni fase finisce dopo `secondi` o dopo
 * `metri`; con `giro` apre un giro (come il tasto lap o il passo successivo
 * dell'orologio). `luogo(s, inizio)` dà la posizione in metri dopo `s` metri
 * di fase, partendo da `inizio`.
 */
function simula(fasi, quota) {
  const campioni = []
  const giri = []
  let t = 0
  let d = 0
  let fc = 105
  let xy = [0, 0]
  const registra = (v, cad) => {
    const gps = versoGps(xy)
    campioni.push({
      t: T0 + t, d: Math.round(d * 10) / 10, v: Math.round(v * 100) / 100, fc: Math.round(fc),
      alt: Math.round(quota(xy, d) * 10) / 10, cad, lat: gps.lat, lon: gps.lon, timer: t,
    })
  }
  for (const f of fasi) {
    if (f.giro) giri.push(T0 + t)
    const t0 = t
    const d0 = d
    const inizio = xy
    for (;;) {
      if (f.secondi && t - t0 >= f.secondi) break
      if (f.metri && d - d0 >= f.metri) break
      const v = f.v * (1 + 0.03 * Math.sin(t / 23) + 0.015 * Math.sin(t / 7))
      registra(v, f.cad)
      d += v * PASSO_T
      t += PASSO_T
      fc += (f.fc - fc) * 0.06
      xy = f.luogo(d - d0, inizio, d)
    }
  }
  registra(fasi[fasi.length - 1].v, fasi[fasi.length - 1].cad)
  return { campioni, giri }
}

function riepilogo(campioni) {
  const ultimo = campioni[campioni.length - 1]
  const fc = campioni.map(c => c.fc)
  let salita = 0
  for (let i = 1; i < campioni.length; i++) salita += Math.max(0, campioni[i].alt - campioni[i - 1].alt)
  const inMoto = campioni.filter(c => c.v >= 2)
  return {
    durata_s: ultimo.timer,
    distanza_m: Math.round(ultimo.d),
    velocita_media_ms: Math.round((ultimo.d / ultimo.timer) * 100) / 100,
    fc_media: Math.round(fc.reduce((a, b) => a + b, 0) / fc.length),
    fc_max: Math.max(...fc),
    dislivello_m: Math.round(salita),
    cadenza_media: Math.round(inMoto.reduce((a, c) => a + c.cad, 0) / inMoto.length),
  }
}

// ── la corsa a ripetute: casa → parco, sei 800 sul giro del parco, ritorno ──

const ANELLO = 1000 // metri di un giro del parco
const ACCESSO = 1700 // metri da casa al parco
const sulParco = (dAnello) => {
  const a = (2 * Math.PI * dAnello) / ANELLO
  return [180 * Math.cos(a) + 25 * Math.cos(3 * a) - 205, 110 * Math.sin(a) + 15 * Math.sin(2 * a)]
}
const versoIlParco = (s) => {
  const resto = Math.max(0, ACCESSO - Math.min(s, ACCESSO))
  const onda = 30 * Math.sin(s / 120) * (resto / ACCESSO)
  return [-0.6 * resto + 0.8 * onda, -0.8 * resto - 0.6 * onda]
}
const ripetute = () => {
  let dParco = null
  const anello = (_s, _inizio, d) => {
    if (dParco === null) dParco = d
    return sulParco(d - dParco)
  }
  const fuori = (s, [x, y]) => [x + 0.5 * s + 20 * Math.sin(s / 140), y - 0.85 * s]
  const fasi = [{ giro: true, secondi: 600, v: 2.8, fc: 140, cad: 164, luogo: versoIlParco }]
  for (let i = 0; i < 6; i++) {
    fasi.push({ giro: true, metri: 800, v: 1000 / 238, fc: 172 + i, cad: 182, luogo: anello })
    fasi.push({ giro: true, secondi: 120, v: 1.45, fc: 128, cad: 112, luogo: anello })
  }
  fasi.push({ giro: true, secondi: 480, v: 2.7, fc: 136, cad: 162, luogo: fuori })
  return simula(fasi, ([x, y]) => 80 + 4 * Math.sin(x / 90) + 3 * Math.cos(y / 70))
}

// ── la corsa libera: 5 km lungo il fiume, andata e ritorno, giro automatico al km ──

const libera = () => {
  const lungoIlFiume = (s) => {
    const andata = s <= 2500
    const p = andata ? s : 5000 - s
    return [p, 60 * Math.sin(p / 300) + (andata ? 0 : 25)]
  }
  const fasi = []
  for (let k = 0; k < 5; k++) {
    fasi.push({
      giro: true, metri: 1000, v: 2.85 - (k === 2 ? 0.15 : 0), fc: 140 + 3 * k, cad: 166,
      luogo: (s, _inizio, d) => lungoIlFiume(d),
    })
  }
  return simula(fasi, ([x]) => 60 + 18 * Math.sin((Math.PI * Math.min(x, 2500)) / 5000))
}

/** Il contenuto di src/demoCorsa.json. */
export async function generaDemoCorsa() {
  const w = semi().workouts.find(x => x.id === 'w-corsa')
  const allOrologio = corsaVersoGarmin({ title: w.title, sections: w.sections })

  const r = ripetute()
  const dettagliRipetute = compattaCorsa(r.campioni, r.giri)
  const programma = programmaPerGiri(programmaDaGarmin(allOrologio), dettagliRipetute.giri.length)
  if (programma) dettagliRipetute.programma = programma

  const l = libera()
  return {
    ripetute: { ...riepilogo(r.campioni), firma: await firmaWorkout(allOrologio), dettagli: dettagliRipetute },
    libera: { ...riepilogo(l.campioni), dettagli: compattaCorsa(l.campioni, l.giri) },
  }
}
