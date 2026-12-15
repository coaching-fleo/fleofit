// FoglioPerOspite.jsx — «Fai partire per un ospite»: chi conduce la prova la
// fa partire per un ospite col nome scritto al volo o, se può, per un atleta.
//
// Stesso stile di FoglioFaiChallenge (CorniceFoglio, Selettore, BOTTONE_BRAND,
// LABEL). Nome e atleta si escludono: sceglierne uno svuota l'altro.
// «Ospite ufficiale» è acceso di base; con un atleta lo vede solo l'admin.
// Gli errori stanno sotto il bottone, calmi, mai un alert.

import { useRef, useState } from 'react'
import { useAuth } from '../../App'
import CorniceFoglio from '../CorniceFoglio'
import { Puntini } from '../Puntini'
import { Selettore } from './ChallengeUI'
import ScegliAtleta from './ScegliAtleta'
import { iniziaPer } from '../../lib/challengeDb'
import { ricordaSesso, sessoRicordato } from '../../lib/challengeSesso'
import { nomeAtleta } from '../../lib/rigaAtleta'
import { vibraErrore, vibraScelta, vibraSuccesso } from '../../lib/aptica'
import { BOTTONE_BRAND, LABEL } from '../../lib/stiliCard'

const MESSAGGIO_RETE = 'Senza rete non si parte: riprova fra poco.'
const ERRORI = {
  non_autorizzato: 'Non puoi condurre prove.',
  senza_profilo_atleta: 'Questo atleta non ha più il profilo.',
  challenge_spenta: 'La challenge non è attiva in questo momento.',
  non_disponibile: 'Non è ancora disponibile: riprova più tardi.',
  nome_non_valido: 'Scrivi un nome valido.',
  rete: MESSAGGIO_RETE,
  'rete assente': MESSAGGIO_RETE,
}
const ERRORE_GENERICO = 'Non sono riuscito a farla partire. Riprova fra poco.'

/**
 * `onPartito(workoutId)`: la prova c'è, si apre la scheda.
 * `puoScegliereAtleta`: mostra la lista degli atleti (lo staff).
 * `eAdmin`: con un atleta scelto può spegnere «Ospite ufficiale».
 */
export default function FoglioPerOspite({ aperto, onChiudi, onPartito, puoScegliereAtleta = false, eAdmin = false }) {
  if (!aperto) return null
  return <Foglio onChiudi={onChiudi} onPartito={onPartito} puoScegliereAtleta={puoScegliereAtleta} eAdmin={eAdmin} />
}

function Foglio({ onChiudi, onPartito, puoScegliereAtleta, eAdmin }) {
  const uid = useAuth()?.user?.id
  const [sesso, setSesso] = useState(() => sessoRicordato(uid) || 'uomo')
  const [nome, setNome] = useState('')
  const [atleta, setAtleta] = useState(null)
  const [ospite, setOspite] = useState(true)
  const [partendo, setPartendo] = useState(false)
  const [errore, setErrore] = useState(null)
  // Il ref chiude la porta subito: `partendo` arriva solo al prossimo disegno,
  // e due tocchi rapidi lo leggerebbero tutti e due a false (due prove).
  const inVolo = useRef(false)

  const scriviNome = (v) => { setNome(v); if (v) setAtleta(null); setErrore(null) }
  const scegliAtleta = (a) => { setAtleta(a); setNome(''); setErrore(null) }
  const pronto = !!atleta || nome.trim().length >= 1

  const parti = async () => {
    if (!pronto || inVolo.current) return
    inVolo.current = true
    setPartendo(true)
    setErrore(null)
    try {
      const r = await iniziaPer({
        sesso, utenteId: atleta ? atleta.id : null, nome: atleta ? null : nome.trim(), ospite,
      })
      if (r.errore) {
        vibraErrore()
        setErrore(ERRORI[r.errore] || ERRORE_GENERICO)
        inVolo.current = false
        setPartendo(false)
        return
      }
      ricordaSesso(uid, sesso)
      vibraSuccesso()
      onPartito(r.workoutId)
    } catch (e) {
      console.warn('Prova per un ospite non partita:', e)
      vibraErrore()
      setErrore(MESSAGGIO_RETE)
      inVolo.current = false
      setPartendo(false)
    }
  }

  const mostraInterruttore = !atleta || eAdmin

  return (
    <CorniceFoglio titolo="Fai partire per un ospite" sottotitolo="La prova è sua, il tempo va a lui"
      onChiudi={onChiudi} bloccata={partendo} z="z-[110]">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h3 className={`${LABEL} px-1`}>Categoria</h3>
          <Selettore etichetta="Categoria" voci={[['uomo', 'Uomo'], ['donna', 'Donna']]} valore={sesso}
            onScegli={(s) => { vibraScelta(); setSesso(s) }} />
        </div>

        <div className="flex flex-col gap-2">
          {/* «Nome in classifica» (committente, 15/12/2026): anche un nickname.
              Collegato poi al profilo, resta questo il nome in classifica
              (challenge_nome_2026-12-15.sql, `challenge_persone.nome_classifica`). */}
          <h3 className={`${LABEL} px-1`}>Nome in classifica</h3>
          <input type="text" aria-label="Nome in classifica" value={nome} maxLength={60}
            onChange={e => scriviNome(e.target.value)} placeholder="Nome e cognome, o un nickname"
            className="w-full bg-[#111] border border-[#333] rounded-xl px-4 py-3 text-[15px] font-semibold text-white
                       placeholder:text-gray-500 focus:outline-none focus:border-brand/60 transition" />
        </div>

        {puoScegliereAtleta && (
          <div className="flex flex-col gap-2">
            <h3 className={`${LABEL} px-1`}>Oppure scegli un atleta</h3>
            {atleta && <p className="px-1 text-[13.5px] font-bold text-brand">{nomeAtleta(atleta)}</p>}
            <ScegliAtleta onScelto={scegliAtleta} sceltoId={atleta?.id || null} />
          </div>
        )}

        {mostraInterruttore && (
          <div className="flex items-center justify-between gap-3 px-1">
            <span className="text-[15px] font-bold text-white">Ospite ufficiale</span>
            <button type="button" role="switch" aria-checked={ospite} aria-label="Ospite ufficiale"
              onClick={() => { vibraScelta(); setOspite(o => !o) }}
              className={`relative w-12 h-7 rounded-full border transition-colors ${ospite ? 'bg-brand border-brand' : 'bg-[#111] border-[#333]'}`}>
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${ospite ? 'translate-x-5' : ''}`} />
            </button>
          </div>
        )}

        {errore && <p role="alert" className="px-1 text-[13.5px] text-red-500">{errore}</p>}

        <button type="button" onClick={parti} disabled={!pronto || partendo}
          className={`${BOTTONE_BRAND} relative w-full disabled:opacity-40`}>
          <span className={partendo ? 'opacity-0' : ''}>Fai partire</span>
          {partendo && <span className="absolute inset-0 flex items-center justify-center"><Puntini /></span>}
        </button>
      </div>
    </CorniceFoglio>
  )
}
