// Lo scudo di una medaglia (07/12/2026, scelto in prova dal committente sulla
// sua reference): fondo scuro con una luce dall'alto, bordo giallo PUSHFIT
// sfumato, contorno interno, sigla in monospace e icona piccola. Da prendere:
// grigio, contorno tratteggiato, sigla = il prossimo livello.
// ⚠️ Il rilievo è «a metà strada»: piatto e molto metallico sono già stati scartati.
import { useId } from 'react'
import { CalendarCheck, Flame, Dumbbell, Route, Shuffle, MessageSquareText, HeartPulse, Flag, Zap, Footprints, BicepsFlexed, Hourglass, CopyPlus, CircleCheckBig, Mountain } from 'lucide-react'
import { MEDAGLIE } from '../../lib/medaglie'

export const ICONE = { CalendarCheck, Flame, Dumbbell, Route, Shuffle, MessageSquareText, HeartPulse, Flag, Zap, Footprints, BicepsFlexed, Hourglass, CopyPlus, CircleCheckBig, Mountain }

/** Lo stato calcolato più la definizione (titolo, icona, livelli) e la barra. */
export function completa(m) {
  const def = MEDAGLIE.find(d => d.id === m.id) || {}
  const base = m.livello && def.livelli ? m.livello : 0
  const pct = m.prossimo != null ? Math.max(0, Math.min(1, (m.valore - base) / (m.prossimo - base))) : (m.livello != null ? 1 : 0)
  return { ...def, ...m, pct }
}

/** `10`, `50K`, `10h`, `×6`: per le prese il livello, per le altre il prossimo. */
export function sigla(m, presa) {
  if (!m.livelli) return `×${Math.max(m.valore || 0, 1)}`
  const n = presa ? m.livello : (m.prossimo ?? m.livello)
  if (m.id === 'km' || m.id === 'lungo') return `${n}K`
  if (m.id === 'ore') return `${n}h`
  return String(n)
}

export default function Scudo({ medaglia: m, presa = m.livello != null, size = 54 }) {
  const id = useId().replace(/:/g, '')
  const Icona = ICONE[m.icona] || Flag
  const t = sigla(m, presa)
  const testo = { fontSize: t.length > 3 ? 21 : 27, fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace", fontWeight: 600, letterSpacing: 1 }
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120" role="img" aria-label={`${m.titolo}${presa ? '' : ', da sbloccare'}`}
      style={{ filter: presa ? 'drop-shadow(0 7px 11px rgba(0,0,0,.55)) drop-shadow(0 0 8px rgba(241,197,23,.12))' : 'drop-shadow(0 5px 8px rgba(0,0,0,.45))', overflow: 'visible' }}>
      <defs>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          {presa
            ? <><stop offset="0" stopColor="#fbe58a" /><stop offset=".35" stopColor="#f1c517" /><stop offset=".7" stopColor="#b88c0a" /><stop offset="1" stopColor="#e8bd1e" /></>
            : <><stop offset="0" stopColor="#66666c" /><stop offset=".6" stopColor="#3c3c41" /><stop offset="1" stopColor="#55555b" /></>}
        </linearGradient>
        <radialGradient id={`f${id}`} cx=".5" cy=".15" r=".95">
          <stop offset="0" stopColor={presa ? '#332d1c' : '#28282b'} /><stop offset=".55" stopColor="#1a1a1c" /><stop offset="1" stopColor="#0d0d0e" />
        </radialGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".11" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`t${id}`} x1="0" y1="0" x2="0" y2="1">
          {presa
            ? <><stop offset="0" stopColor="#f6d64a" /><stop offset="1" stopColor="#e0b412" /></>
            : <><stop offset="0" stopColor="#7a7a80" /><stop offset="1" stopColor="#4a4a50" /></>}
        </linearGradient>
      </defs>
      <path d="M0 0H100V84L50 118L0 84Z" fill={`url(#b${id})`} />
      <path d="M4 4H96V82L50 113.5L4 82Z" fill={`url(#f${id})`} />
      <path d="M4 4H96V7.5H4Z" fill="#000" opacity=".3" />
      <path d="M11 11H89V78L50 104.5L11 78Z" fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="3.6" transform="translate(0 1)" />
      <path d="M11 11H89V78L50 104.5L11 78Z" fill="none" stroke={`url(#t${id})`} strokeWidth="2.6" strokeDasharray={presa ? undefined : '5 4'} />
      <path d="M4.5 4.5H95.5V46Q50 34 4.5 52Z" fill={`url(#g${id})`} />
      <text x="50" y="51" textAnchor="middle" fill="#000" opacity=".5" style={testo}>{t}</text>
      <text x="50" y="49.5" textAnchor="middle" fill={`url(#t${id})`} style={testo}>{t}</text>
      <foreignObject x="36" y="59" width="28" height="28">
        <Icona size={28} color={presa ? '#f1c517' : '#5a5a60'} strokeWidth={2.4} style={{ filter: 'drop-shadow(0 1.2px 0 rgba(0,0,0,.5))' }} aria-hidden="true" />
      </foreignObject>
    </svg>
  )
}
