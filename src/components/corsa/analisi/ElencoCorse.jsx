import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronRight } from 'lucide-react'
import { Riquadro } from '../../AnalisiUI'
import { confrontoGiri } from '../../../lib/corsaGarmin'
import { nomeTipoAttivita } from '../../../lib/attivitaGarmin'
import { testoKm, testoPasso } from './formato'

/** 'dentro' se tutti i giri giudicati sono nel passo chiesto, 'fuori' se uno no, `null` senza programma. */
function esitoCorsa(c) {
  const esiti = (confrontoGiri({ programma: c.programma, giri: c.giri }) || [])
    .map(r => r.esito).filter(e => e === 'dentro' || e === 'fuori')
  if (esiti.length === 0) return null
  return esiti.every(e => e === 'dentro') ? 'dentro' : 'fuori'
}

const SEGNO = { dentro: '#22c55e', fuori: '#f97316' }
const DETTO = { dentro: 'nel passo chiesto', fuori: 'fuori dal passo chiesto' }

/**
 * Le corse del periodo, la più recente in cima. Il segno a sinistra è l'esito
 * col programma (verde nel passo, arancione fuori; niente segno senza
 * programma). Il tocco apre «Vedi la corsa» (`onApri`).
 */
export default function ElencoCorse({ corse, onApri }) {
  const ordinate = [...corse].sort((a, b) => (a.giorno < b.giorno ? 1 : a.giorno > b.giorno ? -1 : 0))
  return (
    <Riquadro titolo="Corse del periodo"
      spiega={`${corse.length === 1 ? '1 corsa' : `${corse.length} corse`}: tocca una corsa per vederla nel dettaglio.`}>
      <ul aria-label="Corse del periodo" className="flex flex-col -mx-1">
        {ordinate.map(c => {
          const esito = esitoCorsa(c)
          const passo = c.distanza_m > 0 && c.durata_s > 0 ? c.durata_s / (c.distanza_m / 1000) : null
          return (
            <li key={`${c.fonte}-${c.id}`}>
              <button type="button" onClick={() => onApri(c)}
                className="w-full flex items-center gap-3 px-1 py-2.5 rounded-xl text-left hover:bg-white/[.04] active:bg-white/[.06] transition-colors">
                <span className="w-1.5 h-8 rounded-full shrink-0" style={{ background: esito ? SEGNO[esito] : 'transparent' }}
                  aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[13.5px] font-bold text-white truncate">{nomeTipoAttivita(c.tipo)}</span>
                  <span className="block text-[11.5px] text-gray-500">
                    {format(new Date(`${c.giorno}T12:00:00`), 'EEE d MMM', { locale: it })}
                    {esito && <span className="sr-only">, {DETTO[esito]}</span>}
                  </span>
                </span>
                <span className="text-right tabular-nums shrink-0">
                  <span className="block text-[13px] font-bold text-white">{testoKm(c.distanza_m > 0 ? c.distanza_m / 1000 : null)}</span>
                  <span className="block text-[11.5px] text-gray-500">{testoPasso(passo)}</span>
                </span>
                <ChevronRight size={16} className="text-gray-600 shrink-0" aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>
    </Riquadro>
  )
}
