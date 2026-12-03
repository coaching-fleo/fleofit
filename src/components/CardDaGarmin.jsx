import { Watch } from 'lucide-react'
import { CardNota } from './WorkoutDetailUI'
import RigheGarmin from './RigheGarmin'
import { fonteGarmin, fonteAttivita, suTapisRoulant } from '../lib/attivitaGarmin'

// Grigia: sono dati dell'orologio, non una categoria (spec Garmin §6).
const GRIGIO = '#9ca3af'

// «Da Garmin»: i numeri veri dell'attività che ha completato (o è stata
// abbinata a) questa assegnazione, e «Non era questo allenamento».
// Il titolo è «Garmin [modello]»: le linee guida di marchio Garmin vogliono la
// fonte accanto al titolo della vista, non in una riga piccola in fondo.
// Una riga dell'Apple Watch (`apple_attivita`, 03/12/2026) si intitola «Da Apple
// Watch»: le regole di marchio Garmin valgono solo per le righe di Garmin.
// La lettura e la scrittura stanno in WorkoutDetail: il recap ha bisogno della
// stessa attività per la durata vera.
// «Vedi la corsa» c'è solo se la pagina passa `onVediCorsa`: lo fa quando
// l'interruttore `corsa_garmin` è acceso e la corsa ha i dettagli
// (src/lib/corsaGarmin.js); il foglio lo apre la pagina, pigro.
export default function CardDaGarmin({ attivita, onNonEraQuesto, inCorso = false, onVediCorsa }) {
  return (
    <CardNota etichetta={fonteAttivita(attivita) === 'apple' ? 'Da Apple Watch' : fonteGarmin(attivita)} icona={Watch} colore={GRIGIO}>
      {suTapisRoulant(attivita) && (
        <span className="self-start px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-400/10 text-gray-300 border border-gray-400/30">
          Su tapis roulant
        </span>
      )}
      <RigheGarmin attivita={attivita} />
      {(onNonEraQuesto || onVediCorsa) && (
        <div className="flex items-center justify-between gap-3">
          {onVediCorsa ? (
            <button type="button" onClick={onVediCorsa}
              className="shrink-0 px-3 py-1.5 rounded-full text-[12px] font-bold text-running bg-running/10 border border-running/30">
              Vedi la corsa
            </button>
          ) : <span />}
          {onNonEraQuesto && (
            <button type="button" onClick={onNonEraQuesto} disabled={inCorso}
              className="shrink-0 text-[12px] font-bold text-gray-300 disabled:opacity-50">
              Non era questo allenamento
            </button>
          )}
        </div>
      )}
    </CardNota>
  )
}
