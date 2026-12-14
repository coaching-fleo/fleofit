import { format } from 'date-fns'
import { rpeDichiarato } from './rpe'
import { categoriaDi } from './categorie'
import { durataWorkout } from './statistiche'
import { kmAllenamento } from './kmScarpe'

// «Il tuo <anno>» e il compleanno in Home atleta (14/12/2026).
// Spec: docs/superpowers/specs/2026-12-14-compleanno-e-anno-design.md
// I testi delle push stanno in supabase/functions/send-reminders/compleanno.ts:
// la soglia deve restare uguale (lo controlla annoAtleta.test.js).

/** Almeno tanti allenamenti completati nell'anno, se no niente resoconto. */
export const MINIMO_ANNO = 5

/** L'anno da raccontare oggi: dal 28/12 al 07/01, quello appena chiuso; fuori, null. */
export function annoDaMostrare(oggi = new Date()) {
  const mese = oggi.getMonth()
  const giorno = oggi.getDate()
  if (mese === 11 && giorno >= 28) return oggi.getFullYear()
  if (mese === 0 && giorno <= 7) return oggi.getFullYear() - 1
  return null
}

/**
 * Il resoconto dell'anno dalle righe di `athlete_workouts` (con `workouts.sections`).
 * Null sotto `MINIMO_ANNO`. Nessun numero inventato: km e RPE sono null se mancano.
 */
export function resocontoAnno(righe = [], anno) {
  const inizio = `${anno}-01-01`
  const fine = `${anno}-12-31`
  const fatti = (righe || []).filter(r => r && r.status === 'completed'
    && r.completed_date >= inizio && r.completed_date <= fine
    && categoriaDi(r.workouts?.sections) !== 'Event')
  if (fatti.length < MINIMO_ANNO) return null

  let minuti = 0
  let km = 0
  const categorie = new Map()
  const mesi = new Array(12).fill(0)
  const rpe = []
  for (const r of fatti) {
    const sections = r.workouts?.sections
    minuti += durataWorkout(sections)
    km += kmAllenamento(sections)?.km ?? 0
    const cat = categoriaDi(sections)
    categorie.set(cat, (categorie.get(cat) ?? 0) + 1)
    mesi[Number(r.completed_date.slice(5, 7)) - 1]++
    const v = rpeDichiarato(r.notes)
    if (v != null) rpe.push(v)
  }

  let categoria = null
  for (const [c, n] of categorie) if (!categoria || n > categorie.get(categoria)) categoria = c
  let mese = 0
  mesi.forEach((n, i) => { if (n > mesi[mese]) mese = i })

  return {
    anno,
    allenamenti: fatti.length,
    minuti: Math.round(minuti),
    km: km > 0 ? Math.round(km * 10) / 10 : null,
    categoria,
    meseMigliore: { mese, quanti: mesi[mese] },
    rpeMedio: rpe.length ? Math.round((rpe.reduce((a, b) => a + b, 0) / rpe.length) * 10) / 10 : null,
  }
}

const bisestile = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0

/** Come `compieOggi` del server, sul giorno del telefono. 29/02 → 28/02 negli anni non bisestili. */
export function compieOggiLocale(birthDate, oggi = new Date()) {
  const m = typeof birthDate === 'string' ? /^\d{4}-(\d{2})-(\d{2})/.exec(birthDate) : null
  if (!m) return false
  const [, mm, gg] = m
  const anno = oggi.getFullYear()
  if (mm === '02' && gg === '29' && !bisestile(anno)) return format(oggi, 'MM-dd') === '02-28'
  return format(oggi, 'MM-dd') === `${mm}-${gg}`
}
