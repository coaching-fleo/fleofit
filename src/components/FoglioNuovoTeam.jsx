// FoglioNuovoTeam — «Nuovo team» (06/11/2026, spec §6): nome, la gara se c'è (solo
// gare future), se la classifica è visibile, e con `coachId` anche chi invitare
// (22/12/2026). `onCrea` torna un messaggio d'errore da mostrare nel foglio, o null.
import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { separaCodice } from '../lib/codiceWorkout'
import { format } from 'date-fns'
import { BOTTONE_BRAND, LABEL } from '../lib/stiliCard'
import { invitabili } from '../lib/membriTeam'
import { alterna, quantiAtleti } from '../lib/gruppiTeam'
import CorniceFoglio from './CorniceFoglio'
import { ElencoSpunta } from './FoglioModificaGruppo'
import { CAMPO_TEAM, CampoTeam, Interruttore } from './TeamUI'

const oggi = () => format(new Date(), 'yyyy-MM-dd')
const eGara = (w) => w?.sections?.category === 'Event' || w?.sections?.isEvent === true

export default function FoglioNuovoTeam({ coachId = null, onCrea, onChiudi }) {
  // Con `coachId` si scelgono subito gli atleti da invitare; dalla scheda di un atleta no.
  const [atleti, setAtleti] = useState(null)
  const [scelti, setScelti] = useState(() => new Set())
  const [nome, setNome] = useState('')
  const [evento, setEvento] = useState('')
  const [visibile, setVisibile] = useState(false)
  const [gare, setGare] = useState([])
  const [errore, setErrore] = useState(null)
  const [invio, setInvio] = useState(false)

  useEffect(() => {
    let vivo = true
    supabase.from('workouts').select('id, title, date, sections').gte('date', oggi()).order('date')
      .then(({ data, error }) => {
        if (!vivo) return
        if (error) { console.warn('Gare non caricate:', error); return }
        const visti = new Set()
        setGare((data || []).filter((w) => {
          if (!eGara(w) || !w.date || w.date < oggi() || visti.has(w.id)) return false
          visti.add(w.id)
          return true
        }))
      })
    return () => { vivo = false }
  }, [])

  useEffect(() => {
    if (!coachId) return undefined
    let vivo = true
    Promise.all([
      supabase.from('athletes').select('id, name, surname, photo_url, notes, deleted_at').order('name'),
      supabase.from('coach_atleti').select('athlete_id').eq('coach_id', coachId),
    ]).then(([a, c]) => {
      if (!vivo) return
      if (a.error || c.error) { setErrore('Non riesco a caricare gli atleti. Puoi creare il team e invitarli dopo.'); return }
      const ids = new Set(c.data.map(r => r.athlete_id))
      setAtleti(invitabili(a.data.filter(x => ids.has(x.id)), [], coachId))
    })
    return () => { vivo = false }
  }, [coachId])

  const crea = async (chiudi) => {
    if (!nome.trim() || invio) return
    setInvio(true)
    setErrore(null)
    const msg = await onCrea({ nome: nome.trim(), evento_id: evento || null, classifica_visibile: visibile, atleti: [...scelti] })
    if (msg) { setErrore(msg); setInvio(false) }
    else chiudi()
  }

  return (
    <CorniceFoglio titolo="Nuovo team" sottotitolo="Gli atleti ricevono un invito, entra chi accetta" onChiudi={onChiudi}>
      {(chiudi) => (
      <div className="flex flex-col gap-3.5 pb-1">
        <CampoTeam etichetta="Nome del team" valore={nome} onChange={(v) => { setNome(v); setErrore(null) }}
          maxLength={60} placeholder="Es. Doppia Hyrox Milano" errore={errore} />
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Gara (facoltativa)</span>
          <select aria-label="Gara (facoltativa)" value={evento} onChange={e => setEvento(e.target.value)} className={CAMPO_TEAM}>
            <option value="">Nessuna gara</option>
            {gare.map(g => <option key={g.id} value={g.id}>{`${separaCodice(g.title || '').nome || g.title} · ${g.date}`}</option>)}
          </select>
        </label>
        <div className="flex items-center gap-3">
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-bold text-white">Classifica visibile agli atleti</span>
            <span className="block text-[12.5px] font-medium text-muted">
              Se è accesa, i compagni vedono i risultati di tutti. Lo sanno prima di accettare.
            </span>
          </span>
          <Interruttore etichetta="Classifica visibile agli atleti" attivo={visibile} onCambia={() => setVisibile(v => !v)} />
        </div>
        {atleti && (
          <div className="flex flex-col gap-2.5 mt-1">
            <span className={`${LABEL} px-1`}>{scelti.size ? `Chi inviti · ${scelti.size}` : 'Chi inviti'}</span>
            <ElencoSpunta atleti={atleti} scelti={scelti} onAlterna={id => setScelti(x => alterna(x, id))} />
          </div>
        )}
        <div className="sticky -bottom-5 -mx-4 px-4 pt-5 -mb-5 pb-5 bg-gradient-to-t from-[#141416] from-70% to-transparent">
          <button type="button" onClick={() => crea(chiudi)} disabled={!nome.trim() || invio} className={`${BOTTONE_BRAND} w-full`}>
            {invio ? 'Creo…' : scelti.size ? `Crea e invita ${quantiAtleti(scelti.size)}` : 'Crea team'}
          </button>
        </div>
      </div>
      )}
    </CorniceFoglio>
  )
}
