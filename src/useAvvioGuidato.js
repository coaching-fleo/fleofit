// useAvvioGuidato.js — quando aprire l'avvio guidato del box (spec
// docs/superpowers/specs/2026-12-11-centro-orario-guidato-design.md).
//
// Si apre da solo SOLO al titolare, con le classi già lette, zero classi
// fisse (le «singole» non contano) e `centri.avvio_guidato_fatto` falso. Con
// un database vecchio (`disponibile: false`) o una lettura fallita non si apre
// mai: meglio una settimana vuota che una procedura che ricompare.
//
// Una volta aperta resta aperta finché non si chiude: la prima classe salvata
// (rilette dal genitore o dal tempo reale) non deve farla sparire a metà. Una
// volta chiusa non torna da sola; `apri` la riapre a mano (Classi vuota).
// `disponibile` dice se il database ha la procedura: con uno vecchio il
// bottone «Procedura guidata» non compare (il ramo «No» porterebbe ad
// «Aggiungi lezione», che lì non c'è).

import { useEffect, useState } from 'react'
import { leggiAvvioGuidato } from './lib/centroDb'
import { classiFisse } from './lib/centroSettimana'

// I box per cui la procedura è stata chiusa in questa sessione. Chiudendola si
// cambia pagina (Home ↔ /centro/:id) e la pagina nuova rilegge il database
// mentre il segno «fatta» può essere ancora in viaggio: senza questa memoria
// la procedura appena chiusa si riaprirebbe di là.
const chiusiQui = new Set()

export function useAvvioGuidato({ centro, ruolo, classi }) {
  const titolare = ruolo === 'titolare'
  const id = centro?.id
  // null = non ancora letto (o non serve: chi non è titolare).
  const [stato, setStato] = useState(null)
  // 'attesa' → 'aperta' → 'chiusa'; `aMano` = riaperta dal bottone.
  const [fase, setFase] = useState('attesa')
  const [aMano, setAMano] = useState(false)
  // Un altro box nello stesso componente: si riparte da capo.
  const [per, setPer] = useState(id)
  if (per !== id) {
    setPer(id); setStato(null); setFase('attesa'); setAMano(false)
  }

  useEffect(() => {
    if (!titolare || !id) return
    let vivo = true
    // In una catena: anche un errore sincrono (un finto database senza la
    // funzione, nei test di altre schermate) finisce nel catch.
    Promise.resolve()
      .then(() => leggiAvvioGuidato(id))
      .then(r => { if (vivo) setStato(r) })
      .catch(e => {
        console.warn('Avvio guidato non letto:', e)
        if (vivo) setStato({ disponibile: false, fatto: false })
      })
    return () => { vivo = false }
  }, [titolare, id])

  const daAprire = titolare && fase === 'attesa' && classi != null && !chiusiQui.has(id)
    && classiFisse(classi).length === 0 && stato?.disponibile === true && stato.fatto === false
  // Aggiornare lo stato durante il render (non in un effetto): il foglio
  // compare nello stesso giro in cui le condizioni diventano vere.
  if (daAprire) setFase('aperta')

  return {
    mostra: titolare && (fase === 'aperta' || daAprire || aMano),
    disponibile: titolare && stato?.disponibile === true,
    apri: () => { if (titolare) setAMano(true) },
    chiudi: () => { chiusiQui.add(id); setFase('chiusa'); setAMano(false) },
  }
}
