// La Corsa e l'Hyrox di PUSHFIT tradotti nel formato Garmin Training API (v1, POST /workout).
//
// Pura: niente rete, niente import Deno (solo `./ripetute.ts` e `./blocchiHyrox.ts`),
// così si prova con Vitest da `src/lib/__tests__/workoutGarmin.test.js` e
// `hyroxGarmin.test.js`.
// ⚠️ DA VERIFICARE alla prima prova vera: unità m/s per `PACE`, la zona come
// `targetValue` per `HEART_RATE`, il limite di 100 caratteri.
// ⚠️ DA VERIFICARE per l'Hyrox (10/12/2026, il portale non lo documenta in chiaro):
// lo sport `CARDIO_TRAINING`, i passi `OPEN` (tasto giro) in un allenamento cardio,
// il numero massimo di passi, `skipLastRestStep` sui gruppi dei Cash.

import { partiRipetuta } from './ripetute.ts'
import { type Blocco, type Esercizio, getNormalizedBlocks, intervalliDi, parseDuration, testoAumento } from './blocchiHyrox.ts'

export type Intensita = 'WARMUP' | 'ACTIVE' | 'RECOVERY' | 'COOLDOWN' | 'INTERVAL'

export type Durata = {
  durationType: 'TIME' | 'DISTANCE' | 'OPEN'
  durationValue?: number
  durationValueType?: 'METER'
}

export type Obiettivo = {
  targetType: 'PACE' | 'HEART_RATE' | 'OPEN'
  targetValue?: number
  targetValueLow?: number
  targetValueHigh?: number
  testo: string
}

export type GarminWorkoutStep = {
  type: 'WorkoutStep'
  stepOrder: number
  intensity: Intensita
  description?: string
} & Durata & Omit<Obiettivo, 'testo'>

export type GarminRepeatStep = {
  type: 'WorkoutRepeatStep'
  stepOrder: number
  repeatType: 'REPEAT_UNTIL_STEPS_CMPLT'
  repeatValue: number
  skipLastRestStep: boolean
  steps: GarminWorkoutStep[]
}

export type GarminStep = GarminWorkoutStep | GarminRepeatStep

export type GarminWorkout = {
  workoutName: string
  sport: 'RUNNING' | 'CARDIO_TRAINING'
  workoutProvider: 'PUSHFIT'
  workoutSourceId: 'PUSHFIT'
  steps: GarminStep[]
}

const MAX_TESTO = 100
const testo = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim())
const arrotonda = (n: number): number => Math.round(n * 1000) / 1000

/** La durata di un passo («10 min», «400m», «1,5 km», «12:30»). Quel che non si capisce è aperto. */
export function durataGarmin(t: string): Durata {
  const s = testo(t).toLowerCase()
  let m = s.match(/^(\d+(?:[.,]\d+)?)\s*km$/)
  if (m) return { durationType: 'DISTANCE', durationValue: Math.round(parseFloat(m[1].replace(',', '.')) * 1000), durationValueType: 'METER' }
  m = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:m|metri)$/)
  if (m) return { durationType: 'DISTANCE', durationValue: Math.round(parseFloat(m[1].replace(',', '.'))), durationValueType: 'METER' }
  m = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:min|m')$/)
  if (m) return { durationType: 'TIME', durationValue: Math.round(parseFloat(m[1].replace(',', '.')) * 60) }
  m = s.match(/^(\d+)\s*(?:sec|s)$/)
  if (m) return { durationType: 'TIME', durationValue: parseInt(m[1], 10) }
  m = s.match(/^(\d+):(\d{2})$/)
  if (m) return { durationType: 'TIME', durationValue: parseInt(m[1], 10) * 60 + parseInt(m[2], 10) }
  return { durationType: 'OPEN' }
}

/** «5:30 /km» → 330 secondi al km, o null se non è un ritmo. */
function secondiAlKm(t: string): number | null {
  const m = testo(t).match(/^(\d+):(\d{2})/)
  if (!m) return null
  const sec = parseInt(m[1], 10) * 60 + parseInt(m[2], 10)
  return sec > 0 ? sec : null
}

