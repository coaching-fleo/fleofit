import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { Riquadro } from '../../AnalisiUI'
import { RUNNING } from '../../../lib/colori'
import { dalGiorno, COLORI_ZONE, NOMI_ZONE, SENZA_ZONA, testoKm } from './formato'

// In un periodo libero la prima settimana comincia dal giorno scelto, non dal lunedì.
const settimanaBreve = (s) => format(new Date(`${s.primoGiorno ?? s.inizio}T12:00:00`), 'd MMM', { locale: it })
const dellaSettimana = (s) => {
  const giorno = settimanaBreve(s)
  return `settimana ${/^(8|11) /.test(giorno) ? "dell'" : 'del '}${giorno}`
}

// Una settimana detta a voce: senza la distanza i km non si sanno, e non sono zero.
const aVoce = (s) => (s.km > 0 ? testoKm(s.km) : s.corse > 0 ? 'distanza non registrata' : 'nessuna corsa')

/**
 * Km a settimana (`settimaneCorsa` di analisiCorsa.js): una barra per
 * settimana, divisa per zona di FC in proporzione ai minuti. Una settimana con
 * corse ma senza FC ha la barra grigia scura: i km ci sono, la zona no.
 * Con `zoneNonStimate` (la FC c'è, le soglie no) le barre sono solo km, in
 * azzurro Running, e una frase dice che mancano le zone: mai «Senza FC», che
 * sarebbe falso. Senza nessuna distanza nel periodo, una frase e niente barre
 * (mai «0 km» né un asse a «1 km» inventato). `primaCorsa`: il giorno della
 * prima corsa registrata, se cade nel periodo: il vuoto prima non è riposo. `confronto`: `{ nome, breve, settimane }`
 * dell'altro lato, già portate su queste settimane: una barra gialla accanto.
 */
export default function VolumeZone({ settimane: tutte, primaCorsa = null, zoneNonStimate = false, confronto = null }) {
  // Da soli si parte dalla prima corsa registrata: prima non è riposo, è che non si sa.
  // Con un confronto le settimane restano tutte: l'altro lato può averne.
  const prima = primaCorsa && !confronto ? tutte.findIndex(s => s.corse > 0) : 0
  const settimane = prima > 0 ? tutte.slice(prima) : tutte
  const conKm = settimane.some(s => s.km > 0)
  if (!conKm) {
    return (
      <Riquadro titolo="Km a settimana">
        <p className="text-[13px] text-gray-400">Le corse di questo periodo non hanno la distanza.</p>
      </Riquadro>
    )
  }
  const altre = confronto?.settimane.some(s => s.km > 0) ? confronto.settimane : null
  const max = Math.max(...settimane.map(s => s.km), ...(altre || []).map(s => s.km))
  const senzaFc = !zoneNonStimate && settimane.some(s => s.km > 0 && !s.zone)
  const descrizione = settimane.map((s, i) => `${dellaSettimana(s)}: ${aVoce(s)}${altre ? `, ${confronto.breve} ${aVoce(altre[i])}` : ''}`).join('; ')
  return (
    <Riquadro titolo="Km a settimana"
      spiega={zoneNonStimate ? null : 'Ogni barra è divisa per zona di battito.'}>
      <p className="text-[10.5px] text-gray-500 tabular-nums mb-1">{testoKm(max)}</p>
      <div role="img" aria-label={`Km a settimana: ${descrizione}`} className="flex items-end gap-1 h-[120px] border-b border-[#2a2a2a]">
        {settimane.map((s, i) => {
          const minuti = s.zone ? s.zone.reduce((a, b) => a + b, 0) : 0
          return (
            <div key={s.inizio} className="flex-1 h-full flex items-end gap-px min-w-0">
              {s.km > 0 && (
                <div className="flex-1 flex flex-col-reverse rounded-t-md overflow-hidden" style={{ height: `${(s.km / max) * 100}%` }}>
                  {zoneNonStimate
                    ? <div className="h-full" style={{ background: RUNNING }} />
                    : s.zone && minuti > 0
                      ? s.zone.map((m, k) => <div key={k} style={{ height: `${(m / minuti) * 100}%`, background: COLORI_ZONE[k] }} />)
                      : <div className="h-full" style={{ background: SENZA_ZONA }} />}
                </div>
              )}
              {/* Il posto c'è anche a zero: la barra dell'atleta non si allarga. */}
              {altre && <div data-lato="confronto" className="flex-1 rounded-t-md bg-brand" style={{ height: `${((altre[i].km || 0) / max) * 100}%` }} />}
              {altre && !(s.km > 0) && <div className="flex-1 order-first" />}
            </div>
          )
        })}
      </div>
      <div className="flex justify-between mt-1.5 text-[10.5px] text-gray-500 tabular-nums">
        <span>{settimanaBreve(settimane[0])}</span>
        <span>{settimanaBreve(settimane.at(-1))}</span>
      </div>
      {primaCorsa && (
        <p className="mt-1.5 text-[12px] text-gray-500">
          Corse registrate {dalGiorno(format(new Date(`${primaCorsa}T12:00:00`), 'd MMMM', { locale: it }))}.
        </p>
      )}
      {altre && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-400">
          <span className="w-2.5 h-2.5 rounded-full bg-brand" aria-hidden="true" />{confronto.nome}
        </p>
      )}
      {zoneNonStimate ? (
        <p className="mt-2 text-[12px] text-gray-400">Per le zone servono più corse con il battito, sia facili sia intense.</p>
      ) : (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
          {NOMI_ZONE.map((n, k) => (
            <li key={n} className="flex items-center gap-1.5 text-xs text-gray-400">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORI_ZONE[k] }} aria-hidden="true" />{n}
            </li>
          ))}
          {senzaFc && (
            <li className="flex items-center gap-1.5 text-xs text-gray-400">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: SENZA_ZONA }} aria-hidden="true" />Senza battito
            </li>
          )}
        </ul>
      )}
    </Riquadro>
  )
}
