// ProfiloIscrittoUI.jsx — il profilo di un iscritto del box, solo presentazione
// (11/12/2026). In alto la scadenza (come nella lista) e, al titolare, rinnovo e
// rimozione; poi le presenze dell'ultimo mese; poi il calendario del mese, con
// un pallino per lezione: verde fatto, giallo prenotato e non segnato, grigio
// futuro; barrato se annullata. Il tocco su un giorno mostra sotto le sue lezioni.

import { useMemo, useState } from 'react'
import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfWeek } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CARD, LABEL } from '../../lib/stiliCard'
import { corsia } from '../../lib/categorie'
import { oraBreve } from '../../lib/centroSettimana'
import { perGiornoIscritto, presenzeUltimoMese } from '../../lib/profiloIscritto'

const giornoBreve = (g) => format(parseISO(g), 'd MMM', { locale: it })
const iso = (d) => format(d, 'yyyy-MM-dd')

const PALLINO = { fatto: 'bg-green-500', prenotato: 'bg-brand', futuro: 'bg-gray-500', annullata: 'bg-gray-700' }
const PAROLA = { fatto: 'Fatto', prenotato: 'Prenotato, non segnato', futuro: 'Prenotato', annullata: 'Lezione annullata' }
const SETTIMANA = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom']

function Scadenza({ atleta, titolare, onRinnova, onRimuovi }) {
  const fuori = atleta.stato === 'scaduto' || atleta.stato === 'sospeso'
  const testo = fuori ? `Scaduto il ${giornoBreve(atleta.scadenza)}`
    : atleta.scadenza ? `Fino al ${giornoBreve(atleta.scadenza)}` : 'Senza scadenza'
  return (
    <div className={`${CARD} p-4 flex flex-col gap-3`}>
      <div className="flex items-center gap-2">
        <span className="flex-1 min-w-0">
          <span className={`block ${LABEL}`}>Abbonamento</span>
          <span className={`block mt-1 text-[16px] font-bold ${fuori ? 'text-orange-300' : 'text-white'}`}>{testo}</span>
        </span>
        {atleta.stato === 'sospeso' && (
          <span className="shrink-0 px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-300 border border-orange-500/30 text-[11px] font-bold">In sospeso</span>
        )}
      </div>
      {titolare && (
        <div className="flex gap-2">
          <button type="button" onClick={onRinnova}
            className="flex-1 h-10 rounded-xl bg-brand text-black text-[13px] font-black">Ha rinnovato</button>
          <button type="button" onClick={onRimuovi}
            className="flex-1 h-10 rounded-xl bg-white/[.04] border border-white/[.07] text-[13px] font-bold text-red-400">Rimuovi dal centro</button>
        </div>
      )}
    </div>
  )
}

function VoceGiorno({ v, onApriWorkout }) {
  const c = v.workout ? corsia(v.workout.categoria ?? v.workout.sections?.category) : null
  return (
    <div className={`${CARD} p-3.5 flex flex-col gap-2`}>
      <div className="flex items-center gap-2">
        <i className={`w-2.5 h-2.5 rounded-full shrink-0 ${PALLINO[v.stato]}`} aria-hidden="true" />
        <span className={`flex-1 min-w-0 text-[15px] font-black text-white truncate ${v.stato === 'annullata' ? 'line-through' : ''}`}>
          {v.nomeClasse} · {oraBreve(v.lezione.ora)}
        </span>
        <span className="text-[12px] font-bold text-gray-400 shrink-0">{PAROLA[v.stato]}</span>
      </div>
      {v.workout ? (
        <button type="button" onClick={() => onApriWorkout(v.workout.id)}
          className="w-full p-2.5 rounded-xl bg-white/[.04] border border-white/[.07] flex items-center gap-2.5 text-left">
          {c && <span className={`w-1 self-stretch rounded-full ${c.dot}`} aria-hidden="true" />}
          <span className="flex-1 min-w-0 text-[14px] font-bold text-white truncate">{v.workout.title}</span>
          <ChevronRight size={16} className="text-gray-500 shrink-0" aria-hidden="true" />
        </button>
      ) : <p className="text-[13px] text-gray-500">Nessun workout.</p>}
      {v.stato === 'fatto' && (
        <div className="flex flex-col gap-1 text-[13px]">
          <span className="text-gray-300">Fatica <b className="text-white">{v.rpe != null ? `${v.rpe}/10` : '—'}</b></span>
          {v.note && <p className="text-gray-300 whitespace-pre-line">{v.note}</p>}
        </div>
      )}
    </div>
  )
}

