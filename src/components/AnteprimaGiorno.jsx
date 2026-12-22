// AnteprimaGiorno — il riquadro piccolo che si apre toccando una seduta nel
// calendario dell'atleta (scheda del coach, 21/12/2026). Richiesta del
// committente: il tocco non porta più dritti all'allenamento, prima si vede
// cosa c'è quel giorno, e da qui si apre.
//
// Sotto ciò che è stato toccato, sopra se sotto non c'è posto. Lo usano
// `CalendarioCompletoAtleta` (il mese a chip) e `ProgrammaMese` (la settimana
// del computer e la «Programmazione completa»). Stile del menu «Quale
// allenamento?» della Home coach (`CruscottoCoachUI`).

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronRight, X, Plus } from 'lucide-react'
import { corsia } from '../lib/categorie'

const LARGHEZZA_ANTEPRIMA = 300
const MARGINE = 8

/**
 * @param data     'yyyy-MM-dd' del giorno
 * @param ancora   il rettangolo (getBoundingClientRect) di ciò che è stato toccato
 * @param sedute   le sedute del giorno, da `sedutaInAnteprima`
 * @param onApri   (seduta) => apre quella seduta
 * @param onProgramma  () => aggiunge un allenamento quel giorno; senza, niente riga
 * @param diFianco  sul computer (scelta del committente, 21/12/2026): a destra della
 *                 seduta, a sinistra se a destra non c'è posto, allineato in alto con
 *                 lei; così la seduta e le intestazioni dei giorni restano in vista.
 *                 Senza: sotto, o sopra se sotto non c'è posto (telefono).
 */
export default function AnteprimaGiorno({ data, ancora, oggi, sedute, onChiudi, onApri, onProgramma, diFianco = false }) {
  const riquadro = useRef(null)
  const [alto, setAlto] = useState(null)
  const aDestra = ancora.right + 8
  const sinistra = diFianco
    ? (aDestra + LARGHEZZA_ANTEPRIMA + MARGINE <= window.innerWidth ? aDestra : Math.max(MARGINE, ancora.left - 8 - LARGHEZZA_ANTEPRIMA))
    : Math.max(MARGINE, Math.min(ancora.left + ancora.width / 2 - LARGHEZZA_ANTEPRIMA / 2,
      window.innerWidth - LARGHEZZA_ANTEPRIMA - MARGINE))
  // Misurato dopo il primo disegno: l'altezza dipende da quante sedute ci sono.
  useLayoutEffect(() => {
    const h = riquadro.current?.offsetHeight || 0
    if (diFianco) {
      // In alto con la seduta; se sotto finisce fuori dallo schermo, sale quanto basta.
      setAlto(Math.max(MARGINE, Math.min(ancora.top, window.innerHeight - h - MARGINE)))
      return
    }
    const sotto = ancora.bottom + 6
    setAlto(sotto + h + MARGINE <= window.innerHeight ? sotto : Math.max(MARGINE, ancora.top - 6 - h))
  }, [ancora, diFianco])
  useEffect(() => {
    const tasto = (e) => { if (e.key === 'Escape') onChiudi() }
    // Se la pagina scorre la chip si sposta: il riquadro resterebbe appeso nel vuoto.
    const via = () => onChiudi()
    window.addEventListener('keydown', tasto)
    window.addEventListener('scroll', via, true)
    window.addEventListener('resize', via)
    return () => {
      window.removeEventListener('keydown', tasto)
      window.removeEventListener('scroll', via, true)
      window.removeEventListener('resize', via)
    }
  }, [onChiudi])
  const giorno = format(new Date(`${data}T12:00:00`), 'EEEE d MMMM', { locale: it })
  return createPortal(
    <div className="fixed inset-0 z-[90]" onClick={onChiudi}>
      <div ref={riquadro} role="dialog" aria-label={`Anteprima di ${giorno}`} onClick={(e) => e.stopPropagation()}
        style={{ top: alto ?? ancora.bottom + 6, left: sinistra, width: LARGHEZZA_ANTEPRIMA, visibility: alto == null ? 'hidden' : 'visible' }}
        className="modal-transition absolute p-1.5 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] shadow-2xl flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 pl-2.5 pr-0.5 pt-0.5">
          <p className="text-[12px] font-bold uppercase tracking-[.1em] text-gray-400">
            {data === oggi ? 'Oggi' : giorno}
          </p>
          <button type="button" aria-label="Chiudi" onClick={onChiudi}
            className="tocco-ampio w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:bg-white/[.06] transition">
            <X size={16} />
          </button>
        </div>
        {sedute.map(s => {
          const c = corsia(s.categoria)
          return (
            <button key={s.id} type="button" onClick={() => onApri(s)}
              aria-label={`Apri ${s.titolo}`}
              className="rounded-xl px-2.5 py-2.5 text-left bg-white/[.03] hover:bg-white/[.07] border border-white/[.05] transition flex flex-col gap-1">
              <span className="flex items-center gap-2 text-[11.5px] font-bold">
                <span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${c.bg}`} />
                <span className={c.txt}>{s.etichetta}</span>
                {s.stato && (
                  <span className={`ml-auto ${s.fatto ? 'text-green-400' : s.saltato ? 'text-red-400' : 'text-gray-500'}`}>
                    {s.stato}{s.rpe != null ? ` · RPE ${s.rpe}` : ''}
                  </span>
                )}
              </span>
              <span className="text-[14.5px] font-black text-white leading-snug line-clamp-2">{s.titolo}</span>
              {s.dettagli && <span className="text-[12.5px] font-semibold text-gray-400">{s.dettagli}</span>}
              {s.nota && <span className="text-[12.5px] text-gray-300 italic line-clamp-2">«{s.nota}»</span>}
              <span className="mt-0.5 flex items-center gap-1 text-[12.5px] font-bold text-brand">
                Apri allenamento<ChevronRight size={14} aria-hidden="true" />
              </span>
            </button>
          )
        })}
        {onProgramma && (
          <button type="button" onClick={onProgramma}
            className="min-h-[40px] rounded-xl px-2.5 flex items-center gap-2 text-[13px] font-bold text-gray-300 hover:bg-white/[.06] transition">
            <Plus size={15} aria-hidden="true" />Aggiungi un altro allenamento
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}
