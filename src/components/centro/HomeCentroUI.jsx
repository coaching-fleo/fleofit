// HomeCentroUI.jsx — la Home del centro per titolare e coach, solo
// presentazione. Variante B2 «Carosello», scelta dal committente il
// 09/12/2026 fra sei proposte (prova in ../fleofit-app-home-centro).
// La testata NON sta qui: è quella della Home coach (HeaderCoach in Home.jsx),
// così il selettore [Centro | Coach] resta nello stesso punto.

import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { CalendarDays, Hourglass, Layers, TriangleAlert, Users, UserCog } from 'lucide-react'
import { CARD, LABEL, RIGA, VETRO } from '../../lib/stiliCard'
import { corsia } from '../../lib/categorie'
import { assegnabile, oraBreve, testoPosti } from '../../lib/centroSettimana'
import { lezioneIniziata } from '../../lib/centro'

/** L'ora 'hh:mm' a `minuti` dall'inizio (per sapere quando una lezione finisce). */
const oraMinuti = (ora, minuti) => {
  const [h, m] = String(ora).split(':').map(Number)
  const t = h * 60 + m + minuti
  return t >= 24 * 60 ? '23:59' : `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

const SCHEDE = [
  { s: 'settimana', n: 'Settimana', i: CalendarDays },
  { s: 'classi', n: 'Classi', i: Layers },
  { s: 'atleti', n: 'Atleti', i: Users },
  { s: 'coach', n: 'Coach', i: UserCog, soloTitolare: true },
]

function Scorciatoie({ titolare, onScheda }) {
  return (
    <div className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0">
      {SCHEDE.filter(v => titolare || !v.soloTitolare).map(v => (
        <button key={v.s} type="button" onClick={() => onScheda(v.s)}
          className={`h-10 px-4 rounded-full flex items-center gap-2 text-[14px] font-bold text-white shrink-0 ${VETRO}`}>
          <v.i size={16} className="text-brand" aria-hidden="true" /> {v.n}
        </button>
      ))}
    </div>
  )
}

function CardLezione({ l, oggi, adesso, onApri }) {
  const pieno = l.posti ? Math.min(1, (l.prenotati || 0) / l.posti) : 0
  const iniziata = !l.annullata && !assegnabile(l, adesso)
  // Cominciata ma non finita: «In corso», a colori pieni. Finita: «Fatta», grigia.
  const inCorso = iniziata && !lezioneIniziata({ data: l.data, ora: oraMinuti(l.ora, l.durata_min || 60) }, adesso)
  const fatta = iniziata && !inCorso
  const quando = l.annullata ? 'Annullata' : inCorso ? 'In corso' : fatta ? 'Fatta' : l.data === oggi ? 'Oggi' : format(parseISO(l.data), 'EEE d', { locale: it })
  return (
    <button type="button" onClick={() => onApri(l)} aria-label={`${l.nome} ${oraBreve(l.ora)}`}
      className={`${CARD} w-full h-full p-5 text-left flex flex-col gap-3.5 active:scale-[.99] transition ${fatta || l.annullata ? 'opacity-55' : ''}`}>
      <span className="flex items-center justify-between">
        <span className="text-[13px] font-bold text-gray-400">{quando}</span>
        <span className="text-[13px] font-bold text-white tabular-nums">{testoPosti(l)}</span>
      </span>
      <span data-ora className="text-[38px] leading-none font-black tabular-nums text-white">{oraBreve(l.ora)}</span>
      <span className={`text-[20px] font-black text-white -mt-1 truncate ${l.annullata ? 'line-through' : ''}`}>{l.nome}</span>
      <span className="h-1.5 rounded-full bg-white/[.07] overflow-hidden" aria-hidden="true">
        <span className="block h-full rounded-full bg-brand" style={{ width: `${pieno * 100}%` }} />
      </span>
      {l.workout
        ? <span className="flex items-center gap-1.5 min-w-0">
            <i className={`w-1.5 h-1.5 rounded-full shrink-0 ${corsia(l.workout.categoria).dot}`} aria-hidden="true" />
            <span className="text-[13px] text-gray-300 truncate">{l.workout.title}</span>
          </span>
        : !iniziata && !l.annullata
          ? <span className="self-start h-8 px-3.5 rounded-full bg-brand text-black text-[12px] font-black flex items-center">Scegli il workout</span>
          : <span className="text-[13px] text-gray-500">Nessun workout</span>}
    </button>
  )
}

function RigaLezione({ l, onApri }) {
  const c = l.workout ? corsia(l.workout.categoria) : null
  return (
    <button type="button" onClick={() => onApri(l)} aria-label={`${l.nome} ${oraBreve(l.ora)}`}
      className={`${RIGA} w-full text-left px-3.5 py-3 flex items-center gap-3 active:scale-[.99] transition ${l.annullata ? 'opacity-50' : ''}`}>
      <span className="text-[15px] font-black text-white tabular-nums w-12 shrink-0">{oraBreve(l.ora)}</span>
      <span className="flex-1 min-w-0">
        <span className={`block text-[15px] font-bold text-white truncate ${l.annullata ? 'line-through' : ''}`}>{l.nome}</span>
        <span className="mt-0.5 flex items-center gap-1.5 min-w-0">
          {c && <i className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.dot}`} aria-hidden="true" />}
          <span className={`text-[13px] truncate ${l.workout ? 'text-gray-300' : 'text-amber-400'}`}>
            {l.annullata ? 'Annullata' : l.workout ? l.workout.title : 'Nessun workout'}
          </span>
        </span>
      </span>
      <span className="text-[13px] font-bold text-gray-400 tabular-nums shrink-0">{testoPosti(l)}</span>
    </button>
  )
}

