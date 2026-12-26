// La card in cima: cosa fare con l'atleta. `consiglioDi` legge i numeri; qui
// si aggiungono i casi in cui i numeri non bastano per dire «continua così».
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { GIORNI_FERMO } from '../statisticheCoach'
import { inPausa } from '../pausa'

const SEDUTE_MINIME = 3
const eGara = (r) => r?.workouts?.sections?.category === 'Event' || !!r?.workouts?.sections?.isEvent

export function cosaFare({ atleta, fare, righe, contate, corrente, prossima, oggiIso }) {
  const pausa = inPausa(atleta)
  const ultimo = righe.filter(r => r.status === 'completed' && !eGara(r)).map(r => r.completed_date).sort().at(-1)
  const fermoDa = ultimo ? differenceInCalendarDays(parseISO(oggiIso), parseISO(ultimo)) : null
  // «Niente la settimana prossima» vale solo guardando la settimana in corso.
  const senzaProgramma = corrente && !pausa && !prossima.some(r => !eGara(r))
  const scegli = () => {
    if (pausa) return { titolo: 'È in pausa', motivo: 'Finché resta in pausa gli allenamenti non contano come saltati.' }
    if (corrente && fermoDa != null && fermoDa >= GIORNI_FERMO) return { titolo: 'Sentilo prima di programmare', motivo: `Nessun allenamento chiuso da ${fermoDa} giorni.` }
    if (fare) return fare
    if (contate.length < SEDUTE_MINIME) return { titolo: 'Ancora pochi dati', motivo: 'Servono almeno tre allenamenti per darti un consiglio.' }
    return { titolo: 'Continua così', motivo: 'Nessun dato chiede di cambiare il programma.' }
  }
  return { ...scegli(), senzaProgramma }
}
