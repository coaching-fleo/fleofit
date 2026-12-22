// L'analisi della corsa nel Report: colori delle zone e come si scrivono i
// numeri. Solo presentazione: i calcoli stanno in `src/lib/analisiCorsa.js`.
// Un dato che manca diventa «—», mai uno zero.

/** Z1..Z5: grigio, azzurro Running, verde, arancione, rosso (spec, Global Constraints). */
export const COLORI_ZONE = ['#6b7280', '#0094C6', '#22c55e', '#f97316', '#ef4444']
export const NOMI_ZONE = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5']
/** Una settimana di corse senza FC: i km ci sono, la zona no. */
export const SENZA_ZONA = '#3a3a3c'

const valido = (n) => typeof n === 'number' && Number.isFinite(n)
const virgola = (n) => String(n).replace('.', ',')

/** «42,5 km» sotto i cento, «128 km» sopra. */
export function testoKm(km) {
  if (!valido(km)) return '—'
  return km < 100 ? `${virgola(Math.round(km * 10) / 10)} km` : `${Math.round(km)} km`
}

/** «12 h 05», «45 min». */
export function testoOre(ore) {
  if (!valido(ore)) return '—'
  const minuti = Math.round(ore * 60)
  if (minuti < 60) return `${minuti} min`
  return `${Math.floor(minuti / 60)} h ${String(minuti % 60).padStart(2, '0')}`
}

/** «5:07 /km» da secondi al km. */
export function testoPasso(s) {
  if (!valido(s) || s <= 0) return '—'
  const sec = Math.round(s)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} /km`
}

/** Un tempo di gara: «4:12», «21:40», «1:38:05». */
export function testoTempo(s) {
  if (!valido(s) || s <= 0) return '—'
  const sec = Math.round(s)
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const r = String(sec % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}

/** «35%» da una frazione. */
export const testoQuota = (f) => (valido(f) ? `${Math.round(f * 100)}%` : '—')

/** «del » o «dell'» davanti a `testoQuota(f)`, per chi ascolta: «in aumento dell'8%». */
export const delQuota = (f) => (/^(1|8|11|8\d)$/.test(String(Math.round(f * 100))) ? "dell'" : 'del ')

/** «dal 12 dicembre», «dall'8 gennaio». */
export const dalGiorno = (giorno) => `${/^(8|11) /.test(giorno) ? "dall'" : 'dal '}${giorno}`

/** I battiti di ogni zona, come li conta `zonaDi`: «sotto 144», «144–152», «da 169». `null` senza soglie. */
export function limitiBattito(soglie) {
  const [r, quote] = valido(soglie?.fcSoglia) ? [soglie.fcSoglia, [85, 90, 95, 100]]
    : valido(soglie?.fcMax) ? [soglie.fcMax, [60, 70, 80, 90]] : [null]
  if (!r) return null
  const l = quote.map(q => Math.ceil((r * q) / 100))
  return [`sotto ${l[0]}`, `${l[0]}–${l[1] - 1}`, `${l[1]}–${l[2] - 1}`, `${l[2]}–${l[3] - 1}`, `da ${l[3]}`]
}
