import { tracciaForma } from '../../lib/corsaGarmin'
import { RUNNING, conVelo } from '../../lib/colori'

// La forma del percorso, senza mappa e senza coordinate: punti già ridotti a un
// quadrato 0–1 dal server (`_shared/compattaCorsa.ts`), senza i primi e gli
// ultimi 200 m. Ogni tratto prende il colore della sua fascia di passo: dal
// RUNNING velato (lento) al bianco (veloce).

const MARGINE = 8

// Il RUNNING mescolato al bianco: `t` 0 = RUNNING pieno, 1 = bianco.
function versoBianco(t) {
  const n = parseInt(RUNNING.replace('#', ''), 16)
  const c = (v) => Math.round(v + (255 - v) * t)
  return `rgb(${c((n >> 16) & 255)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`
}

/** Il colore di una fascia di passo, 0 (lenta) … 4 (veloce). */
const coloreFascia = (fascia) => [
  conVelo(RUNNING, 0.35),
  conVelo(RUNNING, 0.7),
  RUNNING,
  versoBianco(0.55),
  versoBianco(1),
][Math.max(0, Math.min(4, Number(fascia) || 0))]

export default function FormaPercorso({ forma, lato = 160 }) {
  const tratti = tracciaForma(forma, lato)
  if (tratti.length === 0) return null
  const punti = forma.punti
  const area = lato - 2 * MARGINE
  const xy = (p) => [MARGINE + p[0] * area, MARGINE + p[1] * area]
  const [x0, y0] = xy(punti[0])
  const [x1, y1] = xy(punti[punti.length - 1])
  return (
    <svg viewBox={`0 0 ${lato} ${lato}`} width={lato} height={lato} role="img" aria-label="Forma del percorso"
      className="block">
      {tratti.map((t, i) => (
        <path key={i} d={t.d} fill="none" stroke={coloreFascia(t.fascia)} strokeWidth="3"
          strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {/* Inizio: un pallino. Fine: un quadratino. */}
      <circle cx={x0} cy={y0} r="4" fill="white" stroke="#1e1e1e" strokeWidth="2" />
      <rect x={x1 - 4} y={y1 - 4} width="8" height="8" rx="1" fill="white" stroke="#1e1e1e" strokeWidth="2" />
    </svg>
  )
}
