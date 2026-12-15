// FoglioFaiChallenge.jsx — «Fai la challenge»: Uomo o Donna, le quattro
// stazioni coi pesi giusti, come comparire in classifica, «Inizia».
//
// La cornice è CorniceFoglio, quella del foglio dei feedback degli atleti
// (regola del committente: ogni foglio nuovo riusa quello stile); la X ha
// aria-label="Chiudi", che il tasto indietro di Android cerca.
//
// «La prima volta» = per QUESTA persona su questo telefono non c'è ancora
// `pushfit_challenge_sesso_<uid>` (src/lib/challengeSesso.js): allora il sesso
// non è scelto, compare l'avviso che nome e tempo sono pubblici e il bottone
// dice «Accetto e inizia» — quel tocco è il «sì» della spec (Privacy). Le volte
// dopo dice «Inizia». Il sesso si ricorda solo quando la challenge parte davvero.
// Se la persona sceglie Iniziali, la scelta si salva PRIMA di creare il
// tentativo. Se la sua scelta non si è potuta leggere (`scelta` null, rete giù)
// il selettore non c'è: riscriverla alla cieca la rimetterebbe in classifica.
// Per un admin (`onPerOspite`), sotto «Inizia» c'è anche «Fai partire per un
// ospite» (committente, 15/12/2026): chiude questo foglio e apre FoglioPerOspite.

import { useState } from 'react'
import { useAuth } from '../../App'
import CorniceFoglio from '../CorniceFoglio'
import { Puntini } from '../Puntini'
import { Selettore } from './ChallengeUI'
import { STAZIONI_CHALLENGE } from '../../lib/challenge'
import { iniziaChallenge, salvaMiaScelta } from '../../lib/challengeDb'
import { ricordaSesso, sessoRicordato } from '../../lib/challengeSesso'
import { vibraErrore, vibraScelta, vibraSuccesso } from '../../lib/aptica'
import { BOTTONE_BRAND, BOTTONE_QUIETO, LABEL } from '../../lib/stiliCard'

// '500m' → '500 m'; 50 ripetizioni con 20 kg → '50 · 20 kg'.
const quanto = (s) => (s.metri
  ? s.metri.replace(/^(\d+)\s*m$/, '$1 m')
  : [s.reps, s.kg ? `${s.kg} kg` : null].filter(Boolean).join(' · '))

const ERRORI = {
  challenge_spenta: 'La challenge non è attiva in questo momento.',
}
const ERRORE_RETE = 'Non sono riuscito a farla partire. Controlla la connessione e riprova.'

/**
 * `scelta`: `{ mostra, fuori }` di leggiMiaScelta (come si compare oggi), o
 * null se non si è letta.
 * `onScelta(nuova)`: la scelta è stata salvata qui dentro.
 * `onSenzaProfilo()`: chi chiama non ha la riga in `athletes` (un coach senza
 * profilo atleta): la sezione resta con la sola classifica.
 * `onPartito(athleteWorkoutId, workoutId)`: il tentativo c'è, si apre la scheda.
 * `onPerOspite()`: solo per chi può far partire una prova per un ospite (un
 * admin); senza, il tasto non c'è.
 */
export default function FoglioFaiChallenge({ aperto, onChiudi, onPartito, scelta = null, onScelta, onSenzaProfilo, onPerOspite = null }) {
  if (!aperto) return null
  return <Foglio onChiudi={onChiudi} onPartito={onPartito} scelta={scelta} onScelta={onScelta} onSenzaProfilo={onSenzaProfilo} onPerOspite={onPerOspite} />
}

