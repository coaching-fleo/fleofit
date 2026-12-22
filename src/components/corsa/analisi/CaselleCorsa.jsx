import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { variazione } from '../../../lib/analisiCorsa'
import { delQuota, testoKm, testoOre, testoPasso, testoQuota } from './formato'

/**
 * La freccia rispetto alle stesse settimane prima: verde se va meglio,
 * arancione se va peggio. Per il passo meglio = scende. Senza un numero di
 * prima non c'è freccia.
 */
function Freccia({ ora, prima, meglio = 'su' }) {
  const d = variazione(ora, prima)
  if (d === null) return null
  if (Math.abs(d) < 0.005) return <span className="text-[11.5px] font-bold text-gray-500">come prima</span>
  const bene = meglio === 'su' ? d > 0 : d < 0
  const Icona = d > 0 ? ArrowUpRight : ArrowDownRight
  const verso = meglio === 'giu' ? (d > 0 ? 'più lento' : 'più veloce') : d > 0 ? 'in aumento' : 'in calo'
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11.5px] font-bold tabular-nums ${bene ? 'text-green-500' : 'text-orange-500'}`}>
      <Icona size={13} aria-hidden="true" /><span className="sr-only">{verso} {delQuota(Math.abs(d))}</span>{testoQuota(Math.abs(d))}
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

function Casella({ titolo, valore, sotto = '', children }) {
  const [numero, unita] = separa(valore)
  return (
    <div data-testid="casella-corsa" className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl p-4 min-w-0 flex flex-col">
      <p className="text-xs font-semibold text-gray-500">{titolo}</p>
      <p className="mt-auto pt-1 text-2xl md:text-3xl font-black tracking-tight text-white tabular-nums whitespace-nowrap">
        {numero}{unita && ' '}{unita && <span className="text-[13px] md:text-sm font-bold tracking-normal text-gray-400">{unita}</span>}
      </p>
      {/* Posto riservato quando una casella ha la riga sotto; se non ce l'ha nessuna, niente vuoto. */}
      {sotto && <div className={`mt-1 ${sotto}`}>{children}</div>}
    </div>
  )
}

/** Di chi è un numero giallo, detto a chi non vede il colore. */
const DiChi = ({ nome }) => (nome ? <span className="sr-only">{nome}: </span> : null)

/** Il valore del confronto, in giallo sotto quello dell'atleta; un rettangolo finché si legge. */
function Accanto({ confronto, children }) {
  if (confronto.inCorso) return <span aria-hidden="true" className="block h-[14px] w-16 rounded bg-white/[.06] animate-pulse" />
  return <span className="block text-[13px] font-bold text-brand tabular-nums"><DiChi nome={confronto.nome} />{children}</span>
}

const testoFatte = (p) => (p ? `${p.fatte} su ${p.assegnate}` : '—')

/**
 * Le quattro caselle in testa alla sezione corsa: distanza, tempo, passo medio
 * e «Corse programmate fatte» («14 su 16»). Sotto l'ultima, «nel passo: 2 su 3»
 * solo quando ci sono almeno tre corse col programma (`nelPasso` non null).
 * Con un `confronto` (`{ inCorso }` o `{ nome, numeri, programmate, nelPasso }`) i suoi
 * valori prendono, in giallo, il posto delle frecce; `didascalia` dice di chi sono.
 */
export default function CaselleCorsa({ numeri, prima, programmate, nelPasso, giorni, confronto = null, didascalia = null }) {
  const suo = confronto?.inCorso ? {} : confronto
  // Col confronto l'ultima casella può avere due righe sotto: il posto lo tengono tutte, o i numeri non sono in riga.
  const conFrecce = !confronto && [[numeri.km, prima?.km], [numeri.ore, prima?.ore], [numeri.passoMedio_s, prima?.passoMedio_s]]
    .some(([ora, p]) => variazione(ora, p) !== null)
  const sotto = confronto ? 'min-h-[38px]' : conFrecce || nelPasso ? 'min-h-[18px]' : ''
  return (
    <section aria-label="I numeri delle corse" className="flex flex-col gap-1.5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Casella sotto={sotto} titolo="Distanza" valore={testoKm(numeri.km)}>
          {confronto ? <Accanto confronto={confronto}>{testoKm(suo.numeri?.km)}</Accanto>
            : <Freccia ora={numeri.km} prima={prima?.km} />}
        </Casella>
        <Casella sotto={sotto} titolo="Tempo" valore={testoOre(numeri.ore)}>
          {confronto ? <Accanto confronto={confronto}>{testoOre(suo.numeri?.ore)}</Accanto>
            : <Freccia ora={numeri.ore} prima={prima?.ore} />}
        </Casella>
        <Casella sotto={sotto} titolo="Passo medio" valore={testoPasso(numeri.passoMedio_s)}>
          {confronto ? <Accanto confronto={confronto}>{testoPasso(suo.numeri?.passoMedio_s)}</Accanto>
            : <Freccia ora={numeri.passoMedio_s} prima={prima?.passoMedio_s} meglio="giu" />}
        </Casella>
        <Casella sotto={sotto} titolo="Corse programmate fatte" valore={testoFatte(programmate)}>
          {confronto && <Accanto confronto={confronto}>{testoFatte(suo.programmate)}</Accanto>}
          <p data-testid="riga-nel-passo" className="text-[11.5px] font-bold text-gray-400 tabular-nums">
            {(nelPasso || suo?.nelPasso) && <>nel passo: {nelPasso ? `${nelPasso.dentro} su ${nelPasso.totale}` : '—'}</>}
            {suo?.nelPasso && <span className="text-brand"> · <DiChi nome={confronto.nome} />{suo.nelPasso.dentro} su {suo.nelPasso.totale}</span>}
          </p>
        </Casella>
      </div>
      {(didascalia || conFrecce) && (
        <p className="px-1 text-[11px] text-gray-500">
          {/* La finestra vera: tanti giorni quanti ne ha il periodo fino a oggi, subito prima. */}
          {didascalia || `Le frecce confrontano con ${giorni === 1 ? 'il giorno subito prima' : `i ${giorni} giorni subito prima`}.`}
        </p>
      )}
    </section>
  )
}
