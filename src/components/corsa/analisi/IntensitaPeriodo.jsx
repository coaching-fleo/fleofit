import { Riquadro } from '../../AnalisiUI'
import { COLORI_ZONE, NOMI_ZONE, testoQuota } from './formato'

/**
 * L'intensità del periodo (`intensita` di analisiCorsa.js): i minuti per zona
 * in una barra sola e la quota facile (Z1–Z2), medio (Z3), duro (Z4–Z5).
 * Le zone sono le nostre, dalle soglie stimate: la nota lo dice. Con
 * `zoneNonStimate` (FC sì, soglie no) la frase dice che mancano le zone, non la FC.
 */
export default function IntensitaPeriodo({ intensita, zoneNonStimate = false }) {
  const totale = intensita ? intensita.zone.reduce((a, b) => a + b, 0) : 0
  return (
    <Riquadro titolo="Intensità del periodo" spiega="La regola dell'80/20: circa l'80% del tempo a ritmo facile.">
      {intensita && totale > 0 ? (
        <>
          <div role="img" className="flex h-3.5 rounded-full overflow-hidden"
            aria-label={`Minuti per zona: ${NOMI_ZONE.map((n, k) => `${n} ${Math.round(intensita.zone[k])}`).join(', ')}`}>
            {intensita.zone.map((m, k) => <div key={k} style={{ width: `${(m / totale) * 100}%`, background: COLORI_ZONE[k] }} />)}
          </div>
          <p className="mt-2 text-[13px] text-gray-400 tabular-nums">
            Facile <b className="text-white">{testoQuota(intensita.facile / totale)}</b>
            {' · '}Medio <b className="text-white">{testoQuota(intensita.medio / totale)}</b>
            {' · '}Duro <b className="text-white">{testoQuota(intensita.duro / totale)}</b>
          </p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
            {NOMI_ZONE.map((n, k) => (
              <li key={n} className="flex items-center gap-1.5 text-xs text-gray-400">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORI_ZONE[k] }} aria-hidden="true" />{n}
              </li>
            ))}
          </ul>
        </>
      ) : (
        // FC presente ma soglie non stimabili: il problema sono le zone, non la fascia.
        <p className="text-[13px] text-gray-400">
          {zoneNonStimate
            ? 'Per le zone servono più corse con la frequenza cardiaca.'
            : "Per l'intensità servono corse con la frequenza cardiaca."}
        </p>
      )}
      <p className="mt-3 text-[11.5px] text-gray-500">Le zone possono non coincidere con quelle dell'orologio dell'atleta</p>
    </Riquadro>
  )
}
