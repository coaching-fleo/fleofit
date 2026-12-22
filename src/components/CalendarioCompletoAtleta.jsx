// CalendarioCompletoAtleta — il calendario completo nella scheda atleta del coach
// (07/12/2026, variante A scelta dal committente fra tre proposte in localhost).
//
// Il linguaggio di «Prossimi giorni» della Home coach — chip a contorno = da
// fare, piena con ✓ = fatto, rossa = saltato, tratteggiata con + = da
// programmare — ma con TUTTI i sette giorni visibili sul telefono: niente
// scorrimento di lato (la griglia della Home scorre, e qui non piaceva).
// Il mese intero, una riga per settimana; il titolo non ci sta, la chip porta
// la sigla della categoria. Sta SOTTO «Questa settimana», che resta in cima.
//
// ⚠️ Niente import da RiepilogoCoachUI/CruscottoCoachUI: sono nel chunk della
// Home. Gli stili delle chip sono copiati da `Cella` (CruscottoCoachUI): se
// cambiano lì, vanno cambiati anche qui.

import { useMemo, useState } from 'react'
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, addDays, addMonths, isSameMonth } from 'date-fns'
import { it } from 'date-fns/locale'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { chipDi } from '../lib/calendarioTeam'
import { corsia } from '../lib/categorie'
import { sedutaInAnteprima } from '../lib/anteprimaCalendario'
import AnteprimaGiorno from './AnteprimaGiorno'
import { CARD } from '../lib/stiliCard'

const chiave = (d) => format(d, 'yyyy-MM-dd')
const FRECCIA = 'tocco-ampio w-9 h-9 rounded-full flex items-center justify-center bg-white/[.05] border border-white/[.07] ' +
  'text-gray-300 hover:bg-white/[.09] transition'
const GIORNI = ['L', 'M', 'M', 'G', 'V', 'S', 'D']
// Classi intere: Tailwind non troverebbe un `border-${x}` composto a runtime.
const BORDO = { Hyrox: 'border-brand', Running: 'border-running', Gym: 'border-gym', Custom: 'border-custom', Event: 'border-white' }
const SIGLA = { Hyrox: 'HYR', Running: 'RUN', Gym: 'GYM', Custom: 'LIB', Event: 'GARA' }
const LEGENDA = [['Hyrox', 'bg-brand'], ['Corsa', 'bg-running'], ['Gym', 'bg-gym'], ['Libero', 'bg-custom']]

const stileChip = (ch) => {
  const c = corsia(ch.categoria)
  return ch.categoria === 'Event' ? 'bg-white text-black'
    : ch.completato ? `${c.bg} ${c.testoSuBg}`
      : ch.saltato ? 'bg-red-500/[.12] border border-red-500/50 text-red-400'
        : `border-[1.5px] ${c.txt} ${BORDO[ch.categoria] || BORDO.Hyrox}`
}

/** Un giorno: numero sopra, sotto una chip per allenamento (al massimo 2, poi +n). */
function Giorno({ cella, numero, oggi, fuori, onAnteprima, onProgramma }) {
  const vuota = !cella.chips.length
  const mostrate = cella.chips.slice(0, 2)
  const altre = cella.chips.length - mostrate.length
  return (
    // `calendario-oggi`: la casella che il tutorial illumina dopo l'assegnazione a Marco.
    <div data-guida={oggi && !fuori ? 'calendario-oggi' : undefined}
      className={`flex flex-col items-stretch gap-[3px] p-[3px] pb-1 min-w-0 ${fuori ? 'opacity-35' : ''}`}>
      <span className={`text-center text-[12px] font-black tabular-nums leading-tight ${oggi ? 'text-brand' : 'text-gray-300'}`}>{numero}</span>
      {vuota ? (
        cella.quando === 'futuro' && onProgramma
          ? <button type="button" onClick={() => onProgramma(cella)} aria-label={`Programma il ${cella.data}`}
              className="tocco-ampio h-[22px] rounded-md border-[1.5px] border-dashed border-[#3e3e43] text-[#55555c] text-[11px] font-extrabold flex items-center justify-center transition hover:border-brand hover:text-brand">+</button>
          : <span className={`h-[22px] rounded-md ${cella.quando === 'futuro' ? 'border-[1.5px] border-dashed border-[#3e3e43]' : 'bg-[#161616] border border-[#222]'}`} />
      ) : mostrate.map((ch, i) => (
        <button key={ch.id} type="button" aria-haspopup="dialog"
          onClick={(e) => onAnteprima(cella.data, e.currentTarget.getBoundingClientRect())}
          aria-label={`${ch.titolo}${ch.completato ? ', fatto' : ch.saltato ? ', saltato' : ''}`}
          className={`tocco-ampio h-[22px] rounded-md text-[9px] font-extrabold tracking-[.02em] flex items-center justify-center whitespace-nowrap overflow-hidden transition hover:brightness-110 ${stileChip(ch)}`}>
          {ch.completato && ch.categoria !== 'Event' ? '✓' : ch.saltato ? '✕' : SIGLA[ch.categoria] || 'HYR'}
          {i === mostrate.length - 1 && altre > 0 && <span className="ml-0.5 opacity-80">+{altre}</span>}
        </button>
      ))}
    </div>
  )
}

/**
 * @param assegnazioni  le righe di athlete_workouts con `workouts` (quelle della scheda)
 * @param onApri        (chip) => apre il workout, dal riquadro dell'anteprima
 *                 che si apre toccando una chip (21/12/2026)
 * @param onProgramma   ({ data }) => assegna su quel giorno; senza, il «+» non è un bottone
 * @param giornoDaMostrare 'yyyy-MM-dd' — dopo uno «Sposta» il mese salta lì, per far
 *                 vedere dove è finito l'allenamento (come faceva CalendarioAtleta)
 */
