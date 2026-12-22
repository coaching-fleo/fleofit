// FoglioAssegnaGruppo — «Assegna workout» da un gruppo o da un team (22/12/2026): le
// persone ci sono già, si sceglie cosa e quando. Con `teamId` chi riceve si rilegge
// al momento (`assegnaInsieme`). Le notifiche partono quando l'avviso se ne va senza
// «Annulla», come in «Assegna» della scheda workout.
import { useState } from 'react'
import { format } from 'date-fns'
import { mostraAvviso } from '../lib/avviso'
import { mostraErrore } from '../lib/alert'
import { vibraSuccesso } from '../lib/aptica'
import { traccia } from '../lib/avvioStatistiche'
import { segnalaMomentoNotifiche } from '../lib/permessoNotifiche'
import { assegnaInsieme, fraseEsito, quantiAtleti } from '../lib/gruppiTeam'
import { BOTTONE_BRAND } from '../lib/stiliCard'
import CorniceFoglio from './CorniceFoglio'
import SceltaDate from './SceltaDate'
import SceltaWorkout from './SceltaWorkout'

export default function FoglioAssegnaGruppo({ nome, atletiIds, teamId = null, onChiudi }) {
  const [scelto, setScelto] = useState(null)
  const [date, setDate] = useState([format(new Date(), 'yyyy-MM-dd')])
  const [invio, setInvio] = useState(false)
  const assegna = async (chiudi) => {
    setInvio(true)
    try {
      const esito = await assegnaInsieme({ atletiIds, teamId, workoutId: scelto.id, date })
      if (esito.assegnati) {
        vibraSuccesso()
        traccia('workout_assegnato', {
          quanti_atleti: esito.assegnati === 1 ? '1' : esito.assegnati <= 5 ? '2-5' : '6+', con_gruppo: true,
        })
        segnalaMomentoNotifiche('coach')
      }
      mostraAvviso({
        testo: fraseEsito(esito),
        ...(esito.assegnati ? {
          onScade: esito.avvisa,
          onAnnulla: () => esito.annulla().catch(() => {
            mostraErrore('Non sono riuscito ad annullare: i workout restano assegnati.')
            esito.avvisa()
          }),
        } : null),
      })
      chiudi()
    } catch (e) {
      console.warn('Assegnazione non riuscita:', e)
      mostraErrore('Workout non assegnato. Controlla la connessione e riprova.')
      setInvio(false)
    }
  }
  return (
    <CorniceFoglio titolo="Assegna workout" sottotitolo={`${nome} · ${quantiAtleti(atletiIds.length)}`} onChiudi={onChiudi}>
      {(chiudi) => (
        <div className="flex flex-col gap-4">
          <SceltaWorkout scelto={scelto} onScegli={setScelto} />
          {scelto && <>
            <SceltaDate date={date} onChange={setDate} />
            <button type="button" onClick={() => assegna(chiudi)} disabled={invio} className={`${BOTTONE_BRAND} w-full mt-1`}>
              {invio ? 'Assegno…' : `Assegna a ${quantiAtleti(atletiIds.length)}`}
            </button>
          </>}
        </div>
      )}
    </CorniceFoglio>
  )
}
