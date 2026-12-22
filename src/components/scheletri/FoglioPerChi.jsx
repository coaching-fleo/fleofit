// FoglioPerChi.jsx — «Solo per Marco» o «Per tutto il gruppo» (spec Scheletri §2.4).
//
// Compare nel builder DOPO «Sovrascrivi» riuscito, quando il workout è la copia
// di uno scheletro assegnato a un gruppo e le altre copie dello stesso giorno ci
// sono. La sovrascrittura è già fatta: «Solo per <nome>» (pieno, sopra: la
// scelta che non tocca nessun altro) e la X chiudono e basta. «Per tutto il
// gruppo» lo fa chi lo apre (`onGruppo`, una promessa): intanto il foglio resta
// fermo, niente lo chiude.
// Stile del foglio dei feedback (CorniceFoglio). La X ha aria-label="Chiudi":
// il tasto indietro di Android la cerca (src/lib/indietroAndroid.js).
// ⚠️ z-[110]: sopra il builder, sotto gli alert (z-[150]).
// `esempio` (tutorial, 19/12/2026): il workout è di Marco, l'atleta di esempio. Il
// foglio si mostra uguale, ma «Per tutto il gruppo» chiude come «Solo per»: non si
// scrive niente, né per lui né per altri. Il tutorial del coach (capitolo2.js, tappa E)
// lo mostra così da una seduta di Marco (`?prova_per_chi=1`, WorkoutDetail.jsx), con
// `guida` sul corpo del foglio.

import { useRef, useState } from 'react'
import CorniceFoglio from '../CorniceFoglio'
import { Puntini } from '../Puntini'
import { BOTTONE_BRAND, BOTTONE_QUIETO } from '../../lib/stiliCard'
import { vibraScelta } from '../../lib/aptica'

const altri = (n, insieme) => (n === 1 ? `un'altra persona del ${insieme} ha` : `altre ${n} persone del ${insieme} hanno`)

/**
 * `nome`: l'atleta del workout appena salvato. `quanti`: le copie da aggiornare;
 * `fatte`: quante sono già completate (restano com'erano).
 * `team`: le copie sono di un team, non di un gruppo: cambia solo la parola.
 * `onSolo()`: a foglio chiuso. `onGruppo()`: promessa, chi apre poi lo smonta.
 */
export default function FoglioPerChi({ nome, quanti, fatte = 0, team = false, esempio = false, onSolo, onGruppo, guida }) {
  const insieme = team ? 'team' : 'gruppo'
  const [aggiorno, setAggiorno] = useState(false)
  // Il ref chiude la porta subito: due tocchi rapidi scriverebbero due volte.
  const inVolo = useRef(false)

  const perTutti = async () => {
    if (inVolo.current) return
    inVolo.current = true
    vibraScelta()
    setAggiorno(true)
    await onGruppo()
  }

  return (
    <CorniceFoglio titolo="A chi vale la modifica?" sottotitolo={`Il workout di ${nome} è salvato`}
      onChiudi={onSolo} bloccata={aggiorno} z="z-[110]" guida={guida}>
      {(chiudi) => (
        <div className="flex flex-col gap-4">
          <p className="px-1 text-[14.5px] leading-snug text-gray-300">
            Lo stesso giorno {altri(quanti, insieme)} questo workout. Cambiarlo anche a loro?
            {fatte > 0 && ' Chi l\'ha già fatto resta com\'era.'}
          </p>
          {esempio && (
            <p className="px-1 -mt-2 text-[13px] leading-snug text-muted">{`Con ${nome} è solo una prova: non cambia niente.`}</p>
          )}
          <div className="flex flex-col gap-2.5">
            <button type="button" onClick={() => { vibraScelta(); chiudi() }} disabled={aggiorno}
              className={`${BOTTONE_BRAND} w-full disabled:opacity-40`}>
              Solo per {nome}
            </button>
            <button type="button" onClick={esempio ? () => { vibraScelta(); chiudi() } : perTutti} disabled={aggiorno}
              className={`${BOTTONE_QUIETO} relative w-full disabled:opacity-60`}>
              <span className={aggiorno ? 'opacity-0' : ''}>Per tutto il {insieme}</span>
              {aggiorno && <span className="absolute inset-0 flex items-center justify-center"><Puntini colore="bg-white/70" /></span>}
            </button>
          </div>
        </div>
      )}
    </CorniceFoglio>
  )
}
