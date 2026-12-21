// «Hai un coach?» — la card della Home dell'atleta senza coach (spec
// registrazione aperta §7) e il foglio del codice che apre. Pigra: sta fuori
// dal chunk d'ingresso (`index`, limite 620 KB).
//
// Dal 21/12/2026 si chiude con la X (regola in src/lib/cardCoach.js): torna una
// volta dopo 30 giorni, alla seconda chiusura resta solo la riga del Profilo.
// L'avviso con «Annulla» dice dove ritrovarla.
//
// Il movimento (principi UX: uscita più svelta dell'entrata, niente salti):
// - la card sfuma e si stringe appena (120 ms, ease-in) mentre lo spazio si
//   richiude (240 ms, ease-in-out: chi sta sotto si sposta da un punto a un altro);
// - si richiude anche lo spazio fra le card (`gap-3.5` dei contenitori della
//   Home, 14 px) con un margine negativo: senza, a fine corsa la pagina scattava;
// - chiusa resta montata, a altezza zero e `inert`, così «Annulla» la riapre
//   con lo stesso movimento al contrario, anche a metà corsa.
// ⚠️ L'opacità sta sul blocco INTERNO: quello esterno è figlio di `.cascata`, la
// cui animazione d'entrata (`both`) tiene ferma l'opacità a 1.
import { useState, lazy, Suspense } from 'react'
import { ChevronRight, UserPlus, X } from 'lucide-react'
import { CARD } from '../lib/stiliCard'
import { createPortal } from 'react-dom'
import { CustomAlert } from './CustomModals'
import { leggiJson, scriviJson } from '../lib/offlineQueue'
import { mostraAvviso } from '../lib/avviso'
import {
  chiaveCardCoach, cardCoachVisibile, chiudiCardCoach, testoChiusuraCardCoach,
} from '../lib/cardCoach'

const FoglioCollegaCoach = lazy(() => import('./FoglioCollegaCoach'))

const SPAZIO_FRA_CARD = '14px'
const CURVA_SPOSTA = 'cubic-bezier(0.65, 0, 0.35, 1)'
const CURVA_ENTRA = 'cubic-bezier(0.16, 1, 0.3, 1)'

// `anteprima`: lo staff in «Anteprima come atleta» (10/12/2026) vede la card
// com'è, ma il tocco non apre le caselle: `collega_coach` rifiuta lo staff, e
// il foglio finirebbe in un errore. Al suo posto un avviso che lo spiega.
// `compatta`: la riga tratteggiata in fondo alla Home del giorno 1 senza coach
// (proposta D, 10/12/2026) — lì è un'uscita, non il centro della pagina.
// `userId`: senza, la card non si può chiudere (non saprebbe per chi ricordarlo).
export default function CardHaiUnCoach({ anteprima = false, compatta = false, userId = null }) {
  const [aperto, setAperto] = useState(false)
  const chiave = userId ? chiaveCardCoach(userId) : null
  // Deciso una volta, all'apertura della Home: chiusa adesso resta montata.
  const [visibile] = useState(() => !chiave || cardCoachVisibile(leggiJson(chiave, null)))
  const [chiusa, setChiusa] = useState(false)

  if (!visibile) return null

  const chiudi = () => {
    if (!chiave || chiusa) return
    const prima = leggiJson(chiave, null)
    const dopo = chiudiCardCoach(prima)
    scriviJson(chiave, dopo)
    setChiusa(true)
    mostraAvviso({
      testo: testoChiusuraCardCoach(dopo),
      onAnnulla: () => {
        if (prima) scriviJson(chiave, prima)
        else { try { globalThis.localStorage?.removeItem(chiave) } catch { /* Safari privato */ } }
        setChiusa(false)
      },
    })
  }

  // La X: icona piccola, area di tocco 44×44.
  const bottoneChiudi = chiave && (
    <button type="button" onClick={chiudi} aria-label="Nascondi «Hai un coach?»"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#5b6070] transition hover:text-white active:scale-90">
      <X size={16} aria-hidden="true" />
    </button>
  )

  return (
    <>
      <div data-card-coach={chiusa ? 'chiusa' : 'aperta'} aria-hidden={chiusa || undefined} inert={chiusa || undefined}
        className="grid motion-reduce:!transition-none"
        style={{
          gridTemplateRows: chiusa ? '0fr' : '1fr',
          marginBottom: chiusa ? `-${SPAZIO_FRA_CARD}` : '0px',
          transition: `grid-template-rows 240ms ${CURVA_SPOSTA}, margin-bottom 240ms ${CURVA_SPOSTA}`,
        }}>
        <div className="min-h-0 overflow-hidden">
        <div className="origin-top motion-reduce:!transition-none" style={{
          opacity: chiusa ? 0 : 1,
          transform: chiusa ? 'scale(0.97)' : 'none',
          transition: chiusa
            ? 'opacity 120ms ease-in, transform 200ms ease-in'
            : `opacity 200ms ease-out 60ms, transform 280ms ${CURVA_ENTRA} 60ms`,
        }}>
          {compatta ? (
            <div className="flex w-full items-center rounded-[18px] border border-dashed border-white/[.14] transition hover:border-brand/40">
              <button type="button" onClick={() => setAperto(true)} aria-label="Hai un coach?"
                className={`flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-4 text-left active:scale-[.99] ${chiave ? 'pr-1' : 'pr-4'}`}>
                <UserPlus size={18} className="shrink-0 text-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-extrabold text-white">Hai un coach?</span>
                  <span className="block text-[12px] font-medium text-muted">Collegati con il suo codice e ricevi i suoi allenamenti.</span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
              </button>
              {bottoneChiudi && <span className="pr-1.5">{bottoneChiudi}</span>}
            </div>
          ) : (
            <div className={`${CARD} flex w-full items-start transition hover:border-brand/40`}>
              <button type="button" onClick={() => setAperto(true)} aria-label="Hai un coach?"
                className={`flex min-w-0 flex-1 items-center gap-4 self-stretch py-[18px] pl-[18px] text-left active:scale-[.99] ${chiave ? 'pr-1' : 'pr-[18px]'}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-black tracking-[-.02em] text-white">Hai un coach?</span>
                  <span className="mt-1 block text-[12.5px] font-medium leading-[1.4] text-muted">
                    Inserisci il suo codice e vi collegate: da quel momento ti assegna gli allenamenti.
                  </span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-[#5b6070]" aria-hidden="true" />
              </button>
              {bottoneChiudi && <span className="pr-1.5 pt-1.5">{bottoneChiudi}</span>}
            </div>
          )}
        </div>
        </div>
      </div>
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