const mmss = (sec: number): string => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
const velocita = (secAlKm: number): number => arrotonda(1000 / secAlKm)

/** L'obiettivo di un passo: ritmo (m/s), zona cardiaca o niente. */
export function obiettivoGarmin(paceMin: string, paceMax: string): Obiettivo {
  const a = testo(paceMin)
  const b = testo(paceMax)
  const primo = a && a !== '-' ? a : ''
  const zona = primo.match(/^Z([1-5])$/i)
  if (zona) return { targetType: 'HEART_RATE', targetValue: parseInt(zona[1], 10), testo: `Z${zona[1]}` }
  const s1 = secondiAlKm(primo)
  if (s1 === null) return { targetType: 'OPEN', testo: primo }
  const s2 = b && b !== '-' ? secondiAlKm(b) : null
  if (s2 === null) {
    return {
      targetType: 'PACE',
      targetValueLow: velocita(s1 + 5),
      targetValueHigh: velocita(Math.max(1, s1 - 5)),
      testo: `${mmss(s1)} /km`,
    }
  }
  const lento = Math.max(s1, s2)
  const veloce = Math.min(s1, s2)
  return {
    targetType: 'PACE',
    targetValueLow: velocita(lento),
    targetValueHigh: velocita(veloce),
    testo: `${mmss(s1)}–${mmss(s2)} /km`,
  }
}

type Sorgente = { duration?: unknown; pace?: unknown; paceMin?: unknown; paceMax?: unknown; notes?: unknown }

// Il riscaldamento in bici o pre-run (07/12/2026): stessa regola di
// src/lib/riscaldamentoCorsa.js (Deno non importa da src/) — `modo` vale solo su `warmup`.
const NOME_MODO: Record<string, string> = { bike: 'Bike', prerun: 'Pre-run' }
const nomeModo = (s: Record<string, unknown>): string =>
  (s.type === 'warmup' && typeof s.modo === 'string' && NOME_MODO[s.modo]) || ''

function passoSemplice(s: Sorgente, intensity: Intensita, stepOrder: number, modo = ''): GarminWorkoutStep {
  const { testo: etichetta, ...obiettivo } = obiettivoGarmin(testo(s.paceMin) || testo(s.pace), testo(s.paceMax))
  const note = testo(s.notes)
  const description = [modo, etichetta, note].filter(Boolean).join(' · ').slice(0, MAX_TESTO)
  return {
    type: 'WorkoutStep',
    stepOrder,
    intensity,
    ...(description ? { description } : {}),
    ...durataGarmin(testo(s.duration)),
    ...obiettivo,
  }
}

const INTENSITA_PASSO: Record<string, Intensita> = {
  warmup: 'WARMUP', run: 'ACTIVE', recover: 'RECOVERY', cooldown: 'COOLDOWN',
}

/** La Corsa di un workout nel formato Garmin; `null` se `category` non è `Running` (anche se manca) o non ha passi traducibili. */
export function corsaVersoGarmin(w: { title: string; sections: unknown }): GarminWorkout | null {
  const sezioni = (w && w.sections && typeof w.sections === 'object' ? w.sections : {}) as Record<string, unknown>
  if (sezioni.category !== 'Running') return null
  if (!Array.isArray(sezioni.steps)) return null

  let ordine = 0
  const steps: GarminStep[] = []
  for (const raw of sezioni.steps) {
    if (!raw || typeof raw !== 'object') continue
    const s = raw as Record<string, unknown>
    if (s.type === 'repeat') {
      const parti = partiRipetuta(s)
      if (parti.length === 0) continue // una ripetuta vuota farebbe rifiutare il workout
      const passoRipetuta = ++ordine
      const figli = parti.map((p) =>
        passoSemplice(p, p.tipo === 'recover' ? 'RECOVERY' : 'INTERVAL', ++ordine))
      const giri = parseInt(testo(s.rounds), 10)
      steps.push({
        type: 'WorkoutRepeatStep',
        stepOrder: passoRipetuta,
        repeatType: 'REPEAT_UNTIL_STEPS_CMPLT',
        repeatValue: giri >= 1 ? giri : 1,
        skipLastRestStep: false,
        steps: figli,
      })
    } else if (typeof s.type === 'string' && INTENSITA_PASSO[s.type]) {
      steps.push(passoSemplice(s, INTENSITA_PASSO[s.type], ++ordine, nomeModo(s)))
    }
  }
  if (steps.length === 0) return null
  return {
    workoutName: testo(w.title).slice(0, MAX_TESTO),
    sport: 'RUNNING',
    workoutProvider: 'PUSHFIT',
    workoutSourceId: 'PUSHFIT',
    steps,
  }
}

