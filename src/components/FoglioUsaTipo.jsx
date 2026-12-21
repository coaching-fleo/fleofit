import { createPortal } from 'react-dom'
import { Layers, X } from 'lucide-react'
import { BOLLA_MODALE, BOTTONE_QUIETO, CARTA_MODALE, TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA } from '../lib/stiliCard'
import { CtaPrimaria } from './CreaWorkoutUI'

/**
 * «Allenamenti tipo» (16/12/2026): il coach ne tocca uno in un foglio
 * «Aggiungi» di un workout che ha già dei contenuti, e qui sceglie se metterlo
 * in coda o al posto di quello che c'è. Con il workout vuoto questo foglio non
 * si apre: i pezzi entrano e basta (decisione 5 della spec).
 *
 * «Sostituisci tutto» toglie solo blocchi, fasi o gruppi: titolo, data, atleti
 * e note restano. Lo fa chi lo apre (`onScegli('coda' | 'sostituisci')`).
 *
 * Stesso stile di `FoglioSalvaModello` (FoglioModello.jsx).
 * ⚠️ z-[110]: sopra il builder (z-[60]) e i fogli di aggiunta che si stanno
 * chiudendo, sotto gli alert (z-[150]).
 * ⚠️ Il tasto indietro di Android lo chiude perché ha la X «Chiudi» e il
 * bottone «Annulla» (src/lib/indietroAndroid.js).
 */
export default function FoglioUsaTipo({ nome, onScegli, onChiudi }) {
  return createPortal(
    <div className="fixed inset-0 bg-black/85 z-[110] flex items-center justify-center p-4 velo-in" onClick={onChiudi}>
      <div role="dialog" aria-modal="true" aria-label="Usa l'allenamento"
        className={`${CARTA_MODALE} relative`} onClick={e => e.stopPropagation()}>
        <button type="button" aria-label="Chiudi" onClick={onChiudi}
          className="tocco-ampio absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-gray-400 hover:text-white">
          <X size={18} />
        </button>
        <div className={`${BOLLA_MODALE} ${TONO_BOLLA.avviso}`}><Layers size={26} aria-hidden="true" /></div>
        <h2 className={`${TITOLO_MODALE} break-words`}>{nome}</h2>
        <p className={TESTO_MODALE}>
          Il workout ha già dei contenuti. Lo metti dopo quelli che ci sono, o al loro posto?
          Nome, data e note restano.
        </p>

        <div className="flex flex-col gap-2.5 mt-2">
          <CtaPrimaria onClick={() => onScegli('coda')}>Aggiungi in coda</CtaPrimaria>
          <button type="button" onClick={() => onScegli('sostituisci')} className={BOTTONE_QUIETO}>Sostituisci tutto</button>
          <button type="button" onClick={onChiudi}
            className="w-full min-h-[48px] text-[15px] font-bold text-gray-400 hover:text-white">
            Annulla
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
