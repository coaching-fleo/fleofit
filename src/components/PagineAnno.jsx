// «Il tuo <anno>» a pagine (scelta del committente, 14/12/2026: proposta C1
// «disegnata dai dati», animata come la C3, su un gradiente leggero).
// Ogni pagina ha una figura costruita con i numeri veri; quando la pagina entra
// figura e numero crescono insieme da zero. L'ultima pagina, la frase dell'anno,
// è quella che si salva o si condivide, ed è ferma. Il logo PUSHFIT sta in OGNI
// pagina (richiesta esplicita).
//
// ⚠️ Tutto in `style` inline, come GraficaStoria: html-to-image clona il nodo
// e una variabile CSS lì dentro non si risolve.
import { useEffect, useState } from 'react'
import { BRAND } from '../lib/colori'
import { numeroAnno, testoTempo, nomeMese } from '../lib/annoAtleta'
import Logo from './Logo'

export const LARGHEZZA = 360
export const ALTEZZA = 640
const FONT = 'Inter, system-ui, sans-serif'
const SPENTO = '#2c2c30'
const INIZIALI = 'GFMAMGLASOND'
const COLORE_CAT = { Hyrox: BRAND, Running: '#0094C6', Gym: '#14B8A6', Custom: '#D11149' }
const DURATA = 1100

const fondo = {
  width: LARGHEZZA, height: ALTEZZA, color: '#fff', boxSizing: 'border-box',
  background: 'radial-gradient(120% 70% at 50% 18%, rgba(241,197,23,.11), rgba(241,197,23,0) 62%), linear-gradient(180deg, #121212 0%, #0B0B0B 70%)',
  fontFamily: FONT, overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column',
}

/** Da 0 a 1 in poco più di un secondo, rallentando alla fine. Fermo a 1 se `fermo` o con «Riduci movimento». */
function useAvanzamento(fermo, durata = DURATA) {
  const statico = fermo || typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches
  const [k, setK] = useState(statico ? 1 : 0)
  useEffect(() => {
    if (statico) return
    let f
    const t0 = performance.now()
    const passo = (t) => {
      const x = Math.min(1, (t - t0) / durata)
      setK(1 - (1 - x) ** 3)
      if (x < 1) f = requestAnimationFrame(passo)
    }
    f = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(f)
  }, [statico, durata])
  return k
}

/** Il numero mentre conta: solo gli interi contano, il resto (476,8 · «marzo») compare intero. */
function numeroAMeta(testo, k) {
  if (k >= 1 || !/^[\d.]+$/.test(testo)) return testo
  return numeroAnno(Math.round(Number(testo.replace(/\./g, '')) * k))
}

function Figura({ tipo, r, k }) {
  const mesi = r.mesi || new Array(12).fill(0)
  const max = Math.max(1, ...mesi)
  if (tipo === 'allenamenti') {
    // 53 barre, una per settimana dell'anno: alte quanto ti sei allenato quella
    // settimana (scelta del committente fra tre, al posto dei pallini). Crescono
    // da gennaio a dicembre mentre il numero conta.
    const sett = r.settimane || []
    const mx = Math.max(1, ...sett)
    return (
      <div style={{ width: 290 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 170 }}>
          {sett.map((v, i) => {
            const cresce = Math.max(0, Math.min(1, k * 1.6 - (i / sett.length) * 0.6))
            return <div key={i} style={{ flex: 1, height: v ? Math.max(4, 165 * (v / mx) * cresce) : 4, borderRadius: 2,
              background: v ? BRAND : SPENTO, opacity: v ? 0.45 + 0.55 * v / mx : 1 }} />
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 10, fontWeight: 800, color: '#55595f' }}>
          <span>gennaio</span><span>dicembre</span>
        </div>
      </div>
    )
  }
  if (tipo === 'ore') {
    const R = 92, C = 2 * Math.PI * R
    return (
      <svg width="230" height="230" viewBox="0 0 230 230">
        {mesi.map((m, i) => {
          const pieno = Math.max(0, Math.min(1, k * 12 - i))
          return (
            <circle key={i} cx="115" cy="115" r={R} fill="none" stroke={pieno > 0 ? BRAND : SPENTO} strokeWidth={10 + 22 * (m / max)}
              strokeOpacity={pieno > 0 ? 0.25 + 0.75 * (m / max) : 1} strokeDasharray={`${Math.max(0.01, (C / 12 - 4) * (pieno || 1))} ${C}`}
              strokeDashoffset={-(C / 12) * i} transform="rotate(-90 115 115)" />
          )
        })}
        {mesi.map((_, i) => {
          const a = (i + 0.5) / 12 * 2 * Math.PI - Math.PI / 2
          return <text key={'t' + i} x={115 + 58 * Math.cos(a)} y={119 + 58 * Math.sin(a)} textAnchor="middle" fontSize="11" fontWeight="800" fill="#6b7078" fontFamily={FONT}>{INIZIALI[i]}</text>
        })}
      </svg>
    )
  }
  if (tipo === 'mese') {
    return (
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 7, height: 170 }}>
        {mesi.map((m, i) => {
          const migliore = i === r.meseMigliore.mese
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7 }}>
              <div style={{ width: 16, height: Math.max(6, 150 * (m / max) * k), borderRadius: 5, background: migliore ? BRAND : SPENTO }} />
              <div style={{ fontSize: 10, fontWeight: 800, color: migliore ? BRAND : '#55595f' }}>{INIZIALI[i]}</div>
            </div>
          )
        })}
      </div>
    )
  }
  if (tipo === 'km') {
    const strada = 'M10 170 C 70 170, 60 110, 120 110 S 170 40, 230 60 S 280 20, 290 14'
    const L = 420
    return (
      <svg width="300" height="190" viewBox="0 0 300 190">
        <path d={strada} fill="none" stroke={SPENTO} strokeWidth="16" strokeLinecap="round" />
        <path d={strada} fill="none" stroke={BRAND} strokeWidth="5" strokeLinecap="round" pathLength={L}
          strokeDasharray={`${L * k} ${L}`} />
        {k >= 1 && <circle cx="290" cy="14" r="9" fill={BRAND} />}
      </svg>
    )
  }
  const col = COLORE_CAT[r.categoria] || BRAND
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height: 150 }}>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} style={{ width: 40, height: (150 - i * 22) * k, borderRadius: 12, background: col, opacity: 1 - i * 0.18 }} />
      ))}
    </div>
  )
}

