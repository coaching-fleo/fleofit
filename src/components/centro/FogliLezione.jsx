// FogliLezione.jsx — i due fogli di una lezione del centro (FoglioLezione e la
// scelta del workout) e le scritture che fanno. Estratti da SettimanaCentro il
// 09/12/2026 perché li usa anche la Home del centro: stesso foglio, stesse
// azioni, in un punto solo.
//
// Lo stato (quale lezione è aperta, per quali lezioni si sceglie) lo tiene il
// genitore; dopo ogni scrittura, riuscita o no, si chiama `onCambiato` per
// rileggere: copie e posti li decide il database, non si indovinano qui.

import { useNavigate } from 'react-router-dom'
import { assegna, aggiornaLezione, avvisaAnnullate } from '../../lib/centroDb'
import { mostraErrore } from '../../lib/alert'
import { vibraSuccesso } from '../../lib/aptica'
import FoglioLezione from './FoglioLezione'
import FoglioSceltaWorkout from './FoglioSceltaWorkout'

/** I messaggi del database (centro_assegna) in italiano. */
function testoErrore(e) {
  const m = String(e?.message || '')
  if (m.includes('lezione passata')) return 'Questa lezione è già passata: aggiorna la settimana.'
  if (m.includes('non autorizzato')) return 'Non sei più coach di questo centro.'
  if (m.includes('workout non trovato')) return 'Questo workout non è più disponibile.'
  return 'Non sono riuscito ad assegnare il workout. Controlla la connessione e riprova.'
}

export default function FogliLezione({
  centro, nomeClasse, laterale = false, aperta, scelta, onAperta, onScelta, onCambiato, onFatto,
  daHome = false, onPrimaDiUscire,
}) {
  const navigate = useNavigate()

  const assegnaA = async (ids, workoutId) => {
    try {
      await assegna(ids, workoutId)
      vibraSuccesso()
    } catch (e) {
      console.warn('Assegnazione non riuscita:', e)
      mostraErrore(testoErrore(e))
    }
    onCambiato()
  }

  const scelto = async (w) => {
    const { ids } = scelta
    onScelta(null); onAperta(null); onFatto?.()
    await assegnaA(ids, w.id)
  }
  const crea = () => {
    const { ids, data } = scelta
    // `da=home`: salvato il workout, il builder torna alla Home e non alla settimana.
    navigate(`/create?centro=${centro.id}&lezioni=${ids.join(',')}&date=${data}${daHome ? '&da=home' : ''}`)
  }

  const aggiorna = async (campi) => {
    try {
      await aggiornaLezione(aperta.id, campi)
      vibraSuccesso()
      // Annullata: chi era prenotato riceve la push (12/12/2026). Ripristinare non avvisa.
      if (campi.annullata === true) avvisaAnnullate(centro.id, [aperta.id])
      onAperta(null)
    } catch (e) {
      console.warn('Lezione non aggiornata:', e)
      mostraErrore('Non sono riuscito a cambiare la lezione.')
    }
    onCambiato()
  }

  return (
    <>
      {aperta && (
        <FoglioLezione lezione={aperta} nomeClasse={nomeClasse(aperta.classe_id)} laterale={laterale}
          onScegli={() => onScelta({ ids: [aperta.id], data: aperta.data })}
          onTogli={async () => { onAperta(null); await assegnaA([aperta.id], null) }}
          onAggiorna={aggiorna}
          onApriWorkout={(id) => { onPrimaDiUscire?.(); navigate(`/workout/${id}`) }}
          onPrimaDiUscire={onPrimaDiUscire}
          onChiudi={() => onAperta(null)} />
      )}
      {scelta && (
        <FoglioSceltaWorkout centroId={centro.id} quante={scelta.ids.length} laterale={laterale}
          onScegli={scelto} onCrea={crea} onChiudi={() => onScelta(null)} />
      )}
    </>
  )
}
