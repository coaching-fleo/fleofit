// Le parti dello scudo che non sono disegno: icone, sigla, barra (lint: un file di componenti esporta solo componenti).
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