export function PaginaAnno({ p, r, fermo = false }) {
  const k = useAvanzamento(fermo)
  const corpo = p.parola ? (p.grande.length > 7 ? 44 : 58) : (p.grande.length > 3 ? 84 : 112)
  return (
    <div style={{ ...fondo, padding: '40px 28px 30px' }}>
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 20 }}>
        <Figura tipo={p.tipo} r={r} k={k} />
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: '#c9ccd2' }}>{p.sopra}</div>
      <div style={{ fontSize: corpo, fontWeight: 900, letterSpacing: -corpo * 0.06, lineHeight: 0.9, color: BRAND, marginTop: 14,
        textTransform: p.parola ? 'capitalize' : 'none', fontVariantNumeric: 'tabular-nums' }}>{numeroAMeta(p.grande, k)}</div>
      {p.sotto && <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: -0.6, marginTop: 12 }}>{p.sotto}</div>}
      <div style={{ marginTop: 26 }}><Logo altezza={20} /></div>
    </div>
  )
}

// Un pezzo che entra dopo `da` (0–1 del tempo della pagina) e ci mette `per`:
// sale di 14 px e si accende. A `t` = 1 è fermo al suo posto.
function entrata(t, da, per = 0.22) {
  const x = Math.max(0, Math.min(1, (t - da) / per))
  const e = 1 - (1 - x) ** 3
  return { opacity: e, transform: `translateY(${(1 - e) * 14}px)`, display: 'inline-block' }
}

/**
 * L'ultima pagina, quella da condividere: le barre dei mesi e l'anno detto in una frase.
 *
 * `animata` (21/12/2026, il committente: «compare secca, non ha nulla»): nella
 * storia il titolo entra, le barre dei mesi crescono da zero una dopo l'altra e
 * la frase arriva un pezzo alla volta, poi il logo. Senza `animata` è ferma:
 * così esce nell'immagine salvata (il nodo fuori schermo) e con «Riduci movimento».
 */
export function GraficaFrase({ r, nodoRef, animata = false }) {
  const t = useAvanzamento(!animata, 2600)
  const forte = { color: '#fff', fontWeight: 900 }
  const mesi = r.mesi || []
  const max = Math.max(1, ...mesi)
  // Le barre crescono nel primo 45% del tempo, sfasate di poco l'una dall'altra.
  const barra = (i) => Math.max(0, Math.min(1, (t - i * 0.02) / 0.23))
  const pezzi = [
    <><span style={forte}>{numeroAnno(r.allenamenti)} allenamenti</span>,</>,
    <><span style={forte}>{testoTempo(r.minuti)}</span> di lavoro{r.km != null ? ',' : '.'}</>,
    ...(r.km != null ? [<><span style={forte}>{numeroAnno(r.km)} km</span> di corsa.</>] : []),
    <>Il mese più forte è stato <span style={{ ...forte, color: BRAND }}>{nomeMese(r.anno, r.meseMigliore.mese)}</span>.</>,
  ]
  return (
    <div ref={nodoRef} style={{ ...fondo, padding: '44px 28px 30px' }}>
      <div style={{ fontSize: 22, fontWeight: 800, ...entrata(t, 0, 0.15) }}>Il mio {r.anno}</div>
      {mesi.length === 12 && (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 90, marginTop: 30 }}>
          {mesi.map((m, i) => {
            const k = barra(i)
            const e = 1 - (1 - k) ** 3
            return <div key={i} style={{ flex: 1, height: Math.max(5, 90 * m / max) * e, opacity: k > 0 ? 1 : 0, borderRadius: 4, background: i === r.meseMigliore.mese ? BRAND : SPENTO }} />
          })}
        </div>
      )}
      <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1.4, lineHeight: 1.08, color: '#7d828b', marginTop: 'auto' }}>
        {pezzi.map((pezzo, i) => (
          <span key={i}><span style={entrata(t, 0.42 + i * 0.1)}>{pezzo}</span>{' '}</span>
        ))}
      </div>
      <div style={{ marginTop: 40, ...entrata(t, 0.82, 0.18), display: 'block' }}><Logo altezza={20} /></div>
    </div>
  )
}