function Foglio({ onChiudi, onPartito, scelta, onScelta, onSenzaProfilo, onPerOspite }) {
  const uid = useAuth()?.user?.id
  const [primaVolta] = useState(() => sessoRicordato(uid) === null)
  const [sesso, setSesso] = useState(() => sessoRicordato(uid))
  const [mostra, setMostra] = useState(scelta?.mostra || 'nome')
  const [partendo, setPartendo] = useState(false)
  const [errore, setErrore] = useState(null)

  const scegliSesso = (s) => { vibraScelta(); setSesso(s); setErrore(null) }
  const scegliMostra = (m) => { vibraScelta(); setMostra(m) }

  const inizia = async () => {
    if (!sesso || partendo) return
    setPartendo(true)
    setErrore(null)
    try {
      // «Accetto e inizia» è il sì a comparire: chi era uscito dalla classifica
      // ci rientra. Le volte dopo («Inizia») l'uscita scelta resta.
      const fuori = primaVolta ? false : !!scelta?.fuori
      if (scelta && (mostra !== scelta.mostra || fuori !== !!scelta.fuori)) {
        const nuova = { mostra, fuori }
        await salvaMiaScelta(nuova)
        onScelta?.(nuova)
      }
      const r = await iniziaChallenge(sesso, uid)
      if (r.errore === 'senza_profilo_atleta') { onSenzaProfilo?.(); return }
      if (r.errore) {
        vibraErrore()
        setErrore(ERRORI[r.errore] || ERRORE_RETE)
        setPartendo(false)
        return
      }
      ricordaSesso(uid, sesso)
      vibraSuccesso()
      onPartito(r.athleteWorkoutId, r.workoutId)
    } catch (e) {
      console.warn('Challenge non partita:', e)
      vibraErrore()
      setErrore(ERRORE_RETE)
      setPartendo(false)
    }
  }

  return (
    <CorniceFoglio titolo="Fai la challenge" sottotitolo="Quattro stazioni contro il tempo"
      onChiudi={onChiudi} bloccata={partendo} z="z-[110]">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h3 className={`${LABEL} px-1`}>{primaVolta ? 'Uomo o Donna?' : 'Categoria'}</h3>
          <Selettore etichetta="Categoria" voci={[['uomo', 'Uomo'], ['donna', 'Donna']]} valore={sesso} onScegli={scegliSesso} />
        </div>

        {sesso ? (
          <ol aria-label="Le stazioni" className="flex flex-col rounded-2xl bg-white/[.035] border border-white/[.06] divide-y divide-white/[.06]">
            {STAZIONI_CHALLENGE[sesso].map((s, i) => (
              <li key={s.nome} className="flex items-center gap-3 px-4 py-3">
                <span className="w-5 shrink-0 text-[13px] font-black text-brand tabular-nums">{i + 1}</span>
                <span className="flex-1 min-w-0 truncate text-[15px] font-bold text-white">{s.nome}</span>
                <span className="shrink-0 text-[14px] font-bold text-gray-300 tabular-nums">{quanto(s)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="px-1 text-[13.5px] text-gray-400 leading-relaxed">
            Scegli la categoria: i pesi di lunges e wall ball cambiano.
          </p>
        )}

        {scelta && (
          <div className="flex flex-col gap-2">
            <h3 className={`${LABEL} px-1`}>Come compari in classifica</h3>
            <Selettore etichetta="Come compari in classifica" voci={[['nome', 'Nome'], ['iniziali', 'Iniziali']]}
              valore={mostra} onScegli={scegliMostra} piccolo />
          </div>
        )}

        {primaVolta && (
          <p className="rounded-2xl border border-brand/30 bg-brand/[.07] px-4 py-3 text-[13.5px] font-semibold text-gray-200 leading-relaxed">
            Il tuo nome e il tuo tempo saranno visibili a tutti nella classifica
          </p>
        )}

        {errore && <p role="alert" className="px-1 text-[13.5px] text-red-500">{errore}</p>}

        <button type="button" onClick={inizia} disabled={!sesso || partendo}
          className={`${BOTTONE_BRAND} relative w-full disabled:opacity-40`}>
          <span className={partendo ? 'opacity-0' : ''}>{primaVolta ? 'Accetto e inizia' : 'Inizia'}</span>
          {partendo && <span className="absolute inset-0 flex items-center justify-center"><Puntini /></span>}
        </button>

        {onPerOspite && (
          <button type="button" onClick={() => { vibraScelta(); onPerOspite() }} disabled={partendo}
            className={`${BOTTONE_QUIETO} w-full disabled:opacity-40`}>
            Fai partire per un ospite
          </button>
        )}
      </div>
    </CorniceFoglio>
  )
}
