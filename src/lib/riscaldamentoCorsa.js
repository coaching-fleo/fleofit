// Il riscaldamento della Corsa in tre modi: Corsa, Bike, Pre-run (07/12/2026,
// richiesta dei coach). Spec: docs/superpowers/specs/2026-12-07-riscaldamento-bike-prerun-design.md
//
// ⚠️ Non è un `type` nuovo: la fase resta `type: 'warmup'` e porta `modo`.
// Le app già sugli Store non conoscono tipi nuovi (li mostrerebbero senza
// titolo); così la vedono come «Riscaldamento · 10 min @ Z2».
// `modo` assente = corsa. Un `modo` su un'altra fase si ignora.
//
// La stessa regola, in piccolo, è riscritta in supabase/functions/_shared/workoutGarmin.ts
// (Deno non importa da src/).

export const MODI_RISCALDAMENTO = [
  { id: 'corsa', nome: 'Corsa' },
  { id: 'bike', nome: 'Bike' },
  { id: 'prerun', nome: 'Pre-run' },
]

const MODI_VALIDI = new Set(['bike', 'prerun'])

/** Il modo di una fase: `'corsa'` se non è un riscaldamento o il modo non esiste. */
export const modoRiscaldamento = (step) =>
  (step?.type === 'warmup' && MODI_VALIDI.has(step.modo) ? step.modo : 'corsa')

export const NOMI_FASE = {
  warmup: 'Riscaldamento', run: 'Corsa', recover: 'Recupero', cooldown: 'Defaticamento', repeat: 'Ripetute',
}

/**
 * Gli allunghi (14/12/2026, richiesta del committente): come il riscaldamento
 * in bici, NON sono un `type` nuovo. Sono ripetute (`type: 'repeat'`) con
 * `allunghi: true`: le app già sugli Store le vedono «Ripetute 6× 80m», il
 * timer, Garmin, le scarpe e le statistiche le contano come tutte le ripetute.
 */
export const eAllunghi = (step) => step?.type === 'repeat' && step?.allunghi === true

/** Il nome di una fase: «Riscaldamento · Bike», «Allunghi»; `''` se il tipo è sconosciuto. */
export const nomeFase = (step) => {
  if (eAllunghi(step)) return 'Allunghi'
  const base = NOMI_FASE[step?.type] || ''
  const modo = modoRiscaldamento(step)
  if (!base || modo === 'corsa') return base
  return `${base} · ${MODI_RISCALDAMENTO.find(m => m.id === modo).nome}`
}

/** Bike e pre-run non sono km di corsa (scarpe, medaglie). */
export const contaKm = (step) => modoRiscaldamento(step) === 'corsa'

/** Le zone che la bici accetta: il ritmo in min/km non ha senso. */
export const ZONE_BIKE = ['Libero', 'Z1', 'Z2', 'Z3', 'Z4', 'Z5']

const DURATA_PREDEFINITA = '10 min'
// «10 min», «30 sec», e «7:30» (quello che scrive `leggiWorkout` per i minuti non tondi).
const aTempo = (v) => /\b(min|sec)$|^\d+:\d{2}$/.test(String(v ?? '').trim())

/**
 * La fase con i campi adatti al modo scelto. Bike e pre-run vanno solo a
 * tempo; la bici prende una zona, il pre-run nessun passo. Con `'corsa'` la
 * chiave `modo` sparisce e i numeri restano. Non tocca l'oggetto passato.
 */
export const conModo = (step, modo) => {
  const fuori = { ...step }
  if (modo !== 'bike' && modo !== 'prerun') {
    delete fuori.modo
    return fuori
  }
  fuori.modo = modo
  if (!aTempo(fuori.duration)) fuori.duration = DURATA_PREDEFINITA
  if (modo === 'bike') {
    const zona = ZONE_BIKE.includes(fuori.paceMin) ? fuori.paceMin
      : ZONE_BIKE.includes(fuori.pace) ? fuori.pace : 'Libero'
    Object.assign(fuori, { pace: zona, paceMin: zona, paceMax: '-' })
  } else {
    Object.assign(fuori, { pace: '', paceMin: '', paceMax: '-' })
  }
  return fuori
}
