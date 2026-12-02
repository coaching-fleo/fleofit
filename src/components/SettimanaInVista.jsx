// SettimanaInVista — la settimana corrente in cima (PROVA, 01/12/2026).
//
// La «rotaia» (variante A, scelta dal committente il 01/12/2026): un pozzetto
// incassato con i sette giorni, il giorno scelto è una tessera gialla. Si apre su oggi. Niente colori di andamento: solo la barra della
// categoria accanto alla riga.

import { Fragment, useMemo, useState } from 'react'
import { format, startOfWeek, addDays } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronRight } from 'lucide-react'
import { corsia } from '../lib/categorie'

const chiave = (d) => format(d, 'yyyy-MM-dd')
const sigla = (d) => format(d, 'EEE', { locale: it }).replace('.', '').slice(0, 3)

const CARTA = 'bg-gradient-to-b from-[#1f1f22] to-[#151517] border border-white/[.07] ' +
  'shadow-[0_22px_40px_-20px_rgba(0,0,0,.95),inset_0_1px_0_rgba(255,255,255,.07)]'
const GIALLO = 'bg-gradient-to-b from-[#ffd84a] to-[#e0b40e] text-black ' +
  'shadow-[0_8px_18px_-6px_rgba(241,197,23,.55),inset_0_1px_0_rgba(255,255,255,.5)]'

