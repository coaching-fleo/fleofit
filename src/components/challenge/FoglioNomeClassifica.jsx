// FoglioNomeClassifica.jsx — l'admin sceglie il nome che la classifica mostra
// per una persona con l'account (un nome d'arte come «SESPO» per Edoardo
// Esposito), o lo toglie e torna il nome del profilo. Committente, 15/12/2026;
// colonna `challenge_persone.nome_classifica` (challenge_nome_2026-12-15.sql).
// Cornice: CorniceFoglio, lo stile dei fogli dell'app (regola del committente).
// Chi chiama (`onSalva(nome)`) salva e può lanciare: l'errore resta sotto il
// bottone, calmo, mai un alert.

import { useState } from 'react'
import CorniceFoglio from '../CorniceFoglio'
import { Puntini } from '../Puntini'
import { vibraErrore, vibraScelta } from '../../lib/aptica'
import { BOTTONE_BRAND, BOTTONE_QUIETO, LABEL } from '../../lib/stiliCard'

const CAMPO = 'w-full min-h-[48px] rounded-2xl bg-[#111] border border-[#333] px-4 text-[15px] font-semibold text-white ' +
  'placeholder:text-gray-600 focus:outline-none focus:border-brand'

/** `persona`: `{ nome, nomeClassifica }`, o null a foglio chiuso. */
export default function FoglioNomeClassifica({ persona, onChiudi, onSalva }) {
  if (!persona) return null
  return <Foglio persona={persona} onChiudi={onChiudi} onSalva={onSalva} />
}

function Foglio({ persona, onChiudi, onSalva }) {
  const [nome, setNome] = useState(persona.nomeClassifica || '')
  const [salvando, setSalvando] = useState(false)
  const [errore, setErrore] = useState(null)

  const pulito = nome.trim()
  const cambiato = pulito !== (persona.nomeClassifica || '')

  const salva = async (valore) => {
    if (salvando) return
    vibraScelta()
    setSalvando(true)
    setErrore(null)
    try {
      await onSalva(valore)
    } catch (e) {
      console.warn('Nome in classifica non salvato:', e)
      vibraErrore()
      setErrore('Non sono riuscito a salvarlo. Controlla la connessione e riprova.')
      setSalvando(false)
    }
  }

  return (
    <CorniceFoglio titolo="Nome in classifica" sottotitolo={persona.nome} onChiudi={onChiudi} bloccata={salvando} z="z-[110]">
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className={`${LABEL} px-1`}>Come compare</span>
          <input type="text" value={nome} maxLength={80} onChange={e => setNome(e.target.value)}
            placeholder={persona.nome} autoComplete="off" className={CAMPO} />
        </label>
        <p className="px-1 text-[13.5px] text-gray-400 leading-relaxed">
          In classifica e sulla TV si vede questo nome, per tutti i suoi tempi. Vuoto, si vede il nome del profilo.
        </p>

        {errore && <p role="alert" className="px-1 text-[13.5px] text-red-500">{errore}</p>}

        <button type="button" onClick={() => salva(pulito)} disabled={!cambiato || salvando}
          className={`${BOTTONE_BRAND} relative w-full disabled:opacity-40`}>
          <span className={salvando ? 'opacity-0' : ''}>Salva</span>
          {salvando && <span className="absolute inset-0 flex items-center justify-center"><Puntini /></span>}
        </button>
        {persona.nomeClassifica && (
          <button type="button" onClick={() => salva('')} disabled={salvando}
            className={`${BOTTONE_QUIETO} w-full disabled:opacity-40`}>
            Usa il nome del profilo
          </button>
        )}
      </div>
    </CorniceFoglio>
  )
}
