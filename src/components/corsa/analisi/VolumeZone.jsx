import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { Riquadro } from '../../AnalisiUI'
import { RUNNING } from '../../../lib/colori'
import { COLORI_ZONE, NOMI_ZONE, SENZA_ZONA, testoKm } from './formato'

const settimanaBreve = (g) => format(new Date(`${g}T12:00:00`), 'd MMM', { locale: it })

/**
 * Km a settimana (`settimaneCorsa` di analisiCorsa.js): una barra per
 * settimana, divisa per zona di FC in proporzione ai minuti. Una settimana con
 * corse ma senza FC ha la barra grigia scura: i km ci sono, la zona no.
 * Con `zoneNonStimate` (la FC c'è, le soglie no) le barre sono solo km, in
 * azzurro Running, e una frase dice che mancano le zone: mai «Senza FC», che
 * sarebbe falso. Senza nessuna distanza nel periodo, una frase e niente barre
 * (mai «0 km» né un asse a «1 km» inventato).
 */
export default function VolumeZone({ settimane, zoneNonStimate = false }) {
  const conKm = settimane.some(s => s.km > 0)
  if (!conKm) {
    return (
      <Riquadro titolo="Km a settimana">
        <p className="text-[13px] text-gray-400">Le corse di questo periodo non hanno la distanza.</p>
      </Riquadro>
    )
  }
  const max = Math.max(...settimane.map(s => s.km))
  const senzaFc = !zoneNonStimate && settimane.some(s => s.km > 0 && !s.zone)
  const descrizione = settimane.map(s => `settimana del ${settimanaBreve(s.inizio)}: ${testoKm(s.km)}`).join('; ')
  return (
    <Riquadro titolo="Km a settimana"
      spiega={zoneNonStimate ? null : 'Ogni barra è divisa per zona di frequenza cardiaca.'}>
      <p className="text-[10.5px] text-gray-500 tabular-nums mb-1">{testoKm(max)}</p>
      <div role="img" aria-label={`Km a settimana: ${descrizione}`} className="flex items-end gap-1 h-[120px] border-b border-[#2a2a2a]">
        {settimane.map(s => {
          const minuti = s.zone ? s.zone.reduce((a, b) => a + b, 0) : 0
          return (
            <div key={s.inizio} className="flex-1 h-full flex items-end min-w-0">
              {s.km > 0 && (
                <div className="w-full flex flex-col-reverse rounded-t-md overflow-hidden" style={{ height: `${(s.km / max) * 100}%` }}>
                  {zoneNonStimate
                    ? <div className="h-full" style={{ background: RUNNING }} />
                    : s.zone && minuti > 0
                      ? s.zone.map((m, k) => <div key={k} style={{ height: `${(m / minuti) * 100}%`, background: COLORI_ZONE[k] }} />)
                      : <div className="h-full" style={{ background: SENZA_ZONA }} />}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="flex justify-between mt-1.5 text-[10.5px] text-gray-500 tabular-nums">
        <span>{settimanaBreve(settimane[0].inizio)}</span>
        <span>{settimanaBreve(settimane.at(-1).inizio)}</span>
      </div>
      {zoneNonStimate ? (
        <p className="mt-2 text-[12px] text-gray-400">Per le zone servono più corse con la frequenza cardiaca.</p>
      ) : (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
          {NOMI_ZONE.map((n, k) => (
            <li key={n} className="flex items-center gap-1.5 text-xs text-gray-400">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORI_ZONE[k] }} aria-hidden="true" />{n}
            </li>
          ))}
          {senzaFc && (
            <li className="flex items-center gap-1.5 text-xs text-gray-400">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: SENZA_ZONA }} aria-hidden="true" />Senza FC
            </li>
          )}
        </ul>
      )}
    </Riquadro>
  )
}