// ── Hyrox: il «cronometro guidato» (spec 2026-12-10-garmin-hyrox-design.md §5) ──
// L'orologio scandisce i tempi e mostra il testo di ogni passo; le ripetizioni
// le conta l'atleta. Mai passi a distanza: al chiuso un ergometro o una slitta
// non danno metri all'orologio, e il passo non finirebbe più.

const pienoTesto = (v: unknown): string => {
  const t = testo(v)
  return t === '-' ? '' : t
}

/** «15 Wall Balls 9 kg», «500m SkiErg 2:00 /500m», «Max Burpees»; in coda le note dell'esercizio. */
export function testoEsercizio(ex: Esercizio, conAumento = false): string {
  const nome = pienoTesto(ex?.name)
  if (nome === 'Rest') return ['Rest', pienoTesto(ex?.meters)].filter(Boolean).join(' ')
  // Senza nome un «10» da solo non dice niente: resta solo la nota, se c'è.
  if (!nome) return pienoTesto(ex?.notes)
  const quanti = pienoTesto(ex?.reps) || pienoTesto(ex?.meters)
  const kg = pienoTesto(ex?.kg)
  const peso = kg && parseFloat(kg.replace(',', '.')) !== 0 ? (/kg/i.test(kg) ? kg : `${kg} kg`) : ''
  const aumento = conAumento ? testoAumento(ex) : ''
  return [quanti, nome, peso, pienoTesto(ex?.ergoPace), pienoTesto(ex?.speed), aumento, pienoTesto(ex?.notes)]
    .filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
}

const taglia = (t: string, massimo = MAX_TESTO): string => (t.length > massimo ? `${t.slice(0, massimo - 1)}…` : t)

/**
 * Chiude il testo di un passo Hyrox con un a capo. Sull'orologio, allo scadere del
 * «successivo», Garmin attacca «Vai» al testo senza spazio («BurpeesVai», prova
 * dell'11/12/2026): con l'a capo «Vai» dovrebbe andare sulla riga sotto. Il punto,
 * provato prima, non piaceva e non bastava. Si taglia a 99 perché l'a capo stia nei 100.
 */
const chiudi = (t: string): string => (t ? `${taglia(t, MAX_TESTO - 1)}\n` : t)

/** Il tipo di un workout come lo deduce l'app (WorkoutDetail, timerSequence). */
export function categoriaGarmin(sections: unknown): 'Running' | 'Hyrox' | null {
  // deno-lint-ignore no-explicit-any
  const s: any = sections && typeof sections === 'object' ? sections : {}
  const raw = s.category || (s.main?.type === 'Running' || s.steps ? 'Running' : 'Hyrox')
  const autonomo = s.isAutonomous === true || raw === 'Autonomo'
  if (raw === 'Event' || s.isEvent === true || raw === 'Custom' || autonomo) return null
  return raw === 'Running' || raw === 'Hyrox' ? raw : null
}

const interoPositivo = (v: unknown, ripiego: number): number => {
  const n = parseInt(String(v ?? ''), 10)
  return Number.isFinite(n) && n > 0 ? n : ripiego
}

