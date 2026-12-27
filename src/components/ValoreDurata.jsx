import { testoMinuti } from '../lib/durataLibera'

// Riconosce «26 min», «1 h 55 min», «2 h»: tutto il resto non si tocca.
const E_DURATA = /^\d+ (h|min)\b/

/**
 * Una durata con i numeri grandi e le unità piccole: «26 min», «1 h 55 min».
 * Si passano i `minuti` (uno zero vero è «0 min»), oppure un `valore` già
 * scritto; un numero puro (RPE, blocchi) o una parola passano com'è.
 */
export function ValoreDurata({ minuti, valore, unita = 'text-xs font-semibold tracking-normal text-muted' }) {
  const testo = minuti != null ? testoMinuti(minuti) ?? '0 min' : valore
  if (typeof testo !== 'string' || !E_DURATA.test(testo)) return testo
  return testo.split(/([a-z]+)/).map((pezzo, i) => (i % 2
    ? <span key={i} className={unita}>{pezzo}</span>
    : pezzo))
}