/** A · Rotaia: un pozzetto incassato, il giorno scelto è una tessera che ne esce. */
function GiorniRotaia({ giorni, scelto, oggi, perGiorno, onScegli }) {
  return (
    <div className="grid grid-cols-7 gap-1 rounded-[12px] bg-[#0c0c0d] p-1 shadow-[inset_0_2px_6px_rgba(0,0,0,.8),inset_0_-1px_0_rgba(255,255,255,.04)]" role="tablist">
      {giorni.map(d => {
        const k = chiave(d), sel = k === scelto, quante = perGiorno.get(k)?.length || 0
        return (
          <button key={k} type="button" role="tab" aria-selected={sel} onClick={() => onScegli(k)}
            className={`flex flex-col items-center pt-2 pb-2.5 rounded-[9px] transition ${sel ? GIALLO : 'text-white hover:bg-white/[.04]'}`}>
            <span className={`text-[10px] font-bold uppercase tracking-[.08em] ${sel ? 'text-black/70' : k === oggi ? 'text-brand' : 'text-gray-500'}`}>{sigla(d)}</span>
            <span className={`text-[19px] font-black tabular-nums leading-tight ${!sel && !quante ? 'text-gray-600' : ''}`}>{format(d, 'd')}</span>
            <span className="flex gap-[3px] h-[3px] mt-1">
              {Array.from({ length: Math.min(quante, 3) }, (_, i) => (
                <i key={i} className={`block w-[7px] h-[3px] rounded-[1px] ${sel ? 'bg-black/60' : 'bg-white/70'}`} />
              ))}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * @param voci     [{ id, data: 'yyyy-MM-dd', titolo, sotto, categoria, stato, onTocca }]
 * @param vuoto    testo del giorno senza niente
 * @param massimo  righe mostrate prima di «Tutti»
 * @param onTutti  (data) => apre l'elenco intero del giorno
 * @param senzaElencoOggi  Home atleta (02/12/2026): con oggi scelto, sotto i giorni NIENTE —
 *                 l'allenamento di oggi ha già la sua card grande, ripeterlo era un doppione.
 * @param rigaVoce (voce) => <li> — opzionale: la riga (col suo <li>) la disegna chi chiama
 *                 (la scheda atleta del coach, con le sue azioni; 02/12/2026).
 *                 ⚠️ Mai importare qui pezzi della scheda: questo file sta nel chunk della Home.
 */
export default function SettimanaInVista({ voci = [], vuoto = 'Niente in programma', massimo = 4, onTutti,
  giornoIniziale = null, onVisualizza = null, rigaVoce = null, senzaElencoOggi = false }) {
  const oggi = chiave(new Date())
  const giorni = useMemo(() => {
    const lun = startOfWeek(new Date(), { weekStartsOn: 1 })
    return Array.from({ length: 7 }, (_, i) => addDays(lun, i))
  }, [])
  const [scelto, setScelto] = useState(giornoIniziale || oggi)
  const perGiorno = useMemo(() => {
    const m = new Map()
    for (const v of voci) {
      if (!m.has(v.data)) m.set(v.data, [])
      m.get(v.data).push(v)
    }
    return m
  }, [voci])
  const delGiorno = perGiorno.get(scelto) || []
  const mostrate = delGiorno.slice(0, massimo)
  const altre = delGiorno.length - mostrate.length

  return (
    <section aria-label="Questa settimana" className={`rounded-[16px] p-3 ${CARTA}`}>
      <div className="flex items-end justify-between px-1.5 pt-1 mb-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[.12em] text-gray-500">Questa settimana</p>
          <h2 className="text-[20px] font-black tracking-tight capitalize leading-tight">{format(new Date(), 'MMMM yyyy', { locale: it })}</h2>
        </div>
        <span className="text-[12px] font-semibold text-gray-400 tabular-nums">
          {format(giorni[0], 'd MMM', { locale: it })} – {format(giorni[6], 'd MMM', { locale: it })}
        </span>
      </div>

      <GiorniRotaia giorni={giorni} scelto={scelto} oggi={oggi} perGiorno={perGiorno} onScegli={setScelto} />

      {/* Coach (01/12/2026): sotto i giorni NIENTE elenco, solo il link al foglio del giorno. */}
      {onVisualizza ? (
        <button type="button" onClick={() => onVisualizza(scelto)} disabled={!delGiorno.length}
          className="mt-3 w-full flex items-center justify-between rounded-[10px] px-3 py-3 bg-white/[.035] border border-white/[.06]
                     shadow-[inset_0_1px_0_rgba(255,255,255,.04)] text-left transition hover:bg-white/[.06] disabled:opacity-60">
          <span className="text-[14px] font-bold text-white">
            {delGiorno.length ? 'Visualizza tutto' : vuoto}
            <span className="ml-2 text-[12.5px] font-semibold text-gray-400">
              {format(new Date(`${scelto}T12:00:00`), 'EEEE d', { locale: it })}
            </span>
          </span>
          {delGiorno.length > 0 && <ChevronRight size={17} className="text-brand" />}
        </button>
      ) : senzaElencoOggi && scelto === oggi ? null : (
      <div className="mt-3">
          {delGiorno.length === 0 ? (
            <p className="px-1.5 py-3 text-sm text-gray-500">{vuoto}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {mostrate.map(v => rigaVoce ? <Fragment key={v.id}>{rigaVoce(v)}</Fragment> : (
                <li key={v.id}>
                  <button type="button" onClick={v.onTocca}
                    className="w-full flex items-stretch gap-3 rounded-[10px] bg-white/[.035] border border-white/[.06] shadow-[inset_0_1px_0_rgba(255,255,255,.04)] pr-3 text-left transition hover:bg-white/[.06]">
                    <span className={`w-[3px] my-2.5 ml-2.5 rounded-[1px] shrink-0 ${corsia(v.categoria).bg}`} />
                    <span className="flex-1 min-w-0 py-2.5">
                      <span className="block text-[15px] font-bold truncate">{v.titolo}</span>
                      {v.sotto && <span className="block text-[12.5px] text-gray-400 truncate">{v.sotto}</span>}
                    </span>
                    {v.stato && <span className="self-center text-[11px] font-bold uppercase tracking-[.08em] text-gray-400 shrink-0">{v.stato}</span>}
                    <ChevronRight size={16} className="self-center text-gray-600 shrink-0" />
                  </button>
                </li>
              ))}
              {altre > 0 && (
                <li>
                  <button type="button" onClick={() => onTutti?.(scelto)}
                    className="w-full flex items-center justify-between rounded-[10px] px-3 py-2.5 text-sm font-bold text-brand hover:bg-white/[.04]">
                    Tutti i {delGiorno.length} del giorno <ChevronRight size={16} />
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
