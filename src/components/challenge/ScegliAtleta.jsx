// ScegliAtleta.jsx — la lista degli atleti per far partire una prova condotta:
// ricerca per nome e un tocco sceglie. Carica da sola (la RLS decide chi si
// vede) ed è indipendente dal foglio: la riusa anche la pagina dello staff.
// Una lettura fallita = un avviso calmo con «Riprova», mai un alert.

import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { CampoRicerca } from '../ArchivioUI'
import { escludiDallaRubrica } from '../../lib/constants'
import { filtraPerNome, nomeAtleta } from '../../lib/rigaAtleta'
import { vibraScelta } from '../../lib/aptica'
import { VETRO } from '../../lib/stiliCard'

export default function ScegliAtleta({ onScelto, sceltoId = null }) {
  // undefined = in lettura · array · null = errore
  const [atleti, setAtleti] = useState(undefined)
  const [termine, setTermine] = useState('')
  const [giri, setGiri] = useState(0)

  const carica = useCallback(() => {
    let vivo = true
    Promise.resolve(supabase.from('athletes').select('id, name, surname').is('deleted_at', null).order('name'))
      .then(({ data, error }) => { if (vivo) setAtleti(error ? null : escludiDallaRubrica(data || [])) })
      .catch(() => { if (vivo) setAtleti(null) })
    return () => { vivo = false }
  }, [])

  useEffect(() => carica(), [carica, giri])

  if (atleti === null) {
    return (
      <div className="flex flex-col items-start gap-3 px-1">
        <p role="alert" className="text-sm text-gray-300">Non riesco a caricare gli atleti.</p>
        <button type="button" onClick={() => { setAtleti(undefined); setGiri(g => g + 1) }}
          className={`min-h-[40px] px-4 rounded-full text-[14px] font-bold text-white ${VETRO}`}>
          Riprova
        </button>
      </div>
    )
  }

  const visibili = filtraPerNome(atleti || [], termine)

  return (
    <div className="flex flex-col gap-2">
      <CampoRicerca valore={termine} onCambia={setTermine} etichetta="Cerca un atleta" placeholder="Cerca un atleta" />
      {atleti === undefined && <div className="h-12 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] animate-pulse" aria-hidden="true" />}
      {atleti && visibili.length === 0 && <p className="px-1 text-[13.5px] text-gray-400">Nessun atleta trovato.</p>}
      {atleti && visibili.length > 0 && (
        <ul className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
          {visibili.map(a => (
            <li key={a.id}>
              <button type="button" aria-pressed={a.id === sceltoId}
                onClick={() => { vibraScelta(); onScelto(a) }}
                className={`w-full min-h-[44px] px-4 rounded-2xl text-left text-[15px] font-bold border transition
                            ${a.id === sceltoId ? 'border-brand text-brand bg-brand/[.07]' : 'border-white/[.06] text-white bg-white/[.035]'}`}>
                {nomeAtleta(a)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
