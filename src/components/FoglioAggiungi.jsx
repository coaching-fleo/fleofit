// FoglioAggiungi.jsx — il «+» del calendario dell'atleta (23/12/2026): cosa
// aggiungere al giorno scelto, un allenamento libero o un evento. Prima il «+»
// apriva solo «Nuovo evento», e un allenamento si aggiungeva solo dalla Home.
// Il coach non lo vede: per lui il «+» resta l'evento, il workout si crea da
// «Aggiungi al …» e dal «+» della barra.

import { ChevronRight, Dumbbell, Flag } from 'lucide-react'
import CorniceFoglio from './CorniceFoglio'
import { RIGA } from '../lib/stiliCard'

function Scelta({ icona: Icona, tono, titolo, testo, onClick }) {
  return (
    <button type="button" onClick={onClick}
      className={`${RIGA} w-full px-4 py-3.5 flex items-center gap-3.5 text-left transition hover:bg-white/[.06] active:scale-[.99]`}>
      <span aria-hidden="true" className={`shrink-0 w-11 h-11 rounded-full border flex items-center justify-center ${tono}`}>
        <Icona size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-bold text-white">{titolo}</span>
        <span className="mt-0.5 block text-[13px] font-medium text-muted">{testo}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
    </button>
  )
}

/** `giorno`: il giorno scelto, già scritto. `futuro`: deve ancora venire. */
export default function FoglioAggiungi({ giorno, futuro, onLibero, onEvento, onChiudi }) {
  return (
    <CorniceFoglio titolo="Cosa vuoi aggiungere?" sottotitolo={giorno} onChiudi={onChiudi}>
      <div className="flex flex-col gap-2.5">
        <Scelta icona={Dumbbell} tono="bg-custom/10 text-custom border-custom/30" titolo="Allenamento libero"
          testo={futuro ? 'Mettilo in programma per questo giorno' : 'Registra quello che hai fatto'} onClick={onLibero} />
        <Scelta icona={Flag} tono="bg-white/10 text-white border-white/25" titolo="Evento o gara"
          testo="Una gara Hyrox, una corsa o un altro evento" onClick={onEvento} />
      </div>
    </CorniceFoglio>
  )
}