export default function CalendarioCompletoAtleta({ assegnazioni = [], onApri, onProgramma, giornoDaMostrare = null }) {
  const oggiD = new Date()
  const oggi = chiave(oggiD)
  const [mese, setMese] = useState(oggiD)
  // Si segue la prop durante il render, non in un effetto (schema consigliato da React).
  const [mostratoPrima, setMostratoPrima] = useState(giornoDaMostrare)
  if (giornoDaMostrare !== mostratoPrima) {
    setMostratoPrima(giornoDaMostrare)
    const d = giornoDaMostrare ? new Date(`${giornoDaMostrare}T12:00:00`) : null
    if (d && !Number.isNaN(d.getTime())) setMese(d)
  }

  const [perGiorno, righePerGiorno] = useMemo(() => {
    const m = new Map(), righe = new Map()
    for (const a of assegnazioni) {
      if (!a?.completed_date || !a.workouts) continue
      if (!m.has(a.completed_date)) { m.set(a.completed_date, []); righe.set(a.completed_date, []) }
      m.get(a.completed_date).push(chipDi(a))
      righe.get(a.completed_date).push(a)
    }
    return [m, righe]
  }, [assegnazioni])
  // L'anteprima aperta: il giorno e il rettangolo della chip toccata.
  const [aperto, setAperto] = useState(null)

  const settimane = useMemo(() => {
    const righe = []
    const fine = endOfWeek(endOfMonth(mese), { weekStartsOn: 1 })
    for (let lun = startOfWeek(startOfMonth(mese), { weekStartsOn: 1 }); lun <= fine; lun = addDays(lun, 7))
      righe.push(Array.from({ length: 7 }, (_, i) => addDays(lun, i)))
    return righe
  }, [mese])

  const cellaDi = (d) => {
    const k = chiave(d)
    return {
      data: k, quando: k < oggi ? 'passato' : k === oggi ? 'oggi' : 'futuro',
      // Come la Home: un allenamento passato non fatto è saltato; una gara no.
      chips: (perGiorno.get(k) || []).map(ch => ({ ...ch, saltato: !ch.completato && k < oggi && ch.categoria !== 'Event' })),
    }
  }

  // La riga arancione della Home: i giorni vuoti nei prossimi 7.
  const scoperti = Array.from({ length: 7 }, (_, i) => chiave(addDays(oggiD, i + 1)))
    .filter(k => !(perGiorno.get(k) || []).length).length
  const nota = scoperti
    ? { avviso: true, testo: `${scoperti} ${scoperti === 1 ? 'giorno' : 'giorni'} da programmare nei prossimi 7` }
    : { avviso: false, testo: 'Programmato per tutta la prossima settimana' }

  return (
    <section aria-label="Calendario completo" data-guida="calendario-atleta" className={`${CARD} pt-4 pb-4`}>
      <div className="px-4 pb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[.12em] text-gray-500">Calendario</p>
          <h2 className="text-[20px] font-black tracking-tight capitalize leading-tight">{format(mese, 'MMMM yyyy', { locale: it })}</h2>
          <p className={`mt-1 text-[13px] font-semibold ${nota.avviso ? 'text-orange-400' : 'text-green-400'}`}>{nota.testo}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!isSameMonth(mese, oggiD) && (
            <button type="button" onClick={() => setMese(oggiD)}
              className="tocco-ampio h-9 px-3 rounded-full text-[12.5px] font-bold text-brand bg-brand/10 border border-brand/30">Oggi</button>
          )}
          <button type="button" aria-label="Mese prima" onClick={() => setMese(m => addMonths(m, -1))} className={FRECCIA}><ChevronLeft size={18} /></button>
          <button type="button" aria-label="Mese dopo" onClick={() => setMese(m => addMonths(m, 1))} className={FRECCIA}><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="px-3">
        <div className="grid grid-cols-7 gap-1 pb-1">
          {GIORNI.map((g, i) => <span key={i} className={`text-center text-[11px] font-bold ${i > 4 ? 'text-gray-600' : 'text-gray-500'}`}>{g}</span>)}
        </div>
        <div className="flex flex-col gap-1">
          {settimane.map(s => (
            <div key={chiave(s[0])} className="grid grid-cols-7 gap-1 items-start">
              {s.map(d => {
                const c = cellaDi(d)
                return <Giorno key={c.data} cella={c} numero={c.data === oggi ? 'oggi' : format(d, 'd')} oggi={c.data === oggi}
                  fuori={!isSameMonth(d, mese)} onAnteprima={(data, r) => setAperto({ data, r })} onProgramma={onProgramma} />
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="px-4 pt-4 flex flex-wrap items-center gap-3.5 text-xs font-semibold text-gray-400">
        {LEGENDA.map(([t, cl]) => <span key={t} className="flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-[3px] ${cl}`} />{t}</span>)}
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] border-[1.5px] border-dashed border-[#555]" />Da programmare</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-white" />Gara</span>
      </div>
      {aperto && (
        <AnteprimaGiorno data={aperto.data} ancora={aperto.r} oggi={oggi}
          sedute={(righePerGiorno.get(aperto.data) || []).map(a => sedutaInAnteprima(a, oggi))}
          onChiudi={() => setAperto(null)}
          onApri={(s) => { setAperto(null); onApri?.({ id: s.id, workoutId: s.workoutId }) }}
          onProgramma={aperto.data > oggi && onProgramma ? () => { setAperto(null); onProgramma({ data: aperto.data }) } : null} />
      )}
    </section>
  )
}
