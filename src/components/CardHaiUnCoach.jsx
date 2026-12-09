// «Hai un coach?» — la card della Home dell'atleta senza coach (spec
// registrazione aperta §7) e il foglio del codice che apre. Pigra: sta fuori
// dal chunk d'ingresso (`index`, limite 620 KB).
import { useState, lazy, Suspense } from 'react'
import { ChevronRight } from 'lucide-react'
import { CARD } from '../lib/stiliCard'

const FoglioCollegaCoach = lazy(() => import('./FoglioCollegaCoach'))

export default function CardHaiUnCoach() {
  const [aperto, setAperto] = useState(false)
  return (
    <>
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
      {aperto && (
        <Suspense fallback={null}>
          <FoglioCollegaCoach onChiudi={() => setAperto(false)} />
        </Suspense>
      )}
    </>
  )
}
