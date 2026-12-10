// I testi del benvenuto (app e sito) e l'etichetta del bottone principale del
// sito, in un posto solo (10/12/2026). Li leggono `Benvenuto.jsx`,
// `src/pages/Registrati.jsx` e `src/pages/Landing.jsx`.
// ⚠️ Non importarlo da App.jsx: porta le icone, e tutto ciò che App importa
// finisce nel chunk d'ingresso (limite 620 KB).
import { CalendarCheck, Timer, TrendingUp } from 'lucide-react'
import { NOME_APP } from '../../lib/marchio'

export const TESTI_BENVENUTO = {
  titolo: 'Allenati con un piano,',
  titoloGiallo: 'non a caso.',
  sotto: 'Hyrox, corsa e palestra: tutto in un\'app.',
  punti: [
    { Icona: CalendarCheck, titolo: 'Registra ogni allenamento', riga: 'Hyrox, corsa, palestra o quello che fai tu.' },
    { Icona: Timer, titolo: 'Il timer ti guida', riga: 'Blocco dopo blocco, senza contare a mente.' },
    { Icona: TrendingUp, titolo: 'Guarda i tuoi progressi', riga: 'La settimana, gli obiettivi, le medaglie.' },
  ],
  coach: 'Hai un coach? Lo colleghi quando vuoi.',
  cta: 'Iniziamo',
}

/**
 * Il bottone principale della landing (in alto, nell'apertura, in chiusura):
 * UNA costante, così si cambia in un posto. Porta a /registrati, che fa sia
 * creare l'account sia accedere. Solo con `registrazione_aperta` accesa.
 */
export const ETICHETTA_ENTRA = `Entra in ${NOME_APP}`
