// Le regole di lettura dei blocchi Hyrox, COPIATE dall'app per le Edge Function
// (che non importano da `src/`):
// - `getNormalizedBlocks`, `parseDuration` da `src/lib/timerSequence.js`
// - `intervalliDi` da `src/lib/stazioniEmom.js`
// Il test di parità `src/lib/__tests__/blocchiHyroxServer.test.js` fallisce se
// una delle due copie cambia senza l'altra. Pura: niente rete, niente Deno.

export type Esercizio = Record<string, unknown>

export type Blocco = {
  id?: unknown
  type: string
  params?: Record<string, unknown>
  exercises?: Esercizio[]
  notes?: unknown
  incremento?: boolean
}

// Migrazione RUNTIME dei workout in formato legacy (sections.warmup/cashIn/
// main/cashOut invece di blocks). ⚠️ CLAUDE.md §5: NON rimuovere questa logica.
export const getNormalizedBlocks = (workout: { sections?: unknown } | null | undefined): Blocco[] => {
  // deno-lint-ignore no-explicit-any
  const s: any = (workout && workout.sections) || {}
  if (s.blocks) return s.blocks

  const blocks: Blocco[] = []
  if (s.warmup) blocks.push({ id: 'w', type: 'WarmUp', params: { duration: s.warmup.duration }, notes: s.warmup.notes })
  if (s.cashIn?.length > 0) blocks.push({ id: 'ci', type: 'Cash In', exercises: s.cashIn })
  if (s.main && s.main.type !== 'Running') {
    blocks.push({
      id: 'm',
      type: s.main.type === 'EMOM' && s.main.params?.on ? 'ON/OFF' : s.main.type,
      params: s.main.params || {},
      exercises: s.main.exercises || [],
    })
  }
  if (s.cashOut?.length > 0) blocks.push({ id: 'co', type: 'Cash Out', exercises: s.cashOut })
  return blocks
}

/** Secondi di una durata scritta a mano: «3:00», «30 sec», «1:30:00», «5» (= minuti). */
export const parseDuration = (val: unknown): number => {
  if (!val) return 0
  const str = String(val).toLowerCase().replace(/[^0-9:.]/g, '').trim()
  if (String(val).toLowerCase().includes('sec')) return parseInt(str, 10) || 0
  const parts = str.split(':')
  if (parts.length === 2) return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10)
  if (parts.length === 3) return parseInt(parts[0], 10) * 3600 + parseInt(parts[1], 10) * 60 + parseInt(parts[2], 10)
  return Math.round((parseFloat(str) || 0) * 60)
}

/** Quanti intervalli può durare al massimo una stazione di un EMOM. */
export const MASSIMO_INTERVALLI = 5

/** Quanti intervalli dura un esercizio di un EMOM: 1 se il campo manca. */
export const intervalliDi = (ex: unknown): number => {
  // deno-lint-ignore no-explicit-any
  const n = parseInt((ex as any)?.intervals, 10)
  return Number.isFinite(n) && n > 1 ? Math.min(n, MASSIMO_INTERVALLI) : 1
}

// ── Da `src/lib/incremento.js` (For Time/AMRAP che aumentano a ogni giro) ──
const pieno = (v: unknown): boolean => v != null && v !== '' && v !== '-'

const campoIncremento = (ex: Esercizio | null | undefined): 'meters' | 'reps' | null => {
  if (pieno(ex?.meters) && /^\d+\s*(?:m|cal)$/.test(String(ex!.meters).trim())) return 'meters'
  if (pieno(ex?.reps) && /^\d+$/.test(String(ex!.reps).trim())) return 'reps'
  return null
}

const aumentoDi = (ex: Esercizio | null | undefined): number => {
  const n = parseInt(String(ex?.aumento ?? '').replace(/\s/g, ''), 10)
  return Number.isFinite(n) ? n : 0
}

/** «+100m ogni giro», «−5 ogni giro», o `''` se l'esercizio resta uguale. */
export const testoAumento = (ex: Esercizio | null | undefined): string => {
  const n = aumentoDi(ex)
  const campo = campoIncremento(ex)
  if (!n || !campo) return ''
  const unita = campo !== 'meters' ? '' : /cal$/.test(String(ex!.meters).trim()) ? ' cal' : 'm'
  return `${n > 0 ? '+' : '−'}${Math.abs(n)}${unita} ogni giro`
}
