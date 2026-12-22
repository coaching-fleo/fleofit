import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { registraAvvisoHost } from '../lib/avviso'

/**
 * La pillola in basso, sopra la tab bar: il testo e, se c'è, «Annulla».
 * La usano l'host qui sotto e la Home («Allenamento rimesso da fare»), che ha
 * una sua logica ma lo stesso aspetto. `alzato` la sposta sopra la pillola
 * «Modalità Offline» della Home.
 */
// Sopra la barra delle azioni ancorata, se la pagina ne ha una (la scheda del
// workout, il builder): l'avviso non copre mai il bottone principale (principio 35,
// review del 21/12/2026). Senza barra resta sopra la tab bar.
function sopraBarra() {
  if (typeof document === 'undefined') return null
  const barra = document.querySelector('[data-barra-azioni]')
  if (!barra) return null
  const r = barra.getBoundingClientRect()
  if (!r.height || r.top >= window.innerHeight) return null
  return Math.round(window.innerHeight - r.top + 8)
}

export function AvvisoAnnulla({ testo, icona: Icona = null, onAnnulla = null, alzato = false, uscendo = false }) {
  // Misurata una volta, quando l'avviso compare (l'host lo rimonta a ogni testo).
  const [sopra] = useState(() => (alzato ? null : sopraBarra()))
  return createPortal(
    <div style={sopra != null ? { bottom: sopra } : undefined}
      className={`fixed inset-x-0 z-[160] px-4 flex justify-center pointer-events-none ${sopra != null ? '' : alzato
      ? 'bottom-[calc(var(--altezza-navbar)+5.5rem)]' : 'bottom-[calc(var(--altezza-navbar)+.5rem)]'}`}>
      <div role="status" aria-live="polite"
        className={`pointer-events-auto max-w-sm w-full flex items-center gap-3 rounded-2xl pl-4 ${onAnnulla ? 'pr-1.5 py-1.5' : 'pr-4 py-3'} bg-[#262626]/95 border border-[#3a3a3a] backdrop-blur-xl shadow-[0_12px_32px_-12px_rgba(0,0,0,.9)] ${uscendo ? 'avviso-esce' : 'avviso-entra'}`}>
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

// Quanto dura l'uscita animata (.avviso-esce in index.css): l'host smonta dopo.
export const USCITA_AVVISO = 180

/** Montato una sola volta in App.jsx: riceve gli avvisi da mostraAvviso(). */
export function AvvisoHost() {
  const [avviso, setAvviso] = useState(null)
  const [uscendo, setUscendo] = useState(false)
  const corrente = useRef(null)
  const orologio = useRef(null)
  const uscita = useRef(null)

  // Chiude l'avviso in corso; `compi` fa partire la sua azione rimandata.
  // `anima`: esce scendendo invece di sparire (non quando ne arriva un altro).
  const chiudi = (compi, anima = true) => {
    const a = corrente.current
    clearTimeout(orologio.current)
    clearTimeout(uscita.current)
    corrente.current = null
    if (a && compi) a.onScade?.()
    if (a && anima) {
      setUscendo(true)
      uscita.current = setTimeout(() => { setAvviso(null); setUscendo(false) }, USCITA_AVVISO)
    } else {
      setAvviso(null)
      setUscendo(false)
    }
  }

  useEffect(() => registraAvvisoHost((nuovo) => {
    // Uno alla volta: quello di prima, se aveva un'azione in attesa, si compie.
    chiudi(true, false)
    corrente.current = nuovo
    setAvviso(nuovo)
    orologio.current = setTimeout(() => chiudi(true), nuovo.durata)
  }), [])
  // Chiudendo l'app con un avviso aperto, l'azione parte lo stesso.
  useEffect(() => () => { clearTimeout(orologio.current); clearTimeout(uscita.current); corrente.current?.onScade?.() }, [])
  // E anche quando l'app va in secondo piano: iOS e Android possono chiuderla lì
  // senza smontare niente, e un'azione rimandata (la push di un'assegnazione) andrebbe persa.
  useEffect(() => {
    const via = () => { if (document.visibilityState === 'hidden' && corrente.current) chiudi(true, false) }
    document.addEventListener('visibilitychange', via)
    return () => document.removeEventListener('visibilitychange', via)
  }, [])

  if (!avviso) return null
  // Durante l'uscita il bottone resta (niente salto di forma) ma non fa più niente.
  const annulla = avviso.onAnnulla ? () => { const a = corrente.current; if (!a) return; chiudi(false); a.onAnnulla?.() } : null
  return <AvvisoAnnulla key={avviso.testo} testo={avviso.testo} icona={avviso.icona} onAnnulla={annulla} uscendo={uscendo} />
}
