// ClassiUI.jsx — la scheda Classi del centro: l'orario fisso (piano 2, Task 4).
// Senza orario fisso il riquadro vuoto offre al titolare «Procedura guidata»
// (`onGuidata`, l'avvio guidato dell'11/12/2026; senza, niente bottone: chi
// non è il titolare vero, o un database senza la procedura).
// Solo presentazione: le letture e le scritture le fa Centro.jsx.
// Dal 12/12/2026 qui sta solo l'orario fisso: le classi «singole» (una per
// ogni lezione aggiunta dalla settimana) non si mostrano (`classiFisse`).
// Dall'11/12/2026 una riga sotto «Nuova classe» dice dove si aggiungono quelle:
// il «+» del giorno nel calendario. Solo se il database le ha (`chiusureFuture`
// non null: è la stessa migrazione).

import { Plus, ChevronRight, CalendarOff, ListChecks } from 'lucide-react'
import { CARD } from '../../lib/stiliCard'
import { testoGiorni, oraBreve, classiFisse } from '../../lib/centroSettimana'

const dettaglio = (c) => `${testoGiorni(c.giorni)} · ${oraBreve(c.ora)} · ${c.durata_min} min · ${c.posti} posti`

export default function ClassiUI({ classi, onNuova, onApri, onRiattiva, chiusureFuture = null, onChiusure, onGuidata }) {
  if (classi === null) {
    return [0, 1].map(i => <div key={i} className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl h-20 animate-pulse" />)
  }
  const fisse = classiFisse(classi)
  const ordinate = [...fisse.filter(c => c.attiva), ...fisse.filter(c => !c.attiva)]
  return (
    <>
      <button type="button" onClick={onNuova}
        className="h-12 rounded-2xl bg-brand text-black font-black flex items-center justify-center gap-2 hover:brightness-110 active:scale-[.99] transition">
        <Plus size={18} aria-hidden="true" /> Nuova classe
      </button>
      {chiusureFuture !== null && (
        <p className="-mt-1 px-1 text-[13px] text-gray-400">Le lezioni di un giorno solo le aggiungi dal calendario, col +.</p>
      )}
      {chiusureFuture !== null && (
        <button type="button" onClick={onChiusure} data-testid="riga-chiusure"
          className={`${CARD} p-4 flex items-center gap-3 text-left`}>
          <CalendarOff size={18} className="text-gray-400 shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0">
            <span className="block text-[16px] font-bold text-white">Chiusure</span>
            <span className="block text-[13px] text-gray-400">
              {chiusureFuture === 0 ? 'Nessuna in programma' : chiusureFuture === 1 ? '1 in programma' : `${chiusureFuture} in programma`}
            </span>
          </span>
          <ChevronRight size={18} className="text-gray-500 shrink-0" aria-hidden="true" />
        </button>
      )}
      {ordinate.length === 0 && (
        <div className="border border-dashed border-[#333] rounded-2xl px-5 py-8 text-center text-sm text-gray-400">
          Nessuna classe. Crea l'orario fisso una volta: le lezioni dei prossimi 28 giorni nascono da sole.
          {onGuidata && (
            <div className="mt-4">
              <button type="button" onClick={onGuidata}
                className="h-10 px-4 rounded-full bg-white/[.07] border border-white/[.08] text-[14px] font-bold text-white inline-flex items-center gap-2 active:scale-[.98] transition">
                <ListChecks size={16} aria-hidden="true" /> Procedura guidata
              </button>
            </div>
          )}
        </div>
      )}
      {ordinate.map(c => (
        <div key={c.id} data-testid="riga-classe"
          className={`${CARD} p-4 flex items-center gap-3 ${c.attiva ? '' : 'opacity-60'}`}>
          <button type="button" onClick={() => onApri(c)} disabled={!c.attiva}
            className="flex-1 min-w-0 text-left flex items-center gap-3">
            <span className="flex-1 min-w-0">
              <h3 className="text-[16px] font-bold text-white truncate">{c.nome}</h3>
              <p className="text-[13px] text-gray-400 truncate">{dettaglio(c)}</p>
            </span>
            {c.attiva && <ChevronRight size={18} className="text-gray-500 shrink-0" aria-hidden="true" />}
          </button>
          {!c.attiva && (
            <button type="button" onClick={() => onRiattiva(c)}
              className="shrink-0 h-9 px-3.5 rounded-full bg-white/[.07] text-[13px] font-bold text-white">
              Riattiva
            </button>
          )}
        </div>
      ))}
    </>
  )
}
