// FoglioNuovaSfida — «Crea una sfida» (06/11/2026, spec §6): workout, giorno, cosa si
// misura. Lo stesso allenamento SENZA sfida è «Assegna workout» (FoglioAssegnaGruppo).
import { useState } from 'react'
import { format } from 'date-fns'
import { METRICHE } from '../lib/sfidaTeam'
import { ETICHETTE_METRICA } from '../lib/membriTeam'
import { quantiAtleti } from '../lib/gruppiTeam'
import { BOTTONE_BRAND, LABEL } from '../lib/stiliCard'
import CorniceFoglio from './CorniceFoglio'
import CustomDatePicker from './CustomDatePicker'
import SceltaWorkout from './SceltaWorkout'
import { Pillola } from './TeamUI'

export default function FoglioNuovaSfida({ nome, dentro, onCrea, onChiudi }) {
  const [scelto, setScelto] = useState(null)
  const [data, setData] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [metrica, setMetrica] = useState(null)
  const [invio, setInvio] = useState(false)
  const crea = async (chiudi) => {
    setInvio(true)
    if (await onCrea({ workoutId: scelto.id, metrica, data })) chiudi()
    else setInvio(false)
  }
  return (
    <CorniceFoglio titolo="Crea una sfida" sottotitolo={`${nome} · ${quantiAtleti(dentro)}`} onChiudi={onChiudi}>
      {(chiudi) => (
        <div className="flex flex-col gap-4">
          <SceltaWorkout scelto={scelto} onScegli={setScelto} />
          {scelto && <>
            <div className="flex flex-col gap-1.5">
              <span className={`${LABEL} px-1`}>Quando</span>
              <CustomDatePicker date={data} onChange={setData} className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 hover:border-brand text-base w-full" />
            </div>
            <div className="flex flex-col gap-2">
              <span className={`${LABEL} px-1`}>Cosa si misura</span>
              <div role="radiogroup" aria-label="Cosa si misura" className="flex flex-wrap gap-2">
                {METRICHE.map(m => <Pillola key={m} radio attivo={metrica === m} onClick={() => setMetrica(m)}>{ETICHETTE_METRICA[m]}</Pillola>)}
              </div>
              <p className="px-1 text-[13px] text-gray-400">
                {!metrica ? 'Scegli il dato su cui si confrontano.' : metrica === 'tempo' ? 'Vince il tempo più basso.' : 'Vince il numero più alto.'}
              </p>
            </div>
            <button type="button" onClick={() => crea(chiudi)} disabled={!metrica || invio} className={`${BOTTONE_BRAND} w-full mt-1`}>
              {invio ? 'Creo…' : 'Crea la sfida'}
            </button>
          </>}
        </div>
      )}
    </CorniceFoglio>
  )
}
