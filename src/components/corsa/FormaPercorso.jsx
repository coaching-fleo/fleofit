import { tracciaForma } from '../../lib/corsaGarmin'
import { BRAND, conVelo } from '../../lib/colori'

// La forma del percorso, senza mappa e senza coordinate: punti già ridotti a un
// quadrato 0–1 dal server (`_shared/compattaCorsa.ts`), senza i primi e gli
// ultimi 200 m. Ogni tratto prende il colore della sua fascia di passo: dal
// giallo PUSHFIT velato (lento) al giallo chiaro (veloce). Dal 09/12/2026: prima azzurro.

const MARGINE = 8

/** Il colore di una fascia di passo, 0 (lenta) … 4 (veloce): dal giallo spento al giallo pieno. */
const coloreFascia = (fascia) => [
  conVelo(BRAND, 0.22),
  conVelo(BRAND, 0.45),
  conVelo(BRAND, 0.7),
  BRAND,
  '#fff6c8',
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