function DaFare({ conti, onScheda }) {
  const voci = []
  if (conti.senzaWorkout) {
    voci.push({ k: 's', icona: TriangleAlert, tono: 'text-amber-400', azione: 'Assegna', scheda: 'settimana',
      testo: conti.senzaWorkout === 1 ? '1 lezione senza workout nei prossimi 7 giorni' : `${conti.senzaWorkout} lezioni senza workout nei prossimi 7 giorni` })
  }
  if (conti.abbonamenti) {
    voci.push({ k: 'a', icona: Hourglass, tono: 'text-orange-400', azione: 'Vedi', scheda: 'atleti',
      testo: conti.abbonamenti === 1 ? '1 abbonamento scaduto o in scadenza' : `${conti.abbonamenti} abbonamenti scaduti o in scadenza` })
  }
  if (!voci.length) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className={`${LABEL} px-1`}>Da fare</h2>
      <div className={`${CARD} p-1.5 flex flex-col`}>
        {voci.map((v, i) => (
          <div key={v.k} className={`flex items-center gap-3 px-3 py-3 ${i ? 'border-t border-white/[.06]' : ''}`}>
            <v.icona size={18} className={`${v.tono} shrink-0`} aria-hidden="true" />
            <span className="flex-1 text-[14px] font-semibold text-white">{v.testo}</span>
            <button type="button" onClick={() => onScheda(v.scheda)}
              className="h-8 px-3 rounded-full bg-white/[.07] text-[12px] font-bold text-white">{v.azione}</button>
          </div>
        ))}
      </div>
    </section>
  )
}

// Chi lavora in più centri sceglie qui quale guardare: pillole sopra le
// scorciatoie, non nella testata, così il selettore Centro | Coach non si sposta.
function SceltaCentro({ centri, attivo, onCentro }) {
  if (!centri || centri.length < 2) return null
  return (
    <div role="group" aria-label="Centro" className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0">
      {centri.map(c => (
        <button key={c.id} type="button" aria-pressed={c.id === attivo} onClick={() => c.id !== attivo && onCentro(c.id)}
          className={`h-9 px-4 rounded-full text-[13px] font-black shrink-0 ${c.id === attivo ? 'bg-white text-black' : 'bg-white/[.07] text-gray-300'}`}>
          {c.nome}
        </button>
      ))}
    </div>
  )
}

const Vuoto = ({ testo }) => <p className="px-1 text-[13px] text-gray-500">{testo}</p>

export default function HomeCentroUI({ centri, centroId, onCentro, titolare, oggi, adesso, carosello, domani, prenotatiOggi, conti, onScheda, onApri }) {
  const n = carosello.filter(l => !l.annullata).length
  return (
    <div className="flex flex-col gap-5">
      <SceltaCentro centri={centri} attivo={centroId} onCentro={onCentro} />
      <Scorciatoie titolare={titolare} onScheda={onScheda} />

      <section className="flex flex-col gap-2">
        <h2 className={`${LABEL} px-1`}>Oggi · {n} {n === 1 ? 'lezione' : 'lezioni'} · {prenotatiOggi} {prenotatiOggi === 1 ? 'prenotato' : 'prenotati'}</h2>
        {carosello.length ? (
          <ul aria-label="Lezioni di oggi"
            className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory scroll-pl-4 lg:scroll-pl-0 hide-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0
              lg:grid lg:grid-cols-3 xl:grid-cols-4 lg:overflow-visible">
            {/* Su computer non è un carosello: le lezioni di oggi stanno tutte a vista,
                in griglia (10/12/2026: il carosello tagliava di netto la terza). */}
            {carosello.map(l => (
              <li key={l.id} className="w-[82%] max-w-[320px] shrink-0 snap-start lg:w-auto lg:max-w-none">
                <CardLezione l={l} oggi={oggi} adesso={adesso} onApri={onApri} />
              </li>
            ))}
          </ul>
        ) : <Vuoto testo="Oggi niente lezioni." />}
      </section>

      {/* Su computer «Da fare» e «Domani» affiancati, invece di una colonna lunga. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start">
        <DaFare conti={conti} onScheda={onScheda} />

        <section className="flex flex-col gap-2">
          <h2 className={`${LABEL} px-1`}>Domani</h2>
          {domani.length
            ? domani.map(l => <RigaLezione key={l.id} l={l} onApri={onApri} />)
            : <Vuoto testo="Domani niente lezioni." />}
        </section>
      </div>
    </div>
  )
}

