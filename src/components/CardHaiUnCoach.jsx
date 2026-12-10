// «Hai un coach?» — la card della Home dell'atleta senza coach (spec
// registrazione aperta §7) e il foglio del codice che apre. Pigra: sta fuori
// dal chunk d'ingresso (`index`, limite 620 KB).
import { useState, lazy, Suspense } from 'react'
import { ChevronRight, UserPlus } from 'lucide-react'
import { CARD } from '../lib/stiliCard'
import { createPortal } from 'react-dom'
import { CustomAlert } from './CustomModals'

const FoglioCollegaCoach = lazy(() => import('./FoglioCollegaCoach'))

// `anteprima`: lo staff in «Anteprima come atleta» (10/12/2026) vede la card
// com'è, ma il tocco non apre le caselle: `collega_coach` rifiuta lo staff, e
// il foglio finirebbe in un errore. Al suo posto un avviso che lo spiega.
// `compatta`: la riga tratteggiata in fondo alla Home del giorno 1 senza coach
// (proposta D, 10/12/2026) — lì è un'uscita, non il centro della pagina.
export default function CardHaiUnCoach({ anteprima = false, compatta = false }) {
  const [aperto, setAperto] = useState(false)
  return (
    <>
      {compatta ? (
        <button type="button" onClick={() => setAperto(true)} aria-label="Hai un coach?"
          className="flex w-full items-center gap-3 rounded-[18px] border border-dashed border-white/[.14] px-4 py-3.5 text-left transition hover:border-brand/40 active:scale-[.99]">
          <UserPlus size={18} className="shrink-0 text-muted" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-extrabold text-white">Hai un coach?</span>
            <span className="block text-[12px] font-medium text-muted">Inserisci il suo codice e ti assegna gli allenamenti</span>
          </span>
          <ChevronRight size={17} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
        </button>
      ) : (
        <button onClick={() => setAperto(true)} aria-label="Hai un coach?"
          className={`${CARD} flex w-full items-center gap-4 p-[18px] text-left transition hover:border-brand/40 active:scale-[.99]`}>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-black tracking-[-.02em] text-white">Hai un coach?</span>
            <span className="mt-1 block text-[12.5px] font-medium leading-[1.4] text-muted">
              Inserisci il suo codice e vi collegate: da quel momento ti assegna gli allenamenti.
            </span>
          </span>
          <ChevronRight size={17} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
        </button>
      )}
      {aperto && anteprima && (
        createPortal(<CustomAlert onClose={() => setAperto(false)} info={{ type: 'success', title: 'Sei in anteprima',
          message: "Qui l'atleta senza coach scrive il codice del suo coach e vi collegate. In anteprima non ci si collega: per tornare alla vista coach vai in Impostazioni." }} />,
        document.body)
      )}
      {aperto && !anteprima && (
        <Suspense fallback={null}>
          <FoglioCollegaCoach onChiudi={() => setAperto(false)} />
        </Suspense>
      )}
    </>
  )
}
