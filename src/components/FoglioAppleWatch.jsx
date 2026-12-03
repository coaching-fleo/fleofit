// FoglioAppleWatch.jsx — il foglio del collegamento Apple Watch (Impostazioni).
// Spento: il testo del consenso, «Collega Apple Watch», l'informativa.
// Acceso: «Collegato dal …» e «Scollega».
// SOLA PRESENTAZIONE: Salute e l'interruttore locale li gestisce la pagina.
// ⚠️ La X ha aria-label «Chiudi»: così il tasto indietro di Android trova il foglio.

import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useBottomSheet } from '../useBottomSheet'
import { VETRO } from '../lib/stiliCard'
import { TESTO_CONSENSO_APPLE } from '../lib/appleWatch'
import { dataCollegamento } from '../lib/garmin'
import { NOME_APP } from '../lib/marchio'

export default function FoglioAppleWatch({ acceso, attivatoAt, occupato = false, onAccendi, onSpegni, onInformativa, onChiudi }) {
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi)
  const data = dataCollegamento(attivatoAt)

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col justify-end">
      <div aria-hidden="true" onClick={chiudi} className={`absolute inset-0 bg-black/85 ${classeVelo}`} style={stileVelo} />
      <div role="dialog" aria-modal="true" aria-label="Apple Watch"
        className={`relative w-full max-w-2xl mx-auto bg-[#1e1e1e] border-t border-[#2a2a2a] rounded-t-3xl px-4
                    pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[85dvh] flex flex-col
                    shadow-[0_-20px_50px_-12px_rgba(0,0,0,.85)] ${classeFoglio}`}
        style={stileFoglio}>
        <button type="button" aria-label="Trascina giù per chiudere" {...maniglia}
          className="w-full pt-3 pb-2.5 flex justify-center touch-none cursor-grab group shrink-0">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-white/20 group-hover:bg-white/35" />
        </button>

        <div className="flex items-center gap-3 pb-3 shrink-0">
          <h2 className="flex-1 min-w-0 text-[17px] font-extrabold tracking-[-.015em] text-white truncate">Apple Watch</h2>
          <button type="button" aria-label="Chiudi" onClick={chiudi}
            className={`shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200 hover:text-white transition`}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain hide-scrollbar flex flex-col gap-3 pb-2">
          {acceso ? (
            <>
              <div className="rounded-2xl bg-white/[.05] border border-white/[.08] p-3.5">
                <p className="text-[15px] font-bold text-white">{data ? `Collegato dal ${data}` : 'Collegato'}</p>
              </div>
              <button type="button" onClick={onSpegni} disabled={occupato}
                className="w-full py-3 rounded-xl bg-white/[.06] border border-white/[.1] text-[15px] font-bold text-red-500
                           hover:bg-white/[.1] transition disabled:opacity-50">
                {occupato ? 'In corso…' : 'Scollega'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-200 leading-relaxed">{TESTO_CONSENSO_APPLE}</p>
              <p className="text-xs text-muted leading-relaxed">
                Se dopo un allenamento non arriva niente: Salute → Condivisione → App → {NOME_APP}, e accendi tutto.
              </p>
              <button type="button" onClick={onInformativa}
                className="self-start text-sm font-semibold text-brand underline underline-offset-4 hover:brightness-110">
                Leggi l'informativa
              </button>
              <button type="button" onClick={onAccendi} disabled={occupato}
                className="w-full mt-1 py-3.5 bg-brand text-black font-bold rounded-xl hover:brightness-110 transition
                           disabled:opacity-40 flex justify-center items-center">
                {occupato ? 'Un attimo…' : 'Collega Apple Watch'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
