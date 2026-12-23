import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useBottomSheet } from '../useBottomSheet'
import { VETRO } from '../lib/stiliCard'
import { nomeTipoAttivita, fonteVisibile } from '../lib/attivitaGarmin'
import { dataBreve } from '../lib/spostaAllenamento'
import DettagliCorsa from './corsa/DettagliCorsa'

/**
 * «Vedi la corsa»: i dettagli di una corsa dell'orologio (Garmin), letti da
 * `garmin_attivita.dati.dettagli` (src/lib/corsaGarmin.js). In quest'ordine:
 * programma e realtà (se la corsa era un allenamento mandato all'orologio),
 * forma del percorso, numeri, grafico, parziali, giri (se più di uno e non già
 * nel confronto). Una corsa a ripetute senza programma mostra i passi
 * riconosciuti dal ritmo (src/lib/passiCorsa.js) subito dopo i numeri, al posto
 * della lista dei giri. Ogni parte che non ha dati non compare: nessun riquadro vuoto.
 *
 * ⚠️ Pigro dappertutto (`lazy()`): la scheda e il calendario non devono
 * portarsi dietro grafici e tabelle (CLAUDE.md §2).
 * ⚠️ Dal calendario la riga arriva SENZA i dettagli (`leggiAttivitaPeriodo`
 * legge solo `dettagli_v`): il foglio li scarica all'apertura con
 * `leggiDettagli(attivita)` (Garmin o Apple Watch), mostrando intanto i numeri del riepilogo. Se la
 * lettura fallisce lo dice, e il foglio resta.
 * ⚠️ Il tasto indietro di Android lo chiude perché ha la X «Chiudi»
 * (src/lib/indietroAndroid.js).
 */
export default function FoglioCorsaGarmin({ attivita, onChiudi, leggiDettagli }) {
  const { chiudi, maniglia, stileFoglio, stileVelo, classeFoglio, classeVelo } = useBottomSheet(onChiudi)
  const titolo = nomeTipoAttivita(attivita?.tipo)
  const giorno = dataBreve(String(attivita?.giorno || '').slice(0, 10))
  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col justify-end">
      <div aria-hidden="true" onClick={chiudi} className={`absolute inset-0 bg-black/85 ${classeVelo}`} style={stileVelo} />
      <div role="dialog" aria-modal="true" aria-label={`${fonteVisibile(attivita)} · ${titolo}`}
        className={`relative w-full max-w-2xl mx-auto bg-[#1e1e1e] border-t border-[#2a2a2a] rounded-t-3xl px-4
                    pb-[calc(1rem+env(safe-area-inset-bottom))] max-h-[90dvh] flex flex-col
                    shadow-[0_-20px_50px_-12px_rgba(0,0,0,.85)] ${classeFoglio}`}
        style={stileFoglio}>
        <button type="button" aria-label="Trascina giù per chiudere" {...maniglia}
          className="w-full pt-3 pb-2.5 flex justify-center touch-none cursor-grab group shrink-0">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-white/20 group-hover:bg-white/35" />
        </button>

        <div className="flex items-center gap-3 pb-3 shrink-0">
          <div className="flex-1 min-w-0">
            <h2 className="text-[17px] font-extrabold tracking-[-.015em] text-white truncate">{titolo}</h2>
            {/* La fonte attaccata ai dati: linee guida di marchio Garmin. */}
            <p className="text-[12px] text-gray-500 truncate">
              <span>{fonteVisibile(attivita)}</span>{giorno && <span> · {giorno}</span>}
            </p>
          </div>
          <button type="button" aria-label="Chiudi" onClick={chiudi}
            className={`shrink-0 w-10 h-10 rounded-full ${VETRO} flex items-center justify-center text-gray-200 hover:text-white transition`}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto overflow-x-hidden overscroll-y-contain hide-scrollbar flex flex-col gap-4 pb-2">
          <DettagliCorsa attivita={attivita} leggiDettagli={leggiDettagli} />
        </div>
      </div>
    </div>,
    document.body
  )
}
