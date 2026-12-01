// Il programma che l'orologio ha eseguito, un elemento per ogni passo (quindi
// per ogni giro): le ripetute espanse. Pura, provata da Vitest.
// ⚠️ Non importa compattaCorsa: è compattaCorsa che importa il tipo da qui.

import type { GarminWorkout, GarminWorkoutStep } from './workoutGarmin.ts'

export type PassoProgramma = {
  tipo: 'riscaldamento' | 'corsa' | 'recupero' | 'defaticamento'
  obiettivo: 'passo' | 'zona' | 'libero'
  lento_s?: number
  veloce_s?: number // s/km
  zona?: number
}

const TIPO: Record<string, PassoProgramma['tipo']> = {
  WARMUP: 'riscaldamento',
  ACTIVE: 'corsa',
  INTERVAL: 'corsa',
  RECOVERY: 'recupero',
  COOLDOWN: 'defaticamento',
}

const passoDa = (s: GarminWorkoutStep): PassoProgramma => {
  const p: PassoProgramma = { tipo: TIPO[s.intensity] ?? 'corsa', obiettivo: 'libero' }
  if (s.targetType === 'PACE' && s.targetValueLow && s.targetValueHigh) {
    p.obiettivo = 'passo'
    p.lento_s = Math.round(1000 / s.targetValueLow)
    p.veloce_s = Math.round(1000 / s.targetValueHigh)
  } else if (s.targetType === 'HEART_RATE' && s.targetValue) {
    p.obiettivo = 'zona'
    p.zona = s.targetValue
  }
  return p
}

/** Ogni passo che l'orologio eseguirà, le ripetute spiegate giro per giro. */
export function programmaDaGarmin(w: GarminWorkout): PassoProgramma[] {
  const fuori: PassoProgramma[] = []
  for (const s of w.steps) {
    if (s.type === 'WorkoutRepeatStep') {
      for (let i = 0; i < s.repeatValue; i++) for (const f of s.steps) fuori.push(passoDa(f))
    } else {
      fuori.push(passoDa(s))
    }
  }
  return fuori
}

/** Il programma se ha esattamente `giri` elementi, altrimenti niente: non si abbina a caso. */
export function programmaPerGiri(programma: PassoProgramma[], giri: number): PassoProgramma[] | null {
  return programma.length === giri ? programma : null
}
