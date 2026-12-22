// Gruppo — /gruppi/:id: chi c'è, «Assegna workout» e «Modifica» (22/12/2026). Lo
// vede solo il coach: niente inviti né sfide, quelli sono dei Team.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../App'
import { useIndietro } from '../useIndietro'
import { leggiGruppi } from '../lib/gruppiTeam'
import { VETRO } from '../lib/stiliCard'
import { RigaMembro, SezioneTeam, TestataTeam } from '../components/TeamUI'
import { AzioniGruppo, EtichettaGruppo } from '../components/GruppoUI'
import FoglioModificaGruppo from '../components/FoglioModificaGruppo'
import FoglioAssegnaGruppo from '../components/FoglioAssegnaGruppo'

export default function Gruppo() {
  const { id } = useParams()
  const { user } = useAuth() || {}
  const navigate = useNavigate()
  const indietro = useIndietro('/gruppi')
  const [dati, setDati] = useState(null)
  const [errore, setErrore] = useState(false)
  const [foglio, setFoglio] = useState(null)
  const carica = useCallback(() => leggiGruppi()
    .then(d => {
      if (!d.elenco.some(g => g.id === id)) { navigate('/gruppi', { replace: true }); return }
      setDati(d); setErrore(false)
    })
    .catch(e => { console.warn('Gruppo non caricato:', e); setErrore(true) }), [id, navigate])
  useEffect(() => { carica() }, [carica])
  const gruppo = dati?.elenco.find(g => g.id === id)
  return (
    <div className="min-h-screen text-white px-4 pt-[calc(var(--margine-alto)+1rem)] pb-[var(--fondo-pagina)]">
      <TestataTeam titolo={gruppo?.nome || 'Gruppo'} onIndietro={indietro} />
      {errore && !gruppo && <p role="alert" className="mt-6 text-center text-[15px] text-gray-300">Non riesco a caricare il gruppo. <button type="button" onClick={carica} className="font-bold text-white underline">Riprova</button></p>}
      {gruppo && (
        <div className="cascata max-w-2xl mx-auto flex flex-col gap-6 mt-1">
          <div className="flex items-center justify-between gap-3"><EtichettaGruppo /><button type="button" onClick={() => setFoglio('modifica')} className={`shrink-0 min-h-11 px-4 rounded-[13px] text-[14px] font-bold ${VETRO}`}>Modifica</button></div>
          <AzioniGruppo onAssegna={() => setFoglio('assegna')} assegnaSpento={!gruppo.membri.length} />
          <SezioneTeam etichetta={`Atleti · ${gruppo.membri.length}`}>
            <ul className="flex flex-col gap-2">
              {gruppo.membri.map(a => <RigaMembro key={a.id} atletaId={a.id} nome={a.name} cognome={a.surname} foto={a.photo_url} onApri={x => navigate(`/athletes/${x}`)} />)}
            </ul>
          </SezioneTeam>
        </div>
      )}
      {foglio === 'modifica' && <FoglioModificaGruppo gruppo={gruppo} soli={dati.soli} atleti={dati.atleti} coach={user?.id} onFatto={carica}
        onEliminato={() => navigate('/gruppi', { replace: true })} onChiudi={() => setFoglio(null)} />}
      {foglio === 'assegna' && <FoglioAssegnaGruppo nome={gruppo.nome} atletiIds={gruppo.membri.map(a => a.id)} onChiudi={() => setFoglio(null)} />}
    </div>
  )
}
