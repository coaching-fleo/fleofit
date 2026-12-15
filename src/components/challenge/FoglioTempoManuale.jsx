// FoglioTempoManuale.jsx — lo staff scrive il tempo di un ospite senza account:
// nome, Uomo/Donna, tempo `m:ss`, `m:ss.d` o `m:ss.cc`, parziali facoltativi (uno per
// stazione, separati da virgole). Cornice: CorniceFoglio, lo stile dei fogli
// dell'app (regola del committente). «Aggiungi» resta spento finché nome e
// tempo non sono leggibili; chi chiama (`onAggiungi`) salva e può lanciare.

import { useState } from 'react'
import CorniceFoglio from '../CorniceFoglio'
import { Puntini } from '../Puntini'
import { Selettore } from './ChallengeUI'
import { leggiTempoScritto } from '../../lib/challenge'
import { vibraErrore, vibraScelta } from '../../lib/aptica'
import { BOTTONE_BRAND, LABEL } from '../../lib/stiliCard'

const CAMPO = 'w-full min-h-[48px] rounded-2xl bg-[#111] border border-[#333] px-4 text-[15px] font-semibold text-white ' +
  'placeholder:text-gray-600 focus:outline-none focus:border-brand'

/** '1:10, 2:00.5' → [70000, 120500]; vuoto → []; una voce illeggibile → null. */
function leggiParziali(testo) {
  const voci = testo.split(',').map(v => v.trim()).filter(Boolean)
  const ms = voci.map(leggiTempoScritto)
  return ms.some(m => m === null) ? null : ms
}

export default function FoglioTempoManuale({ aperto, onChiudi, onAggiungi }) {
  if (!aperto) return null
  return <Foglio onChiudi={onChiudi} onAggiungi={onAggiungi} />
}

function Foglio({ onChiudi, onAggiungi }) {
  const [nome, setNome] = useState('')
  const [sesso, setSesso] = useState('uomo')
  const [tempo, setTempo] = useState('')
  const [parziali, setParziali] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [errore, setErrore] = useState(null)

  const tempoMs = leggiTempoScritto(tempo)
  const parzialiMs = leggiParziali(parziali)
  const pronto = nome.trim() !== '' && tempoMs !== null && parzialiMs !== null && !salvando

  const aggiungi = async () => {
    if (!pronto) return
    setSalvando(true)
    setErrore(null)
    try {
      await onAggiungi({ nome: nome.trim(), sesso, tempoMs, parziali: parzialiMs })
    } catch (e) {
      console.warn('Tempo a mano non salvato:', e)
      vibraErrore()
      setErrore('Non sono riuscito a salvarlo. Controlla la connessione e riprova.')
      setSalvando(false)
    }
  }

  return (
    <CorniceFoglio titolo="Tempo a mano" sottotitolo="Per un ospite senza account" onChiudi={onChiudi} bloccata={salvando} z="z-[110]">
      <div className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          {/* Anche un nickname: collegato poi al profilo, resta il nome in
              classifica (challenge_nome_2026-12-15.sql, 15/12/2026). */}
          <span className={`${LABEL} px-1`}>Nome in classifica</span>
          <input type="text" value={nome} maxLength={80} onChange={e => setNome(e.target.value)}
            placeholder="Nome e cognome, o un nickname" autoComplete="off" className={CAMPO} />
        </label>

        <div className="flex flex-col gap-2">
          <h3 className={`${LABEL} px-1`}>Categoria</h3>
          <Selettore etichetta="Categoria" voci={[['uomo', 'Uomo'], ['donna', 'Donna']]} valore={sesso}
            onScegli={s => { vibraScelta(); setSesso(s) }} />
        </div>

        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-2">
          <span className={`${LABEL} px-1`}>Tempo</span>
          <input type="text" inputMode="decimal" value={tempo} onChange={e => setTempo(e.target.value)}
            placeholder="4:41.25" autoComplete="off" className={`${CAMPO} tabular-nums`} />
          </label>
          {tempo.trim() !== '' && tempoMs === null && (
            <span className="px-1 text-[12.5px] text-gray-400">Scrivilo come minuti:secondi, ad esempio 4:41 o 4:41.2.</span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-2">
          <span className={`${LABEL} px-1`}>Parziali (facoltativi, uno per stazione)</span>
          <input type="text" value={parziali} onChange={e => setParziali(e.target.value)}
            placeholder="1:10, 1:20, 1:05, 1:06" autoComplete="off" className={`${CAMPO} tabular-nums`} />
          </label>
          {parzialiMs === null && (
            <span className="px-1 text-[12.5px] text-gray-400">Separa i tempi con una virgola, ognuno come minuti:secondi.</span>
          )}
        </div>

        {errore && <p role="alert" className="px-1 text-[13.5px] text-red-500">{errore}</p>}

        <button type="button" onClick={aggiungi} disabled={!pronto} className={`${BOTTONE_BRAND} relative w-full disabled:opacity-40`}>
          <span className={salvando ? 'opacity-0' : ''}>Aggiungi</span>
          {salvando && <span className="absolute inset-0 flex items-center justify-center"><Puntini /></span>}
        </button>
      </div>
    </CorniceFoglio>
  )
}
