import { formattaPasso, serieDisegnabile } from '../../lib/corsaGarmin'
import { BRAND, CUSTOM, EVENTO, conVelo } from '../../lib/colori'

// Il grafico della corsa lungo i km: passo (BRAND, il giallo PUSHFIT), FC (CUSTOM, sovrapposta)
// e altitudine (area sotto). Dal 09/12/2026 giallo e magenta, non più l'azzurro
// della corsa (variante A scelta dal committente: «così è uguale a Garmin Connect»). SVG a mano come `grafici/Linea.jsx`.
//
// ⚠️ Il passo ha l'asse ROVESCIATO: più veloce = più in alto, come lo legge un
// runner. ⚠️ Un `null` nella serie INTERROMPE la linea: una sosta disegnata a
// zero sarebbe un crollo che non è successo.

const L = 600, A = 200, M = { su: 12, giu: 26, sx: 40, dx: 12 }
const H = A - M.su - M.giu

const valido = (v) => Number.isFinite(v)

// I tratti continui fra i valori presenti, come coppie [x, y].
function tratti(km, valori, y) {
  const out = []
  let corrente = []
  valori.forEach((v, i) => {
    if (!valido(v) || !valido(km[i])) { if (corrente.length) out.push(corrente); corrente = [] }
    else corrente.push([km[i], y(v)])
  })
  if (corrente.length) out.push(corrente)
  return out.filter(t => t.length > 1)
}

const kmTesto = (k) => `${String(Math.round(k * 10) / 10).replace('.', ',')} km`

export default function GraficoCorsa({ serie, mostra = ['passo', 'fc', 'alt'] }) {
  // ⚠️ La stessa domanda che si fa chi incornicia il grafico (il recap): se
  // qui si torna `null`, là il riquadro non deve esserci.
  if (!serieDisegnabile(serie, mostra)) return null
  const km = serie.km
  const kmValidi = km.filter(valido)
  const kmMin = Math.min(...kmValidi)
  const kmMax = Math.max(...kmValidi)
  const x = (k) => M.sx + ((k - kmMin) / (kmMax - kmMin)) * (L - M.sx - M.dx)

  const serieDi = (chiave) => (mostra.includes(chiave) && Array.isArray(serie[chiave === 'passo' ? 'passo_s' : chiave])
    ? serie[chiave === 'passo' ? 'passo_s' : chiave] : [])
  const scala = (valori) => {
    const v = valori.filter(valido)
    if (v.length === 0) return null
    const min = Math.min(...v), max = Math.max(...v)
    return { min, max, ampiezza: max - min || 1 }
  }

  const passi = serieDi('passo').map(v => (valido(v) && v > 0 ? v : null))
  const fc = serieDi('fc').map(v => (valido(v) && v > 0 ? v : null))
  const alt = serieDi('alt')
  const sPasso = scala(passi), sFc = scala(fc), sAlt = scala(alt)
  if (!sPasso && !sFc && !sAlt) return null

  // Passo: il più veloce (meno secondi) in alto.
  const yPasso = (v) => M.su + ((v - sPasso.min) / sPasso.ampiezza) * H
  const yFc = (v) => M.su + (1 - (v - sFc.min) / sFc.ampiezza) * H
  // Altitudine: nel terzo basso, come un fondale.
  const fondo = M.su + H
  const yAlt = (v) => fondo - (0.08 + 0.27 * (v - sAlt.min) / sAlt.ampiezza) * H

  const linea = (t) => `M${t.map(([k, v]) => `${x(k)},${v}`).join('L')}`
  const areaDi = (t) => `${linea(t)}L${x(t[t.length - 1][0])},${fondo}L${x(t[0][0])},${fondo}Z`

  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${L} ${A}`} className="w-full h-auto" role="img" aria-label="Grafico della corsa">
        {sAlt && tratti(km, alt, yAlt).map((t, i) => (
          <path key={`a${i}`} data-linea="alt" d={areaDi(t)} fill={conVelo(EVENTO, 0.07)} stroke="none" />
        ))}
        <line x1={M.sx} x2={L - M.dx} y1={fondo} y2={fondo} stroke="#2a2a2a" strokeWidth="1" />
        {sPasso && (
          <>
            <text x={M.sx - 6} y={M.su + 4} textAnchor="end" fontSize="12" fill="#6b7280">{formattaPasso(sPasso.min)}</text>
            <text x={M.sx - 6} y={fondo} textAnchor="end" fontSize="12" fill="#6b7280">{formattaPasso(sPasso.max)}</text>
          </>
        )}
        {sFc && tratti(km, fc, yFc).map((t, i) => (
          <path key={`f${i}`} data-linea="fc" d={linea(t)} fill="none" stroke={CUSTOM} strokeOpacity=".85"
            strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {sPasso && tratti(km, passi, yPasso).map((t, i) => (
          <path key={`p${i}`} data-linea="passo" d={linea(t)} fill="none" stroke={BRAND}
            strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {[kmMin, (kmMin + kmMax) / 2, kmMax].map((k, i) => (
          <text key={i} x={x(k)} y={A - 8} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
            fontSize="12" fill="#6b7280">{kmTesto(k)}</text>
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-400">
        {sPasso && <span className="flex items-center gap-1.5"><i aria-hidden="true" className="w-3 h-[3px] rounded-full" style={{ background: BRAND }} />Passo (più in alto = più veloce)</span>}
        {sFc && <span className="flex items-center gap-1.5"><i aria-hidden="true" className="w-3 h-[2px] rounded-full" style={{ background: CUSTOM }} />FC</span>}
        {sAlt && <span className="flex items-center gap-1.5"><i aria-hidden="true" className="w-3 h-2 rounded-sm bg-white/[.12]" />Altitudine</span>}
      </figcaption>
    </figure>
  )
}
