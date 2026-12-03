// «Calendario del telefono»: accende il calendario «PUSHFIT» con i promemoria
// dei workout. Sta nel profilo, «App e dispositivi connessi» → Calendari (dal
// 03/12/2026, scelta del committente; prima era in Impostazioni), con l'aspetto
// di `RigaProfilo` e un interruttore. Il permesso si chiede al primo tocco, mai
// all'avvio. Spegnere cancella il calendario. Chi la monta controlla prima
// `calendarioPossibile()` (src/lib/calendarioStato.js).
import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { CalendarDays } from 'lucide-react'
import { Interruttore } from './ImpostazioniUI'
import { statoPermesso, chiediPermesso } from '../lib/calendarioNativo'
import { leggiStato, scriviStato } from '../lib/calendarioStato'
import { spegniCalendario } from '../lib/sincronizzaCalendario'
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
      if (acceso && !negato) {
        // Dalla coda della sincronizzazione: prima si ferma, poi si cancella.
        await spegniCalendario(uid)
        setAcceso(false)
      } else if (await chiediPermesso()) {
        // Accendere, o riaccendere dopo il permesso tolto: l'id del calendario
        // resta quello di prima, così non ne nasce un secondo.
        scriviStato(uid, { ...leggiStato(uid), acceso: true })
        setAcceso(true)
        setNegato(false)
        sincronizzaPigro(uid)
      } else {
        // Negato: non si spegne niente. iOS non richiede due volte, la riga dice dove ridarlo.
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
    <div className="w-full -mx-1 px-1 py-2.5 flex items-center gap-3.5">
      <span className="w-[38px] h-[38px] shrink-0 rounded-full bg-[#232327] grid place-items-center text-gray-300">
        <CalendarDays size={18} aria-hidden="true" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-bold text-white">{TITOLO}</span>
        <span className="block text-[13px] font-semibold text-muted text-pretty">{dettaglio}</span>
      </span>
      <Interruttore attivo={acceso && !negato} onCambia={cambia} occupato={occupato} etichetta={TITOLO} />
    </div>
  )
}
