// FoglioInvitaTeam — «Invita atleti» (06/11/2026, spec §6): gli atleti del coach che si
// possono invitare (`invitabili`), con la ricerca. Ricevono una notifica e decidono.
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { invitabili } from '../lib/membriTeam'
import { alterna, quantiAtleti } from '../lib/gruppiTeam'
import { BOTTONE_BRAND } from '../lib/stiliCard'
import CorniceFoglio from './CorniceFoglio'
import { ElencoSpunta } from './FoglioModificaGruppo'

export default function FoglioInvitaTeam({ membri, coachId, onInvita, onChiudi }) {
  const [atleti, setAtleti] = useState(null)
  const [errore, setErrore] = useState(false)
  const [scelti, setScelti] = useState(() => new Set())
  const [invio, setInvio] = useState(false)
  useEffect(() => {
    let vivo = true
    Promise.all([
      supabase.from('athletes').select('id, name, surname, photo_url, notes, deleted_at').order('name'),
      supabase.from('coach_atleti').select('athlete_id').eq('coach_id', coachId),
    ]).then(([a, c]) => {
      if (!vivo) return
      if (a.error || c.error) { setErrore(true); return }
      const ids = new Set((c.data || []).map(r => r.athlete_id))
      setAtleti(invitabili((a.data || []).filter(x => ids.has(x.id)), membri, coachId))
    })
    return () => { vivo = false }
  }, [membri, coachId])
  const invia = async (chiudi) => { setInvio(true); if (await onInvita([...scelti])) chiudi(); else setInvio(false) }
  return (
    <CorniceFoglio titolo="Invita atleti" sottotitolo="Ricevono una notifica e decidono se entrare" onChiudi={onChiudi}>
      {(chiudi) => (
        <div className="flex flex-col gap-3">
          {errore && <p role="alert" className="py-6 text-center text-[14px] text-red-400">Non riesco a caricare gli atleti. Controlla la connessione.</p>}
          {atleti && <ElencoSpunta atleti={atleti} scelti={scelti} onAlterna={id => setScelti(s => alterna(s, id))} />}
          <div className="sticky -bottom-5 -mx-4 px-4 pt-5 -mb-5 pb-5 bg-gradient-to-t from-[#141416] from-70% to-transparent">
            <button type="button" onClick={() => invia(chiudi)} disabled={!scelti.size || invio} className={`${BOTTONE_BRAND} w-full`}>
              {scelti.size ? `Invita ${quantiAtleti(scelti.size)}` : 'Invita'}
            </button>
          </div>
        </div>
      )}
    </CorniceFoglio>
  )
}