export default function ProfiloIscrittoUI({ atleta, voci, oggi, mese, titolare, onMese, onRinnova, onRimuovi, onApriWorkout }) {
  const perGiorno = useMemo(() => perGiornoIscritto(voci), [voci])
  const presenze = presenzeUltimoMese(voci, oggi)
  const giorni = useMemo(() => eachDayOfInterval({
    start: startOfWeek(mese, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(mese), { weekStartsOn: 1 }),
  }).map(iso), [mese])
  // Il giorno scelto: quello toccato; se no oggi, se ha lezioni; se no l'ultimo
  // giorno del mese a vista con qualcosa.
  const [scelto, setScelto] = useState(null)
  const delMese = giorni.filter(g => isSameMonth(parseISO(g), mese) && perGiorno.has(g))
  const giorno = scelto && giorni.includes(scelto) ? scelto
    : perGiorno.has(oggi) && giorni.includes(oggi) ? oggi
    : delMese.filter(g => g <= oggi).at(-1) || delMese[0] || null
  const vociGiorno = giorno ? perGiorno.get(giorno) || [] : []

  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-5 lg:items-start">
      <div className="flex flex-col gap-3">
        <Scadenza atleta={atleta} titolare={titolare} onRinnova={onRinnova} onRimuovi={onRimuovi} />
        <div className={`${CARD} p-4`}>
          <span className={`block ${LABEL}`}>Ultimo mese</span>
          <span className="block mt-1 text-[16px] font-bold text-white">
            {presenze === 1 ? '1 presenza' : `${presenze} presenze`} nell'ultimo mese
          </span>
          <span className="block mt-1 text-[12px] text-gray-500">Contano le lezioni col workout segnato come fatto.</span>
        </div>
      </div>

      <section aria-label="Calendario" className={`${CARD} p-4 flex flex-col gap-3`}>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Mese prima" onClick={() => { setScelto(null); onMese(-1) }}
            className="w-9 h-9 rounded-full bg-white/[.07] flex items-center justify-center text-gray-200"><ChevronLeft size={17} /></button>
          <h2 className="flex-1 text-center text-[15px] font-black text-white first-letter:uppercase">{format(mese, 'MMMM yyyy', { locale: it })}</h2>
          <button type="button" aria-label="Mese dopo" onClick={() => { setScelto(null); onMese(1) }}
            className="w-9 h-9 rounded-full bg-white/[.07] flex items-center justify-center text-gray-200"><ChevronRight size={17} /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {SETTIMANA.map(s => <span key={s} className="text-[11px] font-bold uppercase text-gray-500">{s}</span>)}
          {giorni.map(g => {
            const v = perGiorno.get(g) || []
            const fuori = !isSameMonth(parseISO(g), mese)
            const acceso = g === giorno
            return (
              <button key={g} type="button" disabled={v.length === 0} onClick={() => setScelto(g)}
                aria-label={`${format(parseISO(g), 'EEEE d MMMM', { locale: it })}${v.length ? `, ${v.map(x => PAROLA[x.stato]).join(', ')}` : ''}`}
                aria-pressed={acceso}
                className={`h-11 rounded-xl flex flex-col items-center justify-center gap-1 transition ${acceso ? 'bg-white/[.1] ring-1 ring-white/25' : ''} ${fuori ? 'opacity-35' : ''}`}>
                <span className={`text-[13px] font-bold tabular-nums ${g === oggi ? 'text-brand' : v.length ? 'text-white' : 'text-gray-500'}`}>
                  {format(parseISO(g), 'd')}
                </span>
                <span className="flex gap-0.5 h-1.5">
                  {v.map(x => <i key={x.lezione.id} data-stato={x.stato} className={`w-1.5 h-1.5 rounded-full ${PALLINO[x.stato]}`} />)}
                </span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-400">
          <span className="flex items-center gap-1"><i className="w-1.5 h-1.5 rounded-full bg-green-500" />Fatto</span>
          <span className="flex items-center gap-1"><i className="w-1.5 h-1.5 rounded-full bg-brand" />Prenotato, non segnato</span>
          <span className="flex items-center gap-1"><i className="w-1.5 h-1.5 rounded-full bg-gray-500" />Prenotato</span>
        </div>

        {giorno ? (
          <div className="flex flex-col gap-2 pt-1">
            <h3 className="text-[14px] font-black text-gray-300 first-letter:uppercase">{format(parseISO(giorno), 'EEEE d MMMM', { locale: it })}</h3>
            {vociGiorno.map(v => <VoceGiorno key={v.lezione.id} v={v} onApriWorkout={onApriWorkout} />)}
          </div>
        ) : <p className="text-[13px] text-gray-500">Nessuna lezione in questo mese.</p>}
      </section>
    </div>
  )
}
