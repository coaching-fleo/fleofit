// Il report di un atleta, uno solo per ogni periodo: cosa fare, le tre colonne, le
// sedute. Cambiare periodo cambia i numeri, mai la pagina.
import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { vibraScelta } from '../../lib/aptica'
import { separaCodice } from '../../lib/codiceWorkout'
import ErroreCaricamento from '../ErroreCaricamento'
import { VuotoReport } from '../ReportUI'
import { useGara } from './useGara'
import TreColonne from './TreColonne'
import { CARTA, Dettaglio } from './Pezzi'

function Gara({ gara }) {
  const manca = gara.giorni === 0 ? 'Oggi' : gara.giorni === 1 ? 'Domani' : gara.giorni < 14 ? `${gara.giorni} giorni` : `${gara.settimane} settimane`
  const nome = separaCodice(gara.titolo).nome || 'gara'
  return (
    <p className="mt-3 md:mt-0 shrink-0 text-[14px] font-semibold text-gray-300">
      <strong className="font-black text-white">{manca}</strong>{gara.giorni < 2 ? `: ${nome}` : ` a ${nome}`}
    </p>
  )
}

function CosaFare({ fare, gara, onRegole }) {
  return (
    <section aria-label="Cosa fare" className={`${CARTA} p-5 md:flex md:items-center md:gap-8`}>
      <div className="flex items-start gap-3 md:flex-1">
        <div className="flex-1 min-w-0">
          <h2 className="text-[20px] font-black leading-tight tracking-[-.02em] text-white">{fare.titolo}</h2>
          <p className="mt-1.5 text-[14px] font-medium leading-snug text-gray-400">{fare.motivo}</p>
          {fare.senzaProgramma && <p className="mt-2 text-[14px] font-semibold leading-snug text-orange-400">Non ha ancora allenamenti per la settimana prossima.</p>}
        </div>
        <button type="button" onClick={onRegole} aria-label="Regole del report"
          className="md:hidden tocco-ampio shrink-0 w-9 h-9 rounded-full bg-white/[.07] text-gray-300 flex items-center justify-center hover:text-white">
          <SlidersHorizontal size={16} aria-hidden="true" />
        </button>
      </div>
      {gara && <Gara gara={gara} />}
    </section>
  )
}

export default function ReportUnico({ atletaId, desktop = false, dati, periodo, oggi, onRegole, onSeduta, onCorsa }) {
  const [aperta, setAperta] = useState(null)
  const gara = useGara(atletaId, oggi)
  if (dati.stato === 'carico') return <div aria-busy="true" aria-label="Sto leggendo i dati" className="mt-3 h-[520px] rounded-[22px] bg-[#1c1c1f] animate-pulse" />
  if (dati.stato === 'errore') return (
    <div className="mt-3"><ErroreCaricamento titolo="Non sono riuscito a leggere il report" onRiprova={dati.riprova} /></div>
  )
  if (dati.stato === 'assente') return <div className="mt-3"><VuotoReport titolo="Atleta non trovato" dettaglio="Potrebbe essere stato eliminato. Torna al report della squadra per vedere chi c’è." /></div>
  const azione = aperta && ['corsa', 'km'].includes(aperta.chiave) && onCorsa ? { testo: 'Apri l’analisi della corsa', vai: onCorsa } : null
  return (
    <div className="mt-3 flex flex-col gap-3">
      <CosaFare fare={dati.fare} gara={gara} onRegole={onRegole} />
      <TreColonne tessere={dati.tessere} desktop={desktop} onSeduta={onSeduta} onApri={(t) => { vibraScelta(); setAperta(t) }} />
      {aperta && <Dettaglio t={aperta} periodo={periodo} azione={azione} onSeduta={onSeduta} onChiudi={() => setAperta(null)} />}
    </div>
  )
}
