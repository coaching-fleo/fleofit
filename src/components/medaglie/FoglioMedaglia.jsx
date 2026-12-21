// Il dettaglio di una medaglia: stile dei modali dell'app (FoglioComeStai).
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import Scudo from './Scudo'
import { useUscita } from './useUscita'
import { testoAncora } from '../../lib/medaglie'
import { CARD, TITOLO_MODALE, TESTO_MODALE } from '../../lib/stiliCard'

export default function FoglioMedaglia({ medaglia: m, onChiudi }) {
  const [uscendo, esci] = useUscita(onChiudi)
  const presa = m.livello != null
  const fondo = presa
    ? (m.presaIl ? `Presa il ${format(new Date(`${m.presaIl}T12:00:00`), 'd MMMM yyyy', { locale: it })}` : 'Presa')
    : testoAncora(m)
  return createPortal(
    <div className={`fixed inset-0 bg-black/85 z-[150] flex items-center justify-center p-4 ${uscendo ? 'velo-esce' : 'velo-in'}`} onClick={esci}>
      <div role="dialog" aria-modal="true" aria-label={m.titolo} onClick={e => e.stopPropagation()}
        className={`${CARD} w-full max-w-sm px-6 py-6 flex flex-col gap-4 ${uscendo ? 'modal-esce' : 'modal-transition'}`}>
        <div className="flex justify-end -mb-4">
          <button type="button" aria-label="Chiudi" onClick={esci}
            className="tocco-ampio w-9 h-9 rounded-full bg-white/[.06] grid place-items-center text-gray-400 hover:text-white">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <span className="mx-auto"><Scudo medaglia={m} size={96} /></span>
        <div className="text-center">
          <h2 className={TITOLO_MODALE}>{m.titolo}</h2>
          <p className={`${TESTO_MODALE} mt-1`}>{m.descrizione}</p>
        </div>
        {m.livelli && (
          <div className="flex justify-center gap-2 flex-wrap">
            {m.livelli.map(l => (
              <span key={l} className={`px-3 py-1.5 rounded-full text-[13px] font-bold border ${l <= m.valore ? 'bg-brand/15 text-brand border-brand/40' : 'text-gray-500 border-[#333]'}`}>{l}</span>
            ))}
          </div>
        )}
        <p className="text-center text-[13px] text-gray-400">{fondo}</p>
      </div>
    </div>, document.body)
}
