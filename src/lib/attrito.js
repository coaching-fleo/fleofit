// Statistiche d'uso, i segnali di attrito (spec §5.3): logica PURA, nessun invio.
// ⚠️ Sta nel chunk d'ingresso (lo usa App.jsx per i tocchi e il cambio di rotta):
// `index` ha un limite di 620 KB, quindi qui solo soglie e confronti.
//
// I tocchi ripetuti sono un rilevatore NOSTRO, non il rage click di PostHog (spec
// §8): non legge testo né elementi, solo coordinate e tempi, che non escono mai.

const TOCCHI = 3
const ENTRO_MS = 1000
const RAGGIO_PX = 30

const vicini = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= RAGGIO_PX

/** 3+ tocchi entro 1000 ms, tutti entro 30 px dall'ultimo. Guarda gli ultimi tre. */
export function rilevaTocchiRipetuti(tocchi) {
  if (!Array.isArray(tocchi) || tocchi.length < TOCCHI) return false
  const ultimi = tocchi.slice(-TOCCHI)
  const z = ultimi[TOCCHI - 1]
  return z.t - ultimi[0].t <= ENTRO_MS && ultimi.every(p => vicini(p, z))
}

/**
 * Il rilevatore con la memoria: vero UNA volta per raffica. La raffica finisce con
 * una pausa di più di un secondo o con un tocco lontano dal precedente.
 */
export function creaRilevatoreTocchi() {
  let tocchi = []
  let segnalato = false
  return (tocco) => {
    const prec = tocchi[tocchi.length - 1]
    if (prec && (tocco.t - prec.t > ENTRO_MS || !vicini(tocco, prec))) { tocchi = []; segnalato = false }
    tocchi.push(tocco)
    if (tocchi.length > TOCCHI) tocchi.shift()
    if (segnalato || !rilevaTocchiRipetuti(tocchi)) return false
    segnalato = true
    return true
  }
}

/** Un tocco, non un trascinamento: fra giù e su al massimo 10 px. */
export const eUnTocco = (giu, su) => Math.hypot(su.x - giu.x, su.y - giu.y) <= 10

const entro = (da, a, ms) => Number.isFinite(da) && Number.isFinite(a) && a - da < ms

/** Un foglio chiuso meno di 2 s dopo l'apertura. */
export const chiusoSubito = (apertoAlle, chiusoAlle) => entro(apertoAlle, chiusoAlle, 2000)

/** Una schermata lasciata meno di 3 s dopo esserci entrati. */
export const indietroSubito = (entrato, uscito) => entro(entrato, uscito, 3000)
