import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { variazione } from '../../../lib/analisiCorsa'
import { testoKm, testoOre, testoPasso, testoQuota } from './formato'

/**
 * La freccia rispetto alle stesse settimane prima: verde se va meglio,
 * arancione se va peggio. Per il passo meglio = scende. Senza un numero di
 * prima non c'è freccia (il posto resta, così le caselle non saltano).
 */
function Freccia({ ora, prima, meglio = 'su' }) {
  const d = variazione(ora, prima)
  if (d === null) return null
  if (Math.abs(d) < 0.005) return <span className="text-[11.5px] font-bold text-gray-500">come prima</span>
  const bene = meglio === 'su' ? d > 0 : d < 0
  const Icona = d > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11.5px] font-bold tabular-nums ${bene ? 'text-green-500' : 'text-orange-500'}`}>
      <Icona size={13} aria-hidden="true" />{testoQuota(Math.abs(d))}
    </span>
  )
}

// «5:21 /km» → valore grande «5:21» e unità piccola «/km»: in una casella
// stretta il numero intero vale più dell'unità. Solo km e /km: «14 h 05» e
// «6 su 8» restano interi.
function separa(testo) {
  const m = /^(.+) (km|\/km)$/.exec(testo)
  return m ? [m[1], m[2]] : [testo, null]
}

function Casella({ titolo, valore, children }) {
  const [numero, unita] = separa(valore)
  return (
    <div data-testid="casella-corsa" className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl p-4 min-w-0 flex flex-col">
      <p className="text-xs font-semibold text-gray-500 min-h-[2lh] md:min-h-0">{titolo}</p>
      <p className="mt-auto pt-1 text-2xl md:text-3xl font-black tracking-tight text-white tabular-nums whitespace-nowrap">
        {numero}{unita && ' '}{unita && <span className="text-[13px] md:text-sm font-bold tracking-normal text-gray-400">{unita}</span>}
      </p>
      {/* Posto riservato: con o senza la riga sotto la casella ha la stessa altezza. */}
      <div className="mt-1 min-h-[18px]">{children}</div>
    </div>
  )
}

/**
 * Le quattro caselle in testa alla sezione corsa: distanza, tempo, passo medio
 * e «Corse programmate fatte» («14 su 16»). Sotto l'ultima, «nel passo: 2 su 3»
 * solo quando ci sono almeno tre corse col programma (`nelPasso` non null).
 */
export default function CaselleCorsa({ numeri, prima, programmate, nelPasso, giorni }) {
  return (
    <section aria-label="I numeri delle corse" className="flex flex-col gap-1.5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Casella titolo="Distanza" valore={testoKm(numeri.km)}>
          <Freccia ora={numeri.km} prima={prima?.km} />
        </Casella>
        <Casella titolo="Tempo" valore={testoOre(numeri.ore)}>
          <Freccia ora={numeri.ore} prima={prima?.ore} />
        </Casella>
        <Casella titolo="Passo medio" valore={testoPasso(numeri.passoMedio_s)}>
          <Freccia ora={numeri.passoMedio_s} prima={prima?.passoMedio_s} meglio="giu" />
        </Casella>
        <Casella titolo="Corse programmate fatte"
          valore={programmate ? `${programmate.fatte} su ${programmate.assegnate}` : '—'}>
          <p data-testid="riga-nel-passo" className="text-[11.5px] font-bold text-gray-400 tabular-nums">
            {nelPasso ? `nel passo: ${nelPasso.dentro} su ${nelPasso.totale}` : ''}
          </p>
        </Casella>
      </div>
      <p className="px-1 text-[11px] text-gray-500">
        {/* La finestra vera: tanti giorni quanti ne ha il periodo fino a oggi, subito prima. */}
        Le frecce confrontano con {giorni === 1 ? 'il giorno subito prima' : `i ${giorni} giorni subito prima`}.
      </p>
    </section>
  )
}