/** Un passo: `secondi` > 0 a tempo, `null` aperto (tasto giro). */
type Passo = { intensity: Intensita; secondi: number | null; testo?: string }

/** L'esercizio «Rest» (la durata sta in `meters`, come in `durataEsercizio`): un recupero a tempo, aperto se illeggibile. */
const riposo = (e: Esercizio): Passo => {
  const sec = parseDuration(e.meters)
  return { intensity: 'RECOVERY', secondi: sec > 0 ? sec : null, testo: testoEsercizio(e) }
}

function hyroxPassi(b: Blocco): { giri: number; passi: Passo[]; saltaUltimo?: boolean }[] {
  const p = (b.params || {}) as Record<string, unknown>
  const esercizi = (Array.isArray(b.exercises) ? b.exercises : []).filter((e) => e && typeof e === 'object')
  const elenco = (conAumento = false) => esercizi.map((e) => testoEsercizio(e, conAumento)).filter(Boolean).join(', ')
  const nota = pienoTesto(b.notes)
  const conTesto = (...parti: string[]) => parti.filter(Boolean).join(' · ')
  const aumenta = b.incremento === true

  switch (b.type) {
    case 'WarmUp':
    case 'Rest': {
      const sec = parseDuration(p.duration || '3:00')
      if (sec <= 0) return []
      return [{ giri: 1, passi: [{ intensity: b.type === 'WarmUp' ? 'WARMUP' : 'RECOVERY', secondi: sec, testo: b.type === 'WarmUp' ? conTesto(elenco(), nota) : '' }] }]
    }
    case 'AMRAP': {
      const sec = parseDuration(p.duration || '10:00')
      if (sec <= 0) return []
      return [{ giri: 1, passi: [{ intensity: 'ACTIVE', secondi: sec, testo: conTesto('AMRAP', elenco(aumenta), nota) }] }]
    }
    case 'For Time': {
      const cap = parseDuration(p.timecap)
      if (cap > 0) return [{ giri: 1, passi: [{ intensity: 'ACTIVE', secondi: cap, testo: conTesto('For Time', elenco(aumenta), nota) }] }]
      if (esercizi.length === 0) return []
      const giri = interoPositivo(p.rounds, 1)
      return [{ giri: 1, passi: [{ intensity: 'ACTIVE', secondi: null, testo: conTesto(`For Time · ${giri} giri`, elenco(), nota) }] }]
    }
    case 'EMOM': {
      const intervallo = parseDuration(p.interval || '1:00')
      const round = interoPositivo(p.rounds, 10)
      if (intervallo <= 0) return []
      if (esercizi.length === 0) return [{ giri: 1, passi: [{ intensity: 'INTERVAL', secondi: intervallo * round }] }]
      const stazioni: Passo[] = esercizi.map((e) => ({ intensity: 'INTERVAL', secondi: intervallo * intervalliDi(e), testo: testoEsercizio(e) }))
      const giro = esercizi.reduce((t, e) => t + intervalliDi(e), 0)
      const interi = Math.floor(round / giro)
      const gruppi: { giri: number; passi: Passo[] }[] = []
      if (interi > 0) gruppi.push({ giri: interi, passi: stazioni })
      let avanzo = round - interi * giro
      const resto: Passo[] = []
      for (let i = 0; avanzo > 0; i++) {
        const n = Math.min(intervalliDi(esercizi[i]), avanzo)
        resto.push({ ...stazioni[i], secondi: intervallo * n })
        avanzo -= n
      }
      if (resto.length) gruppi.push({ giri: 1, passi: resto })
      return gruppi
    }
    case 'ON/OFF': {
      const on = parseDuration(p.on || '1:00')
      const off = parseDuration(p.off || '1:00')
      const giri = interoPositivo(p.rounds, 10)
      const lavori = esercizi.length ? esercizi.map((e) => testoEsercizio(e)) : ['']
      const passi: Passo[] = []
      for (const t of lavori) {
        if (on > 0) passi.push({ intensity: 'INTERVAL', secondi: on, testo: t })
        if (off > 0) passi.push({ intensity: 'RECOVERY', secondi: off })
      }
      return passi.length ? [{ giri, passi }] : []
    }
    case 'Interval': {
      const passi: Passo[] = esercizi.map((e) => {
        if (pienoTesto(e.name) === 'Rest') return riposo(e)
        const sec = pienoTesto(e.exTime) ? parseDuration(e.exTime) : 0
        return { intensity: 'INTERVAL' as Intensita, secondi: sec > 0 ? sec : null, testo: testoEsercizio(e) }
      })
      return passi.length ? [{ giri: interoPositivo(p.rounds, 1), passi }] : []
    }
    case 'Cash In':
    case 'Cash Out': {
      if (esercizi.length === 0) return []
      const giri = interoPositivo(p.rounds, 1)
      const passi: Passo[] = esercizi.map((e) => (pienoTesto(e.name) === 'Rest'
        ? riposo(e)
        : { intensity: 'ACTIVE', secondi: null, testo: testoEsercizio(e) }))
      const pausa = giri > 1 ? parseDuration(p.rest) : 0
      if (pausa > 0) passi.push({ intensity: 'RECOVERY', secondi: pausa })
      return [{ giri, passi, saltaUltimo: pausa > 0 }]
    }
    default:
      return []
  }
}

