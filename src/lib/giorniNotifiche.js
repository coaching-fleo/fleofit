// Il centro notifiche diviso per giorno (21/12/2026, review delle notifiche,
// punto 6): «Oggi», «Ieri», «Prima», e per oggi l'ora relativa («2 ore fa»).
// Prima ogni riga portava la sua data assoluta, e una lista di trenta voci non
// diceva a colpo d'occhio cosa era nuovo. I giorni sono quelli del telefono.
import { format, isSameDay, parseISO, subDays } from 'date-fns'
import { it } from 'date-fns/locale'

const data = (v) => (v instanceof Date ? v : parseISO(String(v ?? '')))

/** 'oggi' | 'ieri' | 'prima' per una data, rispetto ad `adesso`. */
export function giornoDi(quando, adesso = new Date()) {
  const d = data(quando)
  if (isNaN(d.getTime())) return 'prima'
  if (isSameDay(d, adesso)) return 'oggi'
  if (isSameDay(d, subDays(adesso, 1))) return 'ieri'
  return 'prima'
}

export const ETICHETTE_GIORNO = { oggi: 'Oggi', ieri: 'Ieri', prima: 'Prima' }

/**
 * Le notifiche in gruppi, nell'ordine in cui arrivano (la Home le chiede dalla
 * più recente). Un gruppo vuoto non c'è.
 */
export function gruppiPerGiorno(notifiche, adesso = new Date()) {
  const gruppi = []
  for (const n of notifiche ?? []) {
    const giorno = giornoDi(n?.created_at, adesso)
    let g = gruppi.find(x => x.giorno === giorno)
    if (!g) { g = { giorno, etichetta: ETICHETTE_GIORNO[giorno], voci: [] }; gruppi.push(g) }
    g.voci.push(n)
  }
  return gruppi
}

/**
 * L'ora sulla riga. Oggi: «adesso», «5 min fa», «1 ora fa», «3 ore fa».
 * Ieri: solo l'ora, il giorno lo dice l'intestazione. Prima: «4 dic 18:30».
 */
export function oraNotifica(quando, adesso = new Date()) {
  const d = data(quando)
  if (isNaN(d.getTime())) return ''
  const giorno = giornoDi(d, adesso)
  if (giorno === 'oggi') {
    const minuti = Math.floor((adesso.getTime() - d.getTime()) / 60000)
    if (minuti < 1) return 'adesso'
    if (minuti < 60) return `${minuti} min fa`
    const ore = Math.floor(minuti / 60)
    return ore === 1 ? '1 ora fa' : `${ore} ore fa`
  }
  if (giorno === 'ieri') return format(d, 'HH:mm')
  return format(d, 'd MMM HH:mm', { locale: it })
}
