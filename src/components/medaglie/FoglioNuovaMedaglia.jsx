// «Nuova medaglia»: una volta, all'apertura della Home, per le medaglie (o i
// livelli) presi dall'ultima volta su questo dispositivo. Stile dei modali.
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Sparkles } from 'lucide-react'
import Scudo from './Scudo'
import { useUscita } from './useUscita'
import { completa, sigla } from './scudoDati'
import { vibraSuccesso } from '../../lib/aptica'
import { CARD, BOTTONE_BRAND, TITOLO_MODALE, TESTO_MODALE } from '../../lib/stiliCard'

export default function FoglioNuovaMedaglia({ nuove, onChiudi }) {
  useEffect(() => { vibraSuccesso() }, [])
  const [uscendo, esci] = useUscita(onChiudi)
  const lista = nuove.map(completa)
  const prima = lista[0]
  return createPortal(
    <div className={`fixed inset-0 bg-black/85 z-[150] flex items-center justify-center p-4 ${uscendo ? 'velo-esce' : 'velo-in'}`}>
      <div role="dialog" aria-modal="true" aria-label="Nuova medaglia"
        className={`${CARD} w-full max-w-sm px-6 py-7 flex flex-col items-center gap-4 ${uscendo ? 'modal-esce' : 'modal-transition'} text-center max-h-[calc(100dvh-2rem)] overflow-y-auto hide-scrollbar`}>
        <div className="w-full flex justify-between items-start -mb-3">
          <Sparkles className="text-brand" size={22} aria-hidden="true" />
          <button type="button" aria-label="Chiudi" onClick={esci}
            className="tocco-ampio w-9 h-9 rounded-full bg-white/[.06] grid place-items-center text-gray-400 hover:text-white">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <Scudo medaglia={prima} size={110} />
        <div>
          <p className="text-[11px] uppercase tracking-wider font-black text-brand">{lista.length > 1 ? `${lista.length} nuove medaglie` : 'Nuova medaglia'}</p>
          <h2 className={`${TITOLO_MODALE} mt-1`}>{prima.titolo} · {sigla(prima, true)}</h2>
          <p className={`${TESTO_MODALE} mt-1`}>{prima.descrizione}</p>
        </div>
        {lista.length > 1 && (
          <div className="flex gap-2 justify-center flex-wrap">
            {lista.slice(1).map(m => <Scudo key={m.id} medaglia={m} size={44} />)}
          </div>
        )}
        <button type="button" onClick={esci} className={`${BOTTONE_BRAND} w-full`}>Grande!</button>
      </div>
    </div>, document.body)
}
