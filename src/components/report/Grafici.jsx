// I grafici delle tessere: grigio il passato, giallo l'ultimo dato, arancione se
// è da guardare. Sempre gli stessi, piccoli nella tessera e grandi nel dettaglio.
import { User } from 'lucide-react'

const ARANCIO = '#fb923c'
const GIALLO = '#f1c517'
const GRIGIO = '#4b4b52'
const ultimoCon = (punti) => punti.reduce((u, p, i) => (p.valore != null && (p.valore > 0 || p.resto > 0) ? i : u), -1)

function Etichette({ punti }) {
  const tutte = punti.length <= 8 && punti.every(p => p.breve.length < 2)
  if (tutte) return <div className="mt-1.5 flex text-[11px] font-semibold text-gray-400">{punti.map((p, i) => <span key={i} className="flex-1 text-center">{p.breve}</span>)}</div>
  return <div className="mt-1.5 flex justify-between text-[11px] font-semibold text-gray-400"><span>{punti[0]?.breve}</span>{punti.length > 1 && <span>{punti.at(-1).breve}</span>}</div>
}

function Barre({ punti, guarda, altezza }) {
  const massimo = Math.max(1, ...punti.map(p => (p.valore || 0) + (p.resto || 0)))
  const acceso = ultimoCon(punti)
  const alta = (v) => `${v / massimo * 100}%`
  return (
    <div className="flex items-end" style={{ height: altezza, gap: punti.length > 13 ? 2 : 4 }}>
      {punti.map((p, i) => (
        <span key={i} className="flex-1 h-full flex flex-col justify-end gap-[2px]">
          {p.resto > 0 && <i className="w-full rounded-[4px] border border-[#6b6b73]" style={{ height: alta(p.resto) }} />}
          {p.valore > 0
            ? <i className="w-full rounded-[4px]" style={{ height: alta(p.valore), background: i === acceso ? (guarda ? ARANCIO : GIALLO) : GRIGIO }} />
            : !p.resto && <i className="w-full h-[2px] rounded bg-white/[.12]" />}
        </span>
      ))}
    </div>
  )
}

function Linea({ punti, guarda, altezza, soglia, min, max }) {
  const veri = punti.map((p, i) => ({ ...p, i })).filter(p => p.valore != null)
  if (!veri.length) return <div style={{ height: altezza }} />
  const valori = [...veri.map(p => p.valore), ...(soglia != null ? [soglia] : [])]
  const basso = min ?? Math.min(...valori)
  const ampio = ((max ?? Math.max(...valori)) - basso) || 1
  const x = (i) => (punti.length === 1 ? 50 : i / (punti.length - 1) * 100)
  const y = (v) => 92 - (v - basso) / ampio * 84
  const ultimo = veri.at(-1)
  return (
    <div className="relative mx-1.5" style={{ height: altezza }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
        {soglia != null && <line x1="0" x2="100" y1={y(soglia)} y2={y(soglia)} stroke="#8a8a93" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
        <polyline points={veri.map(p => `${x(p.i)},${y(p.valore)}`).join(' ')} fill="none" stroke="#a1a1aa" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <i className="absolute w-2.5 h-2.5 -ml-[5px] -mt-[5px] rounded-full ring-2 ring-[#18181a]" style={{ left: `${x(ultimo.i)}%`, top: `${y(ultimo.valore)}%`, background: guarda ? ARANCIO : GIALLO }} />
    </div>
  )
}

const Quota = ({ quota, altezza }) => (
  <div className="flex items-end" style={{ height: altezza }}>
    <div className="w-full h-3 rounded-full bg-white/[.1] overflow-hidden"><i className="block h-full rounded-full bg-brand" style={{ width: `${quota * 100}%` }} /></div>
  </div>
)

const Stazioni = ({ stazioni, guarda, colonne = 'grid-cols-2' }) => (
  <ul className={`grid ${colonne} gap-x-5`}>
    {stazioni.map(s => (
      <li key={s.nome} className="min-w-0 h-8 flex items-center justify-between gap-2 border-t border-white/[.07] text-[13px]">
        <span className={`truncate font-semibold ${s.ok ? 'text-gray-300' : 'text-white'}`}>{s.nome.replace('Burpee Broad Jump', 'Burpee Broad J.')}</span>
        <span className="shrink-0 font-bold tabular-nums" style={{ color: s.ok || !guarda ? '#a1a1aa' : ARANCIO }}>{s.giorni == null ? 'mai' : s.giorni === 0 ? 'oggi' : `${s.giorni} g`}</span>
      </li>
    ))}
  </ul>
)

const Risposte = ({ righe }) => (
  <ul>
    {righe.map(r => (
      <li key={r.nome} className="h-10 flex items-center gap-3 border-t border-white/[.07]">
        <span className="w-[68px] shrink-0 text-[13px] font-semibold text-gray-300">{r.nome}</span>
        <span className="flex-1 min-w-0"><Barre punti={r.punti} guarda={r.guarda} altezza={22} /></span>
        <span className="w-[76px] shrink-0 text-right text-[13px] font-bold" style={{ color: r.guarda ? ARANCIO : '#fff' }}>{r.parola ?? '—'}</span>
      </li>
    ))}
  </ul>
)

/** La foto di un atleta, o la sagoma quando manca. */
export const Volto = ({ foto, misura = 36, className = '' }) => (
  <span style={{ width: misura, height: misura }} className={`shrink-0 rounded-full overflow-hidden bg-[#2a2a2a] flex items-center justify-center text-gray-400 ${className}`}>
    {foto ? <img loading="lazy" src={foto} alt="" className="w-full h-full object-cover" onError={(e) => { e.target.style.opacity = 0 }} /> : <User size={misura / 2.2} aria-hidden="true" />}
  </span>
)

const VOLTI_IN_VISTA = 3
const Volti = ({ persone = [] }) => (
  <span className="flex justify-end">{persone.slice(0, VOLTI_IN_VISTA).map((p, i) => <Volto key={p.id} foto={p.foto} misura={28} className={`ring-2 ring-[#1a1a1c] ${i ? '-ml-2.5' : ''}`} />)}</span>
)

export default function Grafico({ t, altezza = 44, etichette = false, colonne }) {
  if (t.grafico === 'stazioni') return <Stazioni stazioni={t.stazioni} guarda={t.guarda} colonne={colonne} />
  if (t.grafico === 'volti') return <Volti persone={t.persone} />
  if (t.grafico === 'risposte') return <Risposte righe={t.righe} />
  if (t.grafico === 'quota') return t.quota == null ? null : <Quota quota={t.quota} altezza={etichette ? 14 : altezza} />
  const G = t.grafico === 'barre' ? Barre : Linea
  return <div><G {...t} altezza={altezza} />{etichette && <Etichette punti={t.punti} />}</div>
}
