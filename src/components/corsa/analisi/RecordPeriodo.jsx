import { Riquadro } from '../../AnalisiUI'
import { RIGA } from '../../../lib/stiliCard'
import { testoTempo } from './formato'

/**
 * I record del periodo (`recordPeriodo` di analisiCorsa.js): 1 km, 5 km, 10 km
 * e mezza. Accanto il migliore degli ultimi dodici mesi, o «Migliore
 * dell'anno» in verde se è proprio questo. Non «di sempre»: le corse lette
 * arrivano a un anno fa, e un record di sempre da un anno di dati sarebbe inventato.
 * `recordB`: quelli dell'altro lato del confronto, in giallo sotto il tempo.
 */
export default function RecordPeriodo({ record, recordAnno, recordB = null }) {
  return (
    <Riquadro titolo="Record del periodo" spiega="Dai tempi al km: senza parziali una corsa non entra nei record.">
      <div className="grid grid-cols-2 gap-2.5">
        {record.map((r, i) => {
          const anno = recordAnno?.[i]?.tempo_s ?? null
          const migliore = r.tempo_s !== null && anno !== null && Math.abs(r.tempo_s - anno) < 0.5
          return (
            <div key={r.nome} className={`${RIGA} p-3 min-w-0`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">{r.nome}</p>
              <p className="text-[19px] font-black text-white tabular-nums">{testoTempo(r.tempo_s)}</p>
              {recordB && <p className="text-[13px] font-bold text-brand tabular-nums">{testoTempo(recordB[i]?.tempo_s)}</p>}
              {migliore
                ? <p className="text-[11.5px] font-bold text-green-500">Migliore dell'anno</p>
                : <p className="text-[11.5px] text-gray-500 tabular-nums">Nell'anno: {testoTempo(anno)}</p>}
            </div>
          )
        })}
      </div>
    </Riquadro>
  )
}
