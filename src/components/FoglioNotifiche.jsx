import { createPortal } from 'react-dom'
import { X, BellRing } from 'lucide-react'

// Il foglio che propone le notifiche a chi non le ha (19/11/2026). Chi lo apre e
// quando: src/components/InvitoNotifiche.jsx; la cadenza: src/lib/promemoriaNotifiche.js.
//
// La X (`aria-label="Chiudi"`) vale come «Non ora»: è ciò che usa il tasto
// indietro di Android (src/lib/indietroAndroid.js), e anche il velo fa lo stesso.

const TESTI = {
  athlete: {
    titolo: 'Non perderti un allenamento',
    testo: 'Ti avviso quando il coach ti carica un allenamento, la mattina se ne hai uno, e la sera se ti sei dimenticato di segnarlo.',
  },
  coach: {
    titolo: 'Sappi quando si allenano',
    testo: 'Ti avviso subito quando un atleta ti lascia una nota, e la sera ti mando il riepilogo degli allenamenti fatti.',
  },
}

export default function FoglioNotifiche({ ruolo, negate, mostraMai, onAttiva, onNonOra, onMai }) {
  const { titolo, testo } = TESTI[ruolo] || TESTI.athlete

  return createPortal(
    <div className="fixed inset-0 z-[150] flex flex-col justify-end">
      <div className="absolute inset-0 bg-black/70 velo-in" onClick={onNonOra} />
      <div role="dialog" aria-modal="true" aria-labelledby="notifiche-titolo"
        className="relative bg-[#1e1e1e] border-t border-[#2a2a2a] rounded-t-3xl px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] max-h-[85dvh] overflow-y-auto sheet-in">
        <div className="w-10 h-1 rounded-full bg-[#383838] mx-auto mb-4" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <h3 id="notifiche-titolo" className="text-xl font-black tracking-tight text-white flex items-center gap-2 min-w-0">
            <BellRing size={22} className="text-brand shrink-0" aria-hidden="true" /> {titolo}
          </h3>
          <button aria-label="Chiudi" onClick={onNonOra}
            className="shrink-0 w-11 h-11 -mr-1 rounded-full bg-[#2a2a2a] flex items-center justify-center text-gray-300 hover:text-white">
            <X size={20} />
          </button>
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-gray-300">{testo}</p>
        {negate && (
          <p className="mt-2 text-sm text-gray-500">Le notifiche sono spente nelle impostazioni del telefono.</p>
        )}
        <div className="mt-5 flex flex-col gap-2">
          {/* Il «filo d'oro» del «Collega» di Garmin a colori invertiti (07/12/2026):
              giallo pieno, testo nero, filo scuro dentro, senza punto. Niente alone. */}
          <button onClick={onAttiva}
            className="w-full h-[52px] rounded-2xl text-[15.5px] font-black text-black flex justify-center items-center gap-2
                       bg-brand shadow-[inset_0_0_0_1px_rgba(0,0,0,.18)]
                       hover:brightness-105 active:scale-[.98] transition">
            {negate ? 'Apri Impostazioni' : 'Attiva'}
          </button>
          {/* Il secondario come il «Più tardi» di Collega orologio */}
          <button onClick={onNonOra}
            className="w-full h-11 rounded-xl text-[15px] font-semibold text-gray-300 hover:text-white hover:bg-white/[.04] transition">
            Non ora
          </button>
          {mostraMai && (
            <button onClick={onMai} className="w-full min-h-[44px] text-sm font-semibold text-gray-500 hover:text-gray-300">
              Non chiedermelo più
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
