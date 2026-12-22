import { useState } from 'react'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { Check, ChevronRight } from 'lucide-react'
import { Riquadro } from '../../AnalisiUI'
import { confrontoGiri } from '../../../lib/corsaGarmin'
import { nomeTipoAttivita } from '../../../lib/attivitaGarmin'
import { vibraScelta } from '../../../lib/aptica'
import { VETRO } from '../../../lib/stiliCard'
import { testoKm, testoPasso } from './formato'
import { chiaveCorsa } from './lato'

/** 'dentro' se tutti i giri giudicati sono nel passo chiesto, 'fuori' se uno no, `null` senza programma. */
function esitoCorsa(c) {
  const esiti = (confrontoGiri({ programma: c.programma, giri: c.giri }) || [])
    .map(r => r.esito).filter(e => e === 'dentro' || e === 'fuori')
  if (esiti.length === 0) return null
  return esiti.every(e => e === 'dentro') ? 'dentro' : 'fuori'
}

const SEGNO = { dentro: '#22c55e', fuori: '#f97316' }
const DETTO = { dentro: 'nel passo chiesto', fuori: 'fuori dal passo chiesto' }

// La più recente in cima; nello stesso giorno decide l'ora, se c'è.
const piuRecente = (a, b) => (a.giorno !== b.giorno ? (a.giorno < b.giorno ? 1 : -1) : Date.parse(b.inizio) - Date.parse(a.inizio) || 0)

/**
 * Le corse del periodo, la più recente in cima. Il segno a sinistra è l'esito
 * col programma (verde nel passo, arancione fuori; niente segno senza
 * programma). Il tocco apre «Vedi la corsa» (`onApri`). Con «Confronta» se ne
 * scelgono due: `onConfronta(a, b)`. `bottoneRef`: il bottone «Confronta».
 */
export default function ElencoCorse({ corse, onApri, onConfronta, bottoneRef = null }) {
  const [modo, setModo] = useState(false)
  const [toccate, setToccate] = useState([])
  const ordinate = [...corse].sort(piuRecente)
  const confronta = modo && corse.length > 1
  // Una corsa che non è più nel periodo non resta scelta di nascosto.
  const scelte = toccate.filter(k => ordinate.some(c => chiaveCorsa(c) === k))
  const cambiaModo = (acceso) => { setModo(acceso); setToccate([]) }
  const tocca = (c) => {
    if (!confronta) { onApri(c); return }
    vibraScelta()
    const k = chiaveCorsa(c)
    // La terza prende il posto della prima scelta: ne restano sempre due.
    setToccate(scelte.includes(k) ? scelte.filter(x => x !== k) : [...scelte, k].slice(-2))
  }
  const conferma = () => {
    const [a, b] = scelte.map(k => ordinate.find(c => chiaveCorsa(c) === k))
    cambiaModo(false)
    onConfronta(a, b)
  }
  return (
    <>
      <Riquadro titolo="Corse del periodo"
        spiega={confronta ? 'Scegli le due corse da mettere a confronto.'
          : `${corse.length === 1 ? '1 corsa' : `${corse.length} corse`}: tocca una corsa per vederla nel dettaglio.`}>
        {corse.length > 1 && (
          <div className="mb-1 flex justify-end">
            <button ref={bottoneRef} type="button" onClick={() => { vibraScelta(); cambiaModo(!confronta) }}
              className={`min-h-11 px-4 rounded-full ${VETRO} text-[13px] font-bold text-white`}>
              {confronta ? 'Annulla' : 'Confronta'}
            </button>
          </div>
        )}
        <ul aria-label="Corse del periodo" className="flex flex-col -mx-1">
          {ordinate.map(c => {
            const esito = esitoCorsa(c)
            const passo = c.distanza_m > 0 && c.durata_s > 0 ? c.durata_s / (c.distanza_m / 1000) : null
            const scelta = confronta && scelte.includes(chiaveCorsa(c))
            return (
              <li key={chiaveCorsa(c)}>
                <button type="button" onClick={() => tocca(c)} aria-pressed={confronta ? scelta : undefined}
                  className={`w-full flex items-center gap-3 px-1 py-2.5 rounded-xl text-left transition-colors ${scelta ? 'bg-brand/15' : 'hover:bg-white/[.04] active:bg-white/[.06]'}`}>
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
                  {confronta ? (
                    <span aria-hidden="true"
                      className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center ${scelta ? 'bg-brand border-brand text-black' : 'border-white/25'}`}>
                      {scelta && <Check size={14} strokeWidth={3} />}
                    </span>
                  ) : <ChevronRight size={16} className="text-gray-600 shrink-0" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>
      </Riquadro>
      {confronta && (
        <button type="button" disabled={scelte.length < 2} onClick={conferma}
          className="sticky bottom-[calc(var(--altezza-navbar)+0.5rem)] z-10 min-h-[52px] px-4 rounded-2xl bg-brand text-black text-[15.5px] font-black
                     hover:brightness-110 active:scale-[.99] transition disabled:bg-[#2a2a2a] disabled:text-gray-400">
          {scelte.length === 2 ? 'Confronta le due corse' : scelte.length === 1 ? 'Scegli un\'altra corsa' : 'Scegli due corse'}
        </button>
      )}
    </>
  )
}
