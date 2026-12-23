// I grafici delle due corse a confronto: niente riquadri, tutta la larghezza,
// numeri grossi. Grigio la più vecchia, azzurro la più recente.
import { useContext, useRef } from 'react'
import { RUNNING } from '../../../lib/colori'
import { curva, morbida } from '../../../lib/curve'
import { COLORI_ZONE } from './formato'
import { Etichette } from './etichette'
import { useCursoreTocco } from '../../../useCursoreTocco'

const ok = (v) => typeof v === 'number' && Number.isFinite(v)
const PRIMA = '#a1a1aa', DOPO = RUNNING, W = 600

export const Capo = ({ children, sotto, azione }) => (
  <div className="flex items-start justify-between gap-3 mb-3">
    <div className="min-w-0"><h3 className="text-[20px] font-black tracking-tight text-white">{children}</h3>{sotto && <div className="text-[13px] text-gray-400 mt-0.5">{sotto}</div>}</div>
    {azione}
  </div>
)
/**
 * La riga sotto il nome del grafico: `riposo` finché non si sceglie un punto, poi
 * il chilometro e il bottone per tornare indietro. Stanno tutte e due nello stesso
 * posto, una nascosta: se la riga cambiasse altezza, al primo tocco il grafico
 * scapperebbe da sotto il dito.
 */
export const SottoTraccia = ({ riposo, dove, torna, onTorna }) => (
  <div className="grid">
    <p className={`[grid-area:1/1] ${dove ? 'invisible' : ''}`}>{riposo}</p>
    <p className={`[grid-area:1/1] ${dove ? '' : 'invisible'}`}>{dove && <><span>{dove}</span> · </>}<button type="button" onClick={onTorna} className="tocco-ampio font-bold text-gray-200">{torna}</button></p>
  </div>
)
export const Due = ({ v, u }) => {
  const nomi = useContext(Etichette)
  return (
  <div className="flex items-baseline gap-5 tabular-nums">
    {v.map((x, i) => <span key={i}><span className="block text-[12px] text-gray-400">{nomi[i]}</span><b className="text-[40px] leading-none font-black tracking-tight" style={{ color: i ? '#38b6e0' : '#d4d4d8' }}>{x}</b>{u && <span className="text-[12px] text-gray-400 ml-1">{u}</span>}</span>)}
  </div>
  )
}
function scala(linee, ampiezza, H, rovescio, sopra = 10, sotto = 10) {
  const v = linee.flat().map(p => p[1])
  let lo = Math.min(...v), hi = Math.max(...v)
  const m = Math.max(0, ampiezza - (hi - lo)) / 2
  lo -= m; hi += m
  return { lo, hi, y: (x) => { const q = (x - lo) / (hi - lo); return sopra + (rovescio ? q : 1 - q) * (H - sopra - sotto) } }
}