/** L'Hyrox di un workout nel formato Garmin; `null` se non ha passi. Non guarda la categoria. */
export function hyroxVersoGarmin(w: { title: string; sections: unknown }): GarminWorkout | null {
  let ordine = 0
  const passo = (p: Passo): GarminWorkoutStep => {
    const description = chiudi(testo(p.testo))
    return {
      type: 'WorkoutStep',
      stepOrder: ++ordine,
      intensity: p.intensity,
      ...(description ? { description } : {}),
      ...(p.secondi && p.secondi > 0 ? { durationType: 'TIME' as const, durationValue: p.secondi } : { durationType: 'OPEN' as const }),
      targetType: 'OPEN',
    }
  }
  const steps: GarminStep[] = []
  // Un `blocks` che non è una lista (dato rovinato) non deve far fallire l'invio con un'eccezione.
  const blocchi = getNormalizedBlocks(w as { sections?: unknown })
  if (!Array.isArray(blocchi)) return null
  for (const b of blocchi) {
    if (!b || typeof b !== 'object') continue
    for (const g of hyroxPassi(b)) {
      if (g.giri > 1) {
        const stepOrder = ++ordine
        steps.push({
          type: 'WorkoutRepeatStep',
          stepOrder,
          repeatType: 'REPEAT_UNTIL_STEPS_CMPLT',
          repeatValue: g.giri,
          skipLastRestStep: !!g.saltaUltimo,
          steps: g.passi.map(passo),
        })
      } else {
        steps.push(...g.passi.map(passo))
      }
    }
  }
  if (steps.length === 0) return null
  return {
    workoutName: testo(w.title).slice(0, MAX_TESTO),
    sport: 'CARDIO_TRAINING',
    workoutProvider: 'PUSHFIT',
    workoutSourceId: 'PUSHFIT',
    steps,
  }
}

/**
 * Il workout da mandare all'orologio, o `null`. La Corsa passa da
 * `corsaVersoGarmin` com'è sempre stata (la firma delle Corse già inviate non
 * cambia); l'Hyrox solo se `opzioni.hyrox` (accensione per gradi, §6 della spec).
 */
export function workoutVersoGarmin(w: { title: string; sections: unknown }, opzioni: { hyrox: boolean }): GarminWorkout | null {
  // deno-lint-ignore no-explicit-any
  const s: any = w && w.sections && typeof w.sections === 'object' ? w.sections : {}
  if (s.category === 'Running') return corsaVersoGarmin(w)
  if (opzioni.hyrox && categoriaGarmin(w?.sections) === 'Hyrox') return hyroxVersoGarmin(w)
  return null
}
