import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { rpeDichiarato } from './rpe'
import { categoriaDi } from './categorie'
import { durataWorkout } from './statistiche'
import { kmAllenamento } from './kmScarpe'

// «Il tuo <anno>» e il compleanno in Home atleta (14/12/2026).
// Spec: docs/superpowers/specs/2026-12-14-compleanno-e-anno-design.md
// I testi delle push stanno in supabase/functions/send-reminders/compleanno.ts:
// la soglia deve restare uguale (lo controlla annoAtleta.test.js).

/** La chiave del dispositivo: l'ultimo anno per cui la card è stata chiusa con la X. */
export const chiaveAnnoVisto = (uid) => `pushfit_anno_visto_${uid}`

/** Un numero all'italiana, con il punto delle migliaia anche a quattro cifre (1.200). */
export const numeroAnno = (n) => {
  const [intero, decimali] = String(Math.round(n * 10) / 10).split('.')
  return intero.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (decimali ? `,${decimali}` : '')
}

/** «48 ore», o i minuti sotto l'ora. */
export const testoTempo = (minuti) => (minuti >= 60
  ? `${numeroAnno(Math.round(minuti / 60))} ${Math.round(minuti / 60) === 1 ? 'ora' : 'ore'}`
  : `${minuti} minuti`)

const NOMI_CATEGORIA = { Hyrox: 'Hyrox', Running: 'Corsa', Gym: 'Gym', Custom: 'Allenamento libero' }
/** Il nome da mostrare della categoria più fatta, o null. */
export const nomeCategoria = (c) => NOMI_CATEGORIA[c] ?? null

/** Le celle della grafica: solo i numeri che esistono (mai uno zero, mai un dato inventato). */
export function celleAnno(r) {
  const [valore, ...resto] = testoTempo(r.minuti).split(' ')
  const celle = [
    { valore: numeroAnno(r.allenamenti), etichetta: 'allenamenti' },
    { valore, etichetta: resto.join(' ') },
  ]
  if (r.km != null) celle.push({ valore: numeroAnno(r.km), etichetta: 'km di corsa' })
  if (r.rpeMedio != null) celle.push({ valore: numeroAnno(r.rpeMedio), etichetta: 'RPE medio' })
  return celle
}

/** Almeno tanti allenamenti completati nell'anno, se no niente resoconto. */
export const MINIMO_ANNO = 5

/** L'anno da raccontare oggi: dal 21/12 al 07/01 (dal 21/12/2026, prima 28/12), quello appena chiuso; fuori, null. */
export function annoDaMostrare(oggi = new Date()) {
  const mese = oggi.getMonth()
  const giorno = oggi.getDate()
  if (mese === 11 && giorno >= 21) return oggi.getFullYear()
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
  const settimane = new Array(53).fill(0)
  const primo = Date.UTC(anno, 0, 1)
  const rpe = []
  for (const r of fatti) {
    const sections = r.workouts?.sections
    minuti += durataWorkout(sections)
    km += kmAllenamento(sections)?.km ?? 0
    const cat = categoriaDi(sections)
    categorie.set(cat, (categorie.get(cat) ?? 0) + 1)
    mesi[Number(r.completed_date.slice(5, 7)) - 1]++
    const [a, m, g] = r.completed_date.slice(0, 10).split('-').map(Number)
    settimane[Math.min(52, Math.floor((Date.UTC(a, m - 1, g) - primo) / 864e5 / 7))]++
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
    mesi,
    settimane,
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

/** Il nome del mese, minuscolo («marzo»). */
export const nomeMese = (anno, m) => format(new Date(anno, m, 1), 'MMMM', { locale: it })

/** Le pagine dei fatti, nell'ordine; quelle senza dato non ci sono (mai uno zero). */
export function pagineAnno(r) {
  const [ore, ...unita] = testoTempo(r.minuti).split(' ')
  const pagine = [
    { sopra: `Nel ${r.anno} hai fatto`, grande: numeroAnno(r.allenamenti), sotto: 'allenamenti', tipo: 'allenamenti' },
    { sopra: 'Hai lavorato per', grande: ore, sotto: unita.join(' '), tipo: 'ore' },
    { sopra: 'Il tuo mese migliore', grande: nomeMese(r.anno, r.meseMigliore.mese), sotto: `${r.meseMigliore.quanti} allenamenti`, parola: true, tipo: 'mese' },
  ]
  if (r.km != null) pagine.push({ sopra: 'Hai corso', grande: numeroAnno(r.km), sotto: 'chilometri', tipo: 'km' })
  if (nomeCategoria(r.categoria)) pagine.push({ sopra: 'Quello che hai fatto di più', grande: nomeCategoria(r.categoria), sotto: '', parola: true, tipo: 'categoria' })
  return pagine
}

