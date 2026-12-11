// MeseCentro.jsx — il mese piccolo per spostarsi fra le settimane del box
// (11/12/2026, spec 2026-12-11-centro-aggiungi-lezione). Si apre toccando le
// date della settimana. Il calendario resta settimana per settimana (scelta del
// committente): il mese serve solo a saltare lontano. Ogni giorno ha un pallino
// giallo se ha lezioni ancora da programmare, grigio se il box è chiuso
// (`pallini` di centroSettimana.js); un tocco porta alla sua settimana.

import { useEffect, useMemo, useState } from 'react'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import CorniceFoglio from '../CorniceFoglio'
import { leggiLezioniMese, leggiChiusure } from '../../lib/centroDb'
import { giorniSettimana, pallini } from '../../lib/centroSettimana'
import { oggiRoma } from '../../lib/centro'
import { vibraScelta } from '../../lib/aptica'

const SIGLE = ['L', 'M', 'M', 'G', 'V', 'S', 'D']
const iso = (d) => format(d, 'yyyy-MM-dd')

export default function MeseCentro({ centroId, giorno, laterale = false, onScegli, onChiudi }) {
  const [mese, setMese] = useState(() => startOfMonth(parseISO(giorno)))
  // I pallini con il mese che li ha letti: cambiando mese quelli vecchi non si mostrano.
  const [letti, setLetti] = useState({ primo: null, segni: new Map() })
  const oggi = oggiRoma()
  const settimana = useMemo(() => new Set(giorniSettimana(giorno)), [giorno])

  const giorni = useMemo(() => eachDayOfInterval({
    start: startOfWeek(mese, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(mese), { weekStartsOn: 1 }),
  }), [mese])
  const primo = iso(giorni[0])
  const ultimo = iso(giorni[giorni.length - 1])

  // I pallini sono un aiuto: se una lettura fallisce il mese si usa lo stesso.
  useEffect(() => {
    let vivo = true
    Promise.all([
      // Dentro un `then`: anche un errore immediato toglie solo i pallini.
      Promise.resolve().then(() => leggiLezioniMese(centroId, primo, ultimo)).then(r => r.lezioni).catch(e => { console.warn('Lezioni del mese non lette:', e); return [] }),
      Promise.resolve().then(() => leggiChiusure(centroId, primo)).then(r => r.chiusure).catch(e => { console.warn('Chiusure del mese non lette:', e); return [] }),
    ]).then(([lezioni, chiusure]) => {
      if (vivo) setLetti({ primo, segni: pallini(lezioni, chiusure.filter(c => c.data <= ultimo)) })
    })
    return () => { vivo = false }
  }, [centroId, primo, ultimo])

  const segni = letti.primo === primo ? letti.segni : new Map()
  const cambiaMese = (verso) => { vibraScelta(); setMese(m => addMonths(m, verso)) }

  return (
    <CorniceFoglio titolo="Scegli la settimana" laterale={laterale} onChiudi={onChiudi}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Mese prima" onClick={() => cambiaMese(-1)}
            className="w-10 h-10 rounded-full bg-white/[.07] flex items-center justify-center text-gray-200"><ChevronLeft size={18} /></button>
          <p aria-live="polite" className="flex-1 text-center text-[16px] font-black text-white">{format(mese, 'LLLL yyyy', { locale: it })}</p>
          <button type="button" aria-label="Mese dopo" onClick={() => cambiaMese(1)}
            className="w-10 h-10 rounded-full bg-white/[.07] flex items-center justify-center text-gray-200"><ChevronRight size={18} /></button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center" aria-hidden="true">
          {SIGLE.map((s, i) => <span key={i} className="text-[11px] font-bold text-gray-500">{s}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {giorni.map(d => {
            const g = iso(d)
            const segno = segni.get(g)
            const fuori = d.getMonth() !== mese.getMonth()
            const inSettimana = settimana.has(g)
            return (
              // Il pallino è anche nell'etichetta (il lettore di schermo non vede i colori),
              // e la settimana mostrata è `aria-current`. Niente vibrazione qui: vibra
              // la settimana quando cambia, una volta sola.
              <button key={g} type="button"
                aria-label={`${format(d, 'EEEE d MMMM', { locale: it })}${segno === 'da-fare' ? ', da programmare' : segno === 'chiuso' ? ', chiuso' : ''}`}
                aria-current={inSettimana ? 'true' : undefined}
                data-pallino={segno}
                onClick={() => onScegli(g)}
                className={`h-11 rounded-xl flex flex-col items-center justify-center gap-1 tabular-nums transition-colors ${inSettimana ? 'bg-white/[.09]' : 'hover:bg-white/[.05]'}`}>
                <span className={`text-[14px] font-bold leading-none ${g === oggi ? 'text-brand' : fuori ? 'text-gray-600' : 'text-gray-200'}`}>{d.getDate()}</span>
                <i className={`w-1.5 h-1.5 rounded-full ${segno === 'da-fare' ? 'bg-brand' : segno === 'chiuso' ? 'bg-gray-500' : 'bg-transparent'}`} aria-hidden="true" />
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-center gap-4 pt-1 text-[12px] text-gray-400">
          <span className="inline-flex items-center gap-1.5"><i className="w-1.5 h-1.5 rounded-full bg-brand" aria-hidden="true" /> Da programmare</span>
          <span className="inline-flex items-center gap-1.5"><i className="w-1.5 h-1.5 rounded-full bg-gray-500" aria-hidden="true" /> Chiuso</span>
        </div>
      </div>
    </CorniceFoglio>
  )
}
