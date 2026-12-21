// HomeGiornoUno.jsx — il giorno 1 della Home atleta, PIGRO (10/12/2026).
//
// Home.jsx sta nel chunk d'ingresso (`index`, limite 620 KB) e il giorno 1 si
// vede una volta nella vita di un atleta: le sue card stanno qui e in
// `HomeAtletaVuotiUI.jsx`, che si scaricano solo quando servono.
//
// Due versioni:
//  • con il coach — il blocco giallo «ti segue da oggi», il messaggio del
//    coach, la domanda sull'obiettivo, il primo libero, «Come funziona»;
//  • senza coach — la proposta «D» scelta dal committente il 10/12/2026: la
//    settimana vera (`settimana`, la stessa `SettimanaAtleta` della Home con
//    coach), «Cosa fai oggi?», «Si comincia da qui», «Hai un coach?» in fondo.
//
// ⚠️ Torna un frammento, non un contenitore: le card devono restare figlie
// dirette della `cascata` di Home.jsx, che le fa entrare una dopo l'altra.

import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { BenvenutoCoach, CampoObiettivo, CardPrimoLibero, ComeFunziona,
         CosaFaiOggi, CardPrimiPassi } from './HomeAtletaVuotiUI'
import CardHaiUnCoach from './CardHaiUnCoach'
import { primiPassi } from '../lib/primiPassi'
import { MEDAGLIE } from '../lib/medaglie'
import { decidi } from '../lib/collegaOrologio'
import { leggiStatoGarmin } from '../lib/garmin'
import { statoAppleWatch } from '../lib/appleWatch'

// La prima medaglia «Allenamenti» (10): letta da `MEDAGLIE`, non riscritta.
const SOGLIA_MEDAGLIA = MEDAGLIE.find(m => m.id === 'allenamenti').livelli[0]

/**
 * Un orologio collegato? Le stesse regole di «Collega il tuo orologio»
 * (`decidi`: Apple Watch acceso, o Garmin attivo / da ricollegare).
 * In anteprima Garmin non si legge: lo staff che guarda come atleta non può
 * collegarlo (`puoCollegareGarmin`). Finché non si sa, il passo è da fare.
 */
function useOrologioCollegato(uid, anteprima) {
  const apple = statoAppleWatch(uid).acceso
  const [garmin, setGarmin] = useState(false)
  useEffect(() => {
    if (apple || anteprima || !uid) return undefined
    let vivo = true
    leggiStatoGarmin(supabase, uid).then(g => { if (vivo) setGarmin(decidi({ garmin: g, apple: null }) === 'collegato') })
    return () => { vivo = false }
  }, [uid, anteprima, apple])
  return apple || garmin
}

/**
 * «Si comincia da qui», con i passi letti dai dati. Sparisce quando sono
 * fatti tutti e tre. Fuori dal giorno 1 lo usa Home.jsx nella prima settimana
 * di chi non ha un coach: senza, i passi non si vedrebbero mai spuntati (il
 * primo allenamento, o una gara, chiudono il giorno 1).
 */
export function PrimiPassi({ userId, anteprima = false, primo, obiettivo, dettaglioPrimo, onPrimo, onObiettivo, onOrologio }) {
  const orologio = useOrologioCollegato(userId, anteprima)
  const stato = primiPassi({ primo, obiettivo, orologio })
  if (stato.fatti === stato.totale) return null
  const azioni = { primo: onPrimo, obiettivo: onObiettivo, orologio: onOrologio }
  return <CardPrimiPassi stato={stato} dettaglioPrimo={dettaglioPrimo} soglia={SOGLIA_MEDAGLIA}
    onPasso={(id) => azioni[id]?.()} />
}

export default function HomeGiornoUno({
  senzaCoach, conCardCoach = false, anteprima = false, userId,
  nomeCoach, cardDalCoach = null, settimana = null,
  primo = false, obiettivo = false,
  onLibero, onObiettivo, onProfilo, onOrologio,
}) {
  if (!senzaCoach) {
    return (
      <>
        <BenvenutoCoach coach={nomeCoach} onProfilo={onProfilo} />
        {cardDalCoach}
        {/* `onFissa` apre «Nuovo evento», la stessa modale del calendario:
            l'obiettivo nasce come workout `Event` e compare nel calendario e
            nel `BannerObiettivo` (fino al 12/10/2026 apriva l'allenamento
            libero, BACKLOG 30-bis). */}
        <CampoObiettivo onFissa={onObiettivo} />
        <CardPrimoLibero onAggiungi={() => onLibero(null)} />
        <ComeFunziona />
      </>
    )
  }
  return (
    <>
      {settimana}
      <CosaFaiOggi onScegli={onLibero} />
      <PrimiPassi userId={userId} anteprima={anteprima} primo={primo} obiettivo={obiettivo}
        dettaglioPrimo="Scegline uno qui sopra"
        onPrimo={() => onLibero(null)} onObiettivo={onObiettivo} onOrologio={onOrologio} />
      {conCardCoach && <CardHaiUnCoach anteprima={anteprima} compatta userId={userId} />}
    </>
  )
}
