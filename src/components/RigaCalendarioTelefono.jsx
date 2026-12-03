// «Calendario del telefono» in Impostazioni: accende il calendario «PUSHFIT»
// con i promemoria dei workout. Il permesso si chiede al primo tocco, mai
// all'avvio. Spegnere cancella il calendario. Solo atleta, solo app: chi monta
// questa riga decide se mostrarla.
import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { CalendarDays } from 'lucide-react'
import { RigaInterruttore, Separatore } from './ImpostazioniUI'
import { statoPermesso, chiediPermesso, cancellaCalendario } from '../lib/calendarioNativo'
import { leggiStato, scriviStato, STATO_SPENTO } from '../lib/calendarioStato'
import { sincronizzaPigro } from '../useCalendarioTelefono'
import { NOME_APP } from '../lib/marchio'

const TITOLO = 'Calendario del telefono'

function testoRifiuto() {
  return Capacitor.getPlatform() === 'android'
    ? `Spento da Android: Impostazioni → App → ${NOME_APP} → Autorizzazioni`
    : `Spento da iOS: Impostazioni → ${NOME_APP} → Calendari`
}

export default function RigaCalendarioTelefono({ uid }) {
  const [acceso, setAcceso] = useState(() => leggiStato(uid).acceso)
  const [negato, setNegato] = useState(false)
  const [occupato, setOccupato] = useState(false)

  // Acceso, ma il permesso può essere stato tolto dalle impostazioni del telefono.
  useEffect(() => {
    if (!acceso) return
    let vivo = true
    statoPermesso().then(p => { if (vivo) setNegato(p !== 'granted') })
    return () => { vivo = false }
  }, [acceso])

  const cambia = async () => {
    if (occupato) return
    setOccupato(true)
    try {
      if (acceso) {
        await cancellaCalendario(leggiStato(uid).calendarioId)
        scriviStato(uid, { ...STATO_SPENTO, eventi: {} })
        setAcceso(false)
        setNegato(false)
      } else if (await chiediPermesso()) {
        scriviStato(uid, { ...leggiStato(uid), acceso: true })
        setAcceso(true)
        setNegato(false)
        sincronizzaPigro(uid)
      } else {
        setNegato(true)
      }
    } finally {
      setOccupato(false)
    }
  }

  const dettaglio = negato ? testoRifiuto()
    : acceso ? `I tuoi allenamenti nel calendario ${NOME_APP}`
    : 'Spento: i promemoria restano nell\'app'

  return (
    <>
      <Separatore />
      <RigaInterruttore icona={CalendarDays} tono="brand" titolo={TITOLO}
        dettaglio={dettaglio} attivo={acceso && !negato} onCambia={cambia} occupato={occupato} />
    </>
  )
}
