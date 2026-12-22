import { ChevronRight } from 'lucide-react'
import { testoPasso } from './formato'

const battiti = (v) => (v ? String(v) : '—')

/** Da dove vengono i valori (il coach, la stima, o un po' e un po') e cosa serve per quella che manca. */
function daDove({ fonte }) {
  const fonti = Object.values(fonte).filter(Boolean)
  if (fonti.length === 0) return 'Per stimarle servono più corse con la frequenza cardiaca, sia facili sia intense. Se le conosci, scrivile tu.'
  const testo = fonti.every(f => f === 'coach') ? 'Scritte dal coach'
    : fonti.every(f => f === 'stima') ? 'Stimate dalle corse'
      : 'In parte scritte dal coach, in parte stimate dalle corse'
  return fonte.fcSoglia ? testo : `${testo}. Per stimare la FC di soglia servono più corse, sia facili sia intense.`
}

/**
 * «Soglie»: i valori con cui si calcolano zone e Forma e da dove vengono.
 * `guasto`: quelle del coach non si sono lette, quindi qui ci sono solo le stime.
 */
export default function RigaSoglie({ soglie, guasto, onApri }) {
  return (
    <button type="button" onClick={onApri}
      className="w-full min-h-[60px] flex items-center gap-3 bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl px-4 md:px-5 py-3.5 text-left hover:border-running transition-colors">
      <span className="flex-1 min-w-0">
        <span className="block text-base font-extrabold text-white">Soglie</span>{' '}
        <span className="block mt-0.5 text-[13px] text-gray-300 tabular-nums">
          FC massima {battiti(soglie.fcMax)} · FC di soglia {battiti(soglie.fcSoglia)} · Passo di soglia {testoPasso(soglie.passoSoglia_s)}
        </span>{' '}
        <span className={`block mt-0.5 text-xs ${guasto ? 'text-orange-400' : 'text-gray-500'}`}>
          {guasto ? 'Non sono riuscito a leggere quelle scritte dal coach: per ora valgono le stime.' : daDove(soglie)}
        </span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-gray-600" aria-hidden="true" />
    </button>
  )
}
