// IntroChallenge.jsx — l'apertura della PUSHFIT CHALLENGE (15/12/2026, la
// variante «Uno schermo» scelta dal committente fra le proposte in localhost):
// cos'è, le quattro stazioni, come funziona, e i due bottoni «Fai la
// challenge» e «Guarda la classifica completa».
// 🔴 Deve stare in UNO schermo di iPhone (375×812) senza scorrere, bottoni
// compresi: niente da aggiungere qui senza togliere altro. Il resto (classifica,
// «Come compari», i tasti dello staff) sta nella vista classifica di Challenge.jsx.
// Solo disegno: letture e scelte stanno in pages/Challenge.jsx.

import { Repeat, Timer, Trophy } from 'lucide-react'
import LogoChallenge from '../LogoChallenge'
import { STAZIONI_CHALLENGE, formatTempoChallenge } from '../../lib/challenge'
import { BOTTONE_BRAND, BOTTONE_QUIETO, CARD } from '../../lib/stiliCard'

const REGOLE = [
  [Timer, 'Col timer dell\'app: «Avanti» a ogni stazione, STOP alla fine.'],
  [Trophy, 'Classifica Uomini e Donne, visibile a tutti.'],
  [Repeat, 'Rifalla quando vuoi: resta il tuo miglior tempo.'],
]

// Le stazioni dei due sessi in una riga sola: il peso, dove c'è, con U e D
// quando cambia ('6 kg U · 4 kg D').
function stazioni() {
  return STAZIONI_CHALLENGE.uomo.map((u, i) => {
    const d = STAZIONI_CHALLENGE.donna[i]
    return {
      nome: u.nome,
      quanto: u.metri ? u.metri.replace(/^(\d+)\s*m$/, '$1 m') : u.reps,
      ripetizioni: !u.metri,
      peso: u.kg ? (u.kg === d.kg ? `${u.kg} kg` : `${u.kg} kg U · ${d.kg} kg D`) : null,
    }
  })
}

// Alta uguale con il record, con il proprio tempo e mentre si legge: la pagina
// sotto non si sposta quando arriva la classifica (review UX del 20/12/2026).
const FASCIA = 'min-h-[57px] rounded-2xl border border-brand/40 bg-brand/[.07] px-4 py-2.5 flex items-center gap-3'

/**
 * `righe`: la classifica del sesso mostrato (la prima riga è il tempo da
 * battere), anche vuota o non ancora letta. `mia`: la propria riga, se c'è:
 * prende il posto del tempo da battere. `puoFare` false (nessun profilo atleta):
 * resta solo «Guarda la classifica completa».
 * `onPerOspite`: un admin senza profilo atleta non fa la challenge per sé, ma
 * la fa partire per un ospite (committente, 15/12/2026). Con il profilo il tasto
 * sta dentro il foglio «Fai la challenge».
 * `inArrivo`: la classifica si sta ancora leggendo, la fascia tiene il posto.
 */
export default function IntroChallenge({ righe = [], mia = null, inArrivo = false, puoFare = true, onFai, onClassifica, onPerOspite = null }) {
  const record = righe[0]
  return (
    <div className="flex-1 flex flex-col gap-3.5">
      <h1 className="flex justify-center"><LogoChallenge altezza={22} /></h1>
      <p className="text-center text-[13.5px] text-gray-300 leading-snug px-3">
        Una gara contro il tempo, uguale per tutti: quattro stazioni di fila, senza pause.
      </p>

      {inArrivo ? (
        <div aria-hidden="true" data-posto-fascia className={`${FASCIA} animate-pulse motion-reduce:animate-none`}>
          <span className="flex-1 h-[13px] max-w-36 rounded bg-brand/[.12]" />
          <span className="w-16 h-[19px] rounded bg-brand/[.12]" />
        </div>
      ) : mia ? (
        <div className={FASCIA}>
          <span className="flex-1 text-[11px] font-bold uppercase tracking-[.1em] text-brand">
            Il tuo miglior tempo · {mia.posizione}°
          </span>
          <span className="text-[19px] font-black tabular-nums">{formatTempoChallenge(mia.tempo_ms)}</span>
        </div>
      ) : record && (
        <div className={FASCIA}>
          <Trophy size={17} className="text-brand shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0">
            <span className="block text-[10.5px] font-bold uppercase tracking-[.1em] text-brand">Il tempo da battere</span>
            <span className="block truncate text-[12.5px] text-gray-300">{record.nome}</span>
          </span>
          <span className="text-[19px] font-black tabular-nums">{formatTempoChallenge(record.tempo_ms)}</span>
        </div>
      )}

      <ol aria-label="Le stazioni" className={`${CARD} divide-y divide-white/[.06]`}>
        {stazioni().map((s, i) => (
          <li key={s.nome} className="flex items-center gap-3 px-4 py-2">
            <span className="w-4 text-[15px] font-black text-brand tabular-nums">{i + 1}</span>
            <span className="flex-1 min-w-0 truncate text-[14.5px] font-bold">
              {s.nome}
              {s.peso && <span className="ml-2 text-[11.5px] font-medium text-gray-400">{s.peso}</span>}
            </span>
            <span className="text-[14.5px] font-black tabular-nums">
              {s.quanto}{s.ripetizioni && <span className="text-[11px] font-bold text-gray-500"> rip.</span>}
            </span>
          </li>
        ))}
      </ol>

      <ul className="flex flex-col gap-1.5 px-1">
        {REGOLE.map(([Icona, testo]) => (
          <li key={testo} className="flex items-center gap-2.5 text-[12.5px] text-gray-400 leading-snug">
            <Icona size={14} className="text-brand shrink-0" aria-hidden="true" />{testo}
          </li>
        ))}
      </ul>

      {/* In fondo allo schermo, sopra la tab bar: mai da cercare scorrendo. */}
      <div className="mt-auto pt-1 flex flex-col gap-2.5">
        {puoFare && <button type="button" onClick={onFai} className={`${BOTTONE_BRAND} w-full`}>Fai la challenge</button>}
        {!puoFare && onPerOspite && (
          <button type="button" onClick={onPerOspite} className={`${BOTTONE_BRAND} w-full`}>Fai partire per un ospite</button>
        )}
        <button type="button" onClick={onClassifica} className={`${BOTTONE_QUIETO} w-full`}>Guarda la classifica completa</button>
      </div>
    </div>
  )
}
