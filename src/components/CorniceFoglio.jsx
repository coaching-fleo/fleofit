// CorniceFoglio.jsx — la cornice dei fogli del Centro (05/12/2026).
//
// È la cornice del foglio dei feedback della Home (FoglioListaCoach), copiata
// e non importata: regola del committente, ogni foglio nuovo riusa quello
// stile. Dal basso sul telefono con useBottomSheet (trascinamento, Esc,
// pagina sotto ferma), a destra sul desktop (`laterale`).
// ⚠️ La X ha aria-label="Chiudi": è ciò che il tasto indietro di Android cerca
// (src/lib/indietroAndroid.js).
// I fogli già esistenti NON sono stati riscritti su questa cornice.
// `bloccata`: niente chiude (X spenta, velo, Esc, trascinamento) — un foglio
// che sta salvando. `onInizioChiusura`: al primo tocco che chiude, prima
// dell'uscita animata (`onChiudi` arriva a uscita finita).
// `children` può essere una funzione `(chiudi) => …`: un bottone «Annulla» nel
// corpo chiude con la stessa uscita animata della X.

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useBottomSheet } from '../useBottomSheet'
import { battito } from '../lib/aptica'

// Chi non dice `laterale` segue la versione desktop: la classe `desktop` su <html>, che App.jsx
// accende con la regola di useDesktop (coach, finestra ≥ 900px). Prima i fogli delle settimane e
// di Modelli uscivano sul PC dal basso, larghi quanto lo schermo (prova del 21/12/2026).
// `laterale={false}` resta il foglio del telefono anche sul PC.
const suDesktop = () => typeof document !== 'undefined' && document.documentElement.classList.contains('desktop')

// `guida`: il `data-guida` del tutorial sul foglio intero, titolo compreso (il fumetto
// si appoggia sopra il foglio, non sopra il suo titolo).
export default function CorniceFoglio({ titolo, sottotitolo, laterale: lateraleChiesto, z = 'z-[100]', onChiudi, bloccata = false, onInizioChiusura, guida, children }) {
  const laterale = lateraleChiesto ?? suDesktop()
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi, { bloccato: bloccata, onInizioChiusura })
  useEffect(() => { battito() }, [])

  const posizione = laterale
    ? 'right-0 top-0 bottom-0 w-[440px] max-w-full rounded-l-3xl border-l'
    : 'left-0 right-0 bottom-0 max-h-[88vh] rounded-t-3xl border-t pb-[env(safe-area-inset-bottom)]'

  return createPortal(
    <div className={`fixed inset-0 ${z}`}>
      <div className={`absolute inset-0 bg-black/60 ${classeVelo}`} style={stileVelo} onClick={chiudi} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label={titolo} data-guida={guida}
        className={`absolute ${posizione} bg-gradient-to-b from-[#1b1b1e] to-[#141416] border-white/[.08] flex flex-col
                    shadow-[0_-24px_60px_-12px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,255,255,.07)] ${laterale ? '' : classeFoglio}`}
        style={laterale ? undefined : stileFoglio}>
        {!laterale && (
          <div {...maniglia} data-maniglia className="pt-2.5 pb-1 flex justify-center cursor-grab" aria-hidden="true">
            <span className="w-10 h-1.5 rounded-full bg-white/[.16]" />
          </div>
        )}
        <div className={`px-4 ${laterale ? 'pt-6' : 'pt-2'} flex items-start justify-between gap-3`}>
          <div className="min-w-0">
            <h2 className="text-[19px] font-black tracking-[-.02em] text-white">{titolo}</h2>
            {sottotitolo && <p className="mt-0.5 text-[13px] font-semibold text-gray-400">{sottotitolo}</p>}
          </div>
          <button type="button" onClick={chiudi} aria-label="Chiudi" disabled={bloccata}
            className="tocco-ampio disabled:opacity-40 shrink-0 w-9 h-9 rounded-full bg-white/[.07] shadow-[inset_0_1px_0_rgba(255,255,255,.08)] text-gray-300 flex items-center justify-center hover:text-white">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="mt-3 px-4 pb-5 flex-1 overflow-y-auto">{typeof children === 'function' ? children(chiudi) : children}</div>
      </div>
    </div>,
    document.body,
  )
}
