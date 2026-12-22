// Gruppi — /gruppi: i gruppi del coach (22/12/2026, prima il foglio «I tuoi gruppi»
// di Atleti). Li vede solo lui: niente inviti e niente sfide, quelli sono dei Team.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import { useIndietro } from '../useIndietro'
import { leggiGruppi } from '../lib/gruppiTeam'
import ElencoGruppi from '../components/ElencoGruppi'
import FoglioModificaGruppo from '../components/FoglioModificaGruppo'

export default function Gruppi() {
  const { user } = useAuth() || {}
  const navigate = useNavigate()
  const indietro = useIndietro('/athletes')
  const [dati, setDati] = useState(null)
  const [errore, setErrore] = useState(false)
  const [nuovo, setNuovo] = useState(false)
  const carica = useCallback(() => leggiGruppi()
    .then(d => { setDati(d); setErrore(false) })
    .catch(e => { console.warn('Gruppi non caricati:', e); setErrore(true) }), [])
  useEffect(() => { carica() }, [carica])
  return (
    <>
      <ElencoGruppi titolo="Gruppi" nuovo="Nuovo gruppo" elenco={dati?.elenco ?? null} errore={errore} onRiprova={carica} onIndietro={indietro}
        spiega="Li vedi solo tu. Servono ad assegnare un workout a più atleti in un colpo solo."
        vuoto={{ titolo: 'Ancora nessun gruppo', dettaglio: 'Metti insieme gli atleti che si allenano allo stesso modo. Loro non ricevono niente.', azione: 'Crea il primo gruppo' }}
        onNuovo={() => setNuovo(true)} onApri={g => navigate(`/gruppi/${g.id}`)} />
      {nuovo && <FoglioModificaGruppo soli={dati.soli} atleti={dati.atleti} coach={user?.id} onChiudi={() => setNuovo(false)}
        onFatto={r => navigate(`/gruppi/${r.id}`)} />}
    </>
  )
}
