// TelecomandoTV.jsx — dopo la schermata finale della PUSHFIT CHALLENGE, con la
// TV ancora collegata: tre tasti per rimettere sulla TV il tempo grosso, la
// classifica dei soli ospiti o quella globale, quante volte si vuole
// (committente, 15/12/2026). Sta nella classifica (/challenge?vista=classifica)
// e nella scheda del workout della prova.
//
// I dati sono quelli dell'ultima fine (src/lib/fineChallengeTV.js); la
// classifica si rilegge a ogni tocco, così è sempre quella di adesso. Il canale
// resta aperto finché il telecomando è a schermo e non chiude mai la TV.

import { useState } from 'react'
import { MonitorUp } from 'lucide-react'
import { leggiClassifica } from '../../lib/challengeDb'
import { segnaSullaTV, statoClassificaTV, telecomandoFine } from '../../lib/fineChallengeTV'
import { vibraScelta } from '../../lib/aptica'
import { CARD, LABEL } from '../../lib/stiliCard'
import { useCanaleTV } from './useCanaleTV'

const VOCI = [['tempo', 'Tempo'], ['ospiti', 'Solo ospiti'], ['globale', 'Globale']]

/** Il telecomando, se c'è da mostrarlo: con `schedaId`, solo per la prova di quella scheda. */
export default function TelecomandoTV({ schedaId = null }) {
  const dati = telecomandoFine(schedaId)
  if (!dati) return null
  return <Telecomando dati={dati} />
}

function Telecomando({ dati }) {
  const invia = useCanaleTV(dati.codici ?? dati.codice, { chiudi: false })
  const [sullaTV, setSullaTV] = useState(dati.sullaTV || 'tempo')
  const [mandando, setMandando] = useState(false)
  const [errore, setErrore] = useState(false)

  const scegli = async (cosa) => {
    if (mandando) return
    vibraScelta()
    setErrore(false)
    if (cosa === 'tempo') {
      invia(dati.fine)
    } else {
      setMandando(true)
      try {
        const { righe } = await leggiClassifica(dati.sesso)
        invia(statoClassificaTV({ righe, variante: cosa, sesso: dati.sesso, evidenzia: dati.chiave }))
      } catch {
        // La TV resta com'è: si può riprovare.
        setErrore(true)
        setMandando(false)
        return
      }
      setMandando(false)
    }
    segnaSullaTV(cosa)
    setSullaTV(cosa)
  }

  return (
    <section aria-label="Sulla TV" className={`${CARD} p-4 flex flex-col gap-3`}>
      <h2 className={`${LABEL} flex items-center gap-2`}><MonitorUp size={15} aria-hidden="true" />Sulla TV</h2>
      <div role="group" aria-label="Cosa mostra la TV" className="grid grid-cols-3 gap-1.5 bg-[#111] p-1.5 rounded-2xl border border-[#333]">
        {VOCI.map(([id, etichetta]) => (
          <button key={id} type="button" aria-pressed={sullaTV === id} disabled={mandando} onClick={() => scegli(id)}
            className={`min-h-[44px] rounded-xl text-[14px] font-bold transition active:scale-[.98] disabled:opacity-60
                        ${sullaTV === id ? 'bg-brand text-black' : 'text-gray-300 hover:text-white'}`}>
            {etichetta}
          </button>
        ))}
      </div>
      {errore && <p role="status" className="text-[13px] text-gray-400">Non riesco a leggere la classifica. Riprova.</p>}
    </section>
  )
}
