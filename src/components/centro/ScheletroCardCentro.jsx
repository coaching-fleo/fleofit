// La card del centro mentre si carica (review UX del 20/12/2026): stessa
// cornice e stesse tre righe di testo della card vera, scritte in trasparente,
// così l'altezza coincide per costruzione e la Home non salta quando arriva.
// Sta fuori da CardCentro perché fa da `fallback` al suo caricamento pigro.
import { CARD } from '../../lib/stiliCard'

const BARRA = 'text-transparent rounded-md bg-white/[.06] animate-pulse motion-reduce:animate-none w-fit select-none'

export default function ScheletroCardCentro({ nome = 'Il tuo centro' }) {
  return (
    <div aria-hidden="true" data-scheletro-centro className={`${CARD} relative overflow-hidden mt-3 p-4 flex items-center gap-3`}>
      <span className="flex-1 min-w-0">
        <span className="block text-[12px] font-bold uppercase tracking-wider text-brand/60 truncate">{nome}</span>
        <span className={`mt-1 block text-[15px] font-black ${BARRA}`}>Prossima lezione: lun 1 gen</span>
        <span className={`block text-[13px] ${BARRA}`}>Titolo del workout</span>
      </span>
      <span className="w-[18px] shrink-0" />
    </div>
  )
}
