import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { registraAvvisoHost } from '../lib/avviso'

/**
 * La pillola in basso, sopra la tab bar: il testo e, se c'è, «Annulla».
 * La usano l'host qui sotto e la Home («Allenamento rimesso da fare»), che ha
 * una sua logica ma lo stesso aspetto. `alzato` la sposta sopra la pillola
 * «Modalità Offline» della Home.
 */
export function AvvisoAnnulla({ testo, icona: Icona = null, onAnnulla = null, alzato = false }) {
  return createPortal(
    <div className={`fixed inset-x-0 z-[160] px-4 flex justify-center pointer-events-none ${alzato
      ? 'bottom-[calc(var(--altezza-navbar)+5.5rem)]' : 'bottom-[calc(var(--altezza-navbar)+.5rem)]'}`}>
      <div role="status" aria-live="polite"
        className={`pointer-events-auto max-w-sm w-full flex items-center gap-3 rounded-2xl pl-4 ${onAnnulla ? 'pr-1.5 py-1.5' : 'pr-4 py-3'} bg-[#262626]/95 border border-[#3a3a3a] backdrop-blur-xl shadow-[0_12px_32px_-12px_rgba(0,0,0,.9)] velo-in`}>
        {Icona && <Icona size={16} className="text-gray-400 shrink-0" aria-hidden="true" />}
        <p className="flex-1 min-w-0 text-[13.5px] font-semibold text-white leading-snug">{testo}</p>
        {onAnnulla && (
          <button type="button" onClick={onAnnulla}
            className="min-h-11 px-4 rounded-xl text-[13.5px] font-extrabold text-brand hover:bg-white/[.06] transition shrink-0">
            Annulla
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}

/** Montato una sola volta in App.jsx: riceve gli avvisi da mostraAvviso(). */
export function AvvisoHost() {
  const [avviso, setAvviso] = useState(null)
  const corrente = useRef(null)
  const orologio = useRef(null)

  // Chiude l'avviso in corso; `compi` fa partire la sua azione rimandata.
  const chiudi = (compi) => {
    const a = corrente.current
    clearTimeout(orologio.current)
    corrente.current = null
    setAvviso(null)
    if (a && compi) a.onScade?.()
  }

  useEffect(() => registraAvvisoHost((nuovo) => {
    // Uno alla volta: quello di prima, se aveva un'azione in attesa, si compie.
    chiudi(true)
    corrente.current = nuovo
    setAvviso(nuovo)
    orologio.current = setTimeout(() => chiudi(true), nuovo.durata)
  }), [])
  // Chiudendo l'app con un avviso aperto, l'azione parte lo stesso.
  useEffect(() => () => { clearTimeout(orologio.current); corrente.current?.onScade?.() }, [])

  if (!avviso) return null
  const annulla = avviso.onAnnulla ? () => { const a = corrente.current; chiudi(false); a?.onAnnulla?.() } : null
  return <AvvisoAnnulla key={avviso.testo} testo={avviso.testo} icona={avviso.icona} onAnnulla={annulla} />
}