export function Traccia({ m, kmMax, km, onKm, H = 200, sfondo = null, id }) {
  const ref = useRef(null)
  const linee = m.serie.map(s => morbida(s, kmMax))
  const { lo, hi, y } = scala(linee, m.ampiezza, H, m.rovescio)
  const x = (k) => (k / kmMax) * W
  const px = linee.map(l => l.map(([k, v]) => [x(k), y(v)]))
  const chiusa = (p, base = H) => `${curva(p)}L${p.at(-1)[0]},${base}L${p[0][0]},${base}Z`
  const vaiA = (clientX) => { const r = ref.current.getBoundingClientRect(); onKm(Math.max(0, Math.min(kmMax, ((clientX - r.left) / r.width) * kmMax))) }
  // Il dito passa da `useCursoreTocco`, gli eventi pointer servono solo a mouse e penna.
  useCursoreTocco(ref, vaiA)
  const tocca = (e) => { if (e.pointerType !== 'touch') vaiA(e.clientX) }
  const tasti = (e) => { const d = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key]; if (d) { e.preventDefault(); onKm(Math.max(0, Math.min(kmMax, (km ?? kmMax / 2) + d))) } }
  const ogni = kmMax > 16 ? 5 : kmMax > 6 ? 2 : 1
  const alt = sfondo && sfondo.map(s => morbida(s, kmMax))[1]
  const ya = alt && scala([alt], 20, H, false, H * 0.62, 0).y
  return (
    <div>
      <div ref={ref} tabIndex={0} role="slider" aria-label={`${m.nome}: scegli il chilometro`} aria-valuemin={0} aria-valuemax={Math.round(kmMax * 10) / 10} aria-valuenow={ok(km) ? Math.round(km * 10) / 10 : 0} onKeyDown={tasti}
        className="relative touch-pan-y cursor-crosshair rounded focus-visible:outline-2 focus-visible:outline-white/60" style={{ height: H }} onPointerDown={tocca} onPointerMove={tocca} onPointerLeave={e => e.pointerType === 'mouse' && onKm(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full" role="img" aria-label={`${m.nome}, le due corse sovrapposte`}>
          <defs>
            <linearGradient id={`s-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={DOPO} stopOpacity=".5" /><stop offset="1" stopColor={DOPO} stopOpacity="0" /></linearGradient>
          </defs>
          {alt && <path d={chiusa(alt.map(([k, v]) => [x(k), ya(v)]))} fill="#ffffff" opacity=".07" />}
          <path d={chiusa(px[1])} fill={`url(#s-${id})`} />
          <path d={curva(px[0])} fill="none" stroke={PRIMA} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path d={curva(px[1])} fill="none" stroke={DOPO} strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {[hi, lo].map((v, i) => <span key={i} className="absolute right-0 text-[11px] tabular-nums text-gray-400 pointer-events-none" style={{ top: Math.max(0, Math.min(H - 14, y(v) - 7)), textShadow: '0 0 4px #1e1e1e, 0 0 4px #1e1e1e' }}>{m.scrivi(v)}</span>)}
        {ok(km) && <span className="absolute inset-y-0 w-px bg-white/70 pointer-events-none" style={{ left: `${(km / kmMax) * 100}%` }} />}
      </div>
      <div className="relative h-4 mt-1 text-[11px] text-gray-400 tabular-nums">{Array.from({ length: Math.floor((kmMax - 0.4) / ogni) }, (_, i) => (i + 1) * ogni).map(k => <span key={k} className="absolute -translate-x-1/2" style={{ left: `${(k / kmMax) * 100}%` }}>{k}</span>)}<span className="absolute left-0">km</span></div>
    </div>
  )
}

/** Un chilometro per colonna: in su e azzurra se «Dopo» è più veloce, in giù e grigia se è più lenta. */
export function Colonne({ righe, alta = 150 }) {
  const nomi = useContext(Etichette)
  const max = Math.max(...righe.map(r => Math.abs(r.d)), 10), meta = alta / 2
  // In una corsa lunga le scritte si toccherebbero: restano le colonne e un chilometro ogni cinque.
  const lunga = righe.length > 14
  return (
    <div className="flex gap-[3px] tabular-nums" role="list" aria-label="Secondi di differenza a ogni chilometro">
      {righe.map(r => {
        const h = (Math.abs(r.d) / max) * (meta - 20), su = r.d < 0
        return (
          <div key={r.km} role="listitem" aria-label={`Chilometro ${r.km}: ${nomi[0]} ${r.testo[0]}, ${nomi[1]} ${r.testo[1]}`} className="flex-1 min-w-0 text-center">
            <div className="relative" style={{ height: alta }}>
              <span className="absolute inset-x-0 h-px bg-white/15" style={{ top: meta }} />
              <span className={`absolute inset-x-0 ${su ? 'rounded-t-md' : 'rounded-b-md'}`} style={{ height: Math.max(2, h), top: su ? meta - h : meta, background: su ? DOPO : r.d ? PRIMA : '#52525b' }} />
              {r.d !== 0 && !lunga && <b className="absolute inset-x-0 text-[12px] text-white" style={{ top: su ? meta - h - 18 : meta + h + 2 }}>{Math.abs(r.d)}</b>}
            </div>
            <span className="block h-4 text-[11px] text-gray-400 whitespace-nowrap">{(!lunga || r.km % 5 === 0) && r.km}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Il tempo nelle zone: una barra piena per corsa. */
export function Zone({ minuti, alta = 34, limiti }) {
  const nomi = useContext(Etichette)
  return (
    <div className="flex flex-col gap-3">
      {minuti.map((m, i) => {
        const t = m.reduce((a, b) => a + b, 0)
        return (
          <div key={i}>
            <p className="text-[13px] font-bold mb-1.5" style={{ color: i ? '#38b6e0' : '#d4d4d8' }}>{nomi[i]}</p>
            <div className="flex gap-[2px] rounded-xl overflow-hidden" style={{ height: alta }}>
              {m.map((v, z) => v / t > 0.005 && <span key={z} className="flex items-center justify-center text-[12px] font-extrabold text-black/80" style={{ width: `${(v / t) * 100}%`, background: COLORI_ZONE[z] }} aria-label={`Zona ${z + 1}: ${Math.round((v / t) * 100)}%`}>{v / t > 0.09 && `${Math.round((v / t) * 100)}%`}</span>)}
            </div>
          </div>
        )
      })}
      <p className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-gray-300 tabular-nums">{COLORI_ZONE.slice(0, 5).map((c, z) => <span key={z} className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />Z{z + 1}{limiti && <span className="text-gray-400">{limiti[z]}</span>}</span>)}</p>
    </div>
  )
}


/** Il distacco che cresce o cala: azzurro sopra la linea se «Dopo» è davanti, grigio sotto se è dietro. */
export function Distacco({ punti, scrivi }) {
  const nomi = useContext(Etichette)
  const H = 190, max = Math.max(...punti.map(p => Math.abs(p.s)), 5), fine = punti.at(-1)
  const p = punti.map(({ km, s }) => [(km / fine.km) * W, H / 2 + (s / max) * (H / 2 - 22)])
  // Dritta fra un chilometro e l'altro: ammorbidita passerebbe sotto zero dove non è mai stata dietro.
  const linea = `M${p.join('L')}`
  const area = `${linea}L${W},${H / 2}L0,${H / 2}Z`
  const [su, giu] = [Math.max(0, ...punti.map(x => -x.s)), Math.max(0, ...punti.map(x => x.s))]
  return (
    <div>
      <div className="relative" style={{ height: H }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full" role="img" aria-label="Distacco fra le due corse lungo i chilometri">
          <defs><clipPath id="d-su"><rect width={W} height={H / 2} /></clipPath><clipPath id="d-giu"><rect y={H / 2} width={W} height={H / 2} /></clipPath></defs>
          {[['su', DOPO], ['giu', PRIMA]].map(([k, c]) => <g key={k} clipPath={`url(#d-${k})`}><path d={area} fill={c} opacity=".35" /><path d={linea} fill="none" strokeLinejoin="round" stroke={c} strokeWidth="3" vectorEffect="non-scaling-stroke" /></g>)}
          <line x2={W} y1={H / 2} y2={H / 2} stroke="#fff" opacity=".25" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="absolute left-0 top-0 text-[12px] text-gray-300">{nomi[1]} davanti{su > 0 && <b className="text-white"> {scrivi(su)}</b>}</span>
        <span className="absolute left-0 bottom-0 text-[12px] text-gray-300">{nomi[1]} dietro{giu > 0 && <b className="text-white"> {scrivi(giu)}</b>}</span>
      </div>
      <p className="flex justify-between mt-1 text-[11px] text-gray-400"><span>partenza</span><span>{fine.km} km</span></p>
    </div>
  )
}

/** Passo contro battito: a parità di battito, chi sta più in alto è più veloce. */
export function PassoBattito({ curve, scrivi }) {
  const H = 200, tutti = curve.flat(), fc = tutti.map(p => p.fc)
  const [f0, f1] = [Math.min(...fc) - 2, Math.max(...fc) + 2]
  const { lo, hi, y } = scala(curve.map(c => c.map(p => [p.fc, p.passo])), 40, H, true, 14, 14)
  const x = (f) => ((f - f0) / (f1 - f0)) * W
  const segni = [...new Set(fc)].sort((a, b) => a - b)
  return (
    <div>
      <div className="relative" style={{ height: H }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full" role="img" aria-label="Passo tenuto a ogni battito">
          {curve.map((c, i) => <path key={i} d={curva(c.map(p => [x(p.fc), y(p.passo)]))} fill="none" stroke={i ? DOPO : PRIMA} strokeWidth={i ? 3 : 2} vectorEffect="non-scaling-stroke" />)}
        </svg>
        {curve.map((c, i) => c.map(p => <span key={`${i}-${p.fc}`} title={`${p.fc} bpm: ${scrivi(p.passo)} /km`} className="absolute w-3 h-3 -m-1.5 rounded-full ring-[3px] ring-[#1e1e1e]" style={{ left: `${(x(p.fc) / W) * 100}%`, top: y(p.passo), background: i ? DOPO : PRIMA }} />))}
        {[lo, hi].map((v, i) => <span key={i} className="absolute right-0 text-[11px] tabular-nums text-gray-400" style={{ top: i ? H - 14 : 0 }}>{scrivi(v)}</span>)}
      </div>
      <div className="relative h-4 mt-1 text-[11px] text-gray-400 tabular-nums">{segni.filter((_, i) => segni.length < 7 || i % 2 === 0).map(f => <span key={f} className="absolute -translate-x-1/2" style={{ left: `${(x(f) / W) * 100}%` }}>{f}</span>)}</div>
      <p className="text-[11px] text-gray-400 text-center">battiti al minuto</p>
    </div>
  )
}

/** Righe grandi: nome, prima, dopo e differenza. */
export function Righe({ righe, nome, soloDue = false }) {
  const nomi = useContext(Etichette), testa = soloDue ? nomi : [...nomi, 'Differenza']
  return (
    <table aria-label={nome} className="w-full tabular-nums">
      <thead><tr className="text-[12px] text-gray-400 text-left"><td />{testa.map((t, i) => <th key={t} scope="col" className={`pb-1 font-normal ${i === 2 ? 'text-right' : ''}`}>{t}</th>)}</tr></thead>
      <tbody>{righe.map(([voce, a, b, d, tinta]) => (
        <tr key={voce} className="h-12 border-t border-white/[.08]">
          <th scope="row" className="font-normal text-left text-[14px] text-gray-300 pr-2">{voce}</th>
          <td className="text-[18px] font-black text-[#d4d4d8] pr-2 whitespace-nowrap">{a}</td><td className="text-[18px] font-black text-[#38b6e0] pr-2 whitespace-nowrap">{b}</td>
          {testa.length > 2 && <td className={`text-[13px] font-bold text-right whitespace-nowrap ${tinta}`}>{d}</td>}
        </tr>
      ))}</tbody>
    </table>
  )
}
