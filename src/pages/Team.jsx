// Team — /team per lo staff (06/11/2026, spec §6; rifatta il 22/12/2026): gli atleti
// ricevono un invito, entra chi accetta, e si sfidano. Un admin vede anche i team
// degli altri coach, in fondo. Tabelle assenti (migrazione non applicata) = lo dice
// la pagina, MAI un alert.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import { useIndietro } from '../useIndietro'
import { creaTeam, invita } from '../lib/teamDb'
import { leggiTeam } from '../lib/gruppiTeam'
import { mostraErrore } from '../lib/alert'
import { vibraSuccesso } from '../lib/aptica'
import ElencoGruppi from '../components/ElencoGruppi'
import FoglioNuovoTeam from '../components/FoglioNuovoTeam'

const VUOTO = { titolo: 'Ancora nessun team', dettaglio: 'Invita gli atleti che vuoi far sfidare o che preparano la stessa gara. Entra solo chi accetta.', azione: 'Crea il primo team' }
const NON_C_E = { titolo: 'I team non sono ancora disponibili', dettaglio: 'Arrivano con un prossimo aggiornamento.' }

export default function Team() {
  const { user } = useAuth() || {}
  const navigate = useNavigate()
  const indietro = useIndietro('/athletes')
  const [dati, setDati] = useState(null)
  const [errore, setErrore] = useState(false)
  const [nuovo, setNuovo] = useState(false)
  const carica = useCallback(() => leggiTeam(user?.id)
    .then(d => { setDati(d); setErrore(false) })
    .catch(e => { console.warn('Team non caricati:', e); setErrore(true) }), [user?.id])
  useEffect(() => { carica() }, [carica])

  const crea = async ({ atleti, ...campi }) => {
    let id
    try {
      ({ id } = await creaTeam(campi))
    } catch (e) {
      if (e?.code === '23505') return 'Hai già un team con questo nome.'
      console.warn('Team non creato:', e)
      return 'Non sono riuscito a creare il team. Controlla la connessione e riprova.'
    }
    try {
      if (atleti.length) await invita(id, atleti)
      vibraSuccesso()
    } catch (e) {
      // Il team c'è: si apre lo stesso, se no riprovando direbbe «hai già un team con questo nome».
      console.warn('Inviti non partiti:', e)
      mostraErrore('Il team è creato, ma gli inviti non sono partiti. Riprova da «Invita».')
    }
    navigate(`/team/${id}`)
    return null
  }

  const disponibile = dati?.disponibile !== false
  return (
    <>
      <ElencoGruppi titolo="Team" nuovo={disponibile ? 'Nuovo team' : null} elenco={dati?.elenco ?? null} errore={errore} onRiprova={carica} onIndietro={indietro}
        spiega="Gli atleti ricevono un invito e sanno di farne parte. Chi accetta partecipa alle sfide."
        vuoto={disponibile ? VUOTO : NON_C_E}
        onNuovo={() => setNuovo(true)} onApri={t => navigate(`/team/${t.id}`)} />
      {nuovo && <FoglioNuovoTeam coachId={user?.id} onCrea={crea} onChiudi={() => setNuovo(false)} />}
    </>
  )
}
