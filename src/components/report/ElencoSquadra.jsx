// Gli atleti uno per uno: tabella ordinabile sul computer, righe sul telefono. Gli
// stessi numeri per ogni periodo; la striscia sono i giorni o le settimane.
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { decimale, oreMinuti } from '../../lib/reportSettimanale'
import { quandoFa } from '../../lib/tabellaAtleti'
import { ValoreDurata } from '../ValoreDurata'
import { CARTA } from './Pezzi'
import { Volto } from './Grafici'

const IN_VISTA = 20
const QUADRETTI_MASSIMI = 13
const COLORE = {
  fatto: 'bg-brand', parte: 'bg-brand/45', saltato: 'border border-orange-400/80', niente: 'bg-white/[.09]',
  pausa: 'bg-[repeating-linear-gradient(135deg,rgba(255,255,255,.16)_0_2px,transparent_2px_5px)]',
}
const DICE = { fatto: 'fatto', parte: 'fatto in parte', saltato: 'saltato', pausa: 'in pausa' }
const conSegno = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${decimale(Math.abs(n))}`

function Striscia({ passi, className = '' }) {
  const detto = passi.filter(p => DICE[p.stato]).map(p => `${p.nome}: ${DICE[p.stato]}`).join(', ')
  return (
    <span role="img" aria-label={detto || 'Niente in programma'} className={`flex ${passi.length > QUADRETTI_MASSIMI ? 'gap-px' : 'gap-1'} ${className}`}>
      {passi.map((p, i) => <i key={i} data-passo={p.stato} title={DICE[p.stato] && `${p.nome}: ${DICE[p.stato]}`} className={`flex-1 max-w-4 h-4 ${passi.length > QUADRETTI_MASSIMI ? 'rounded-[1px]' : 'rounded-[4px]'} ${COLORE[p.stato]}`} />)}
    </span>
  )
}

const tono = (r) => (r.daGuardare ? 'text-orange-400' : r.verdetto === 'carica' ? 'text-green-400' : 'text-gray-400')
const Vuoto = () => <span className="text-gray-500">—</span>
const LARGHE = '@max-[999px]:hidden'

const COLONNE = [
  { chiave: 'ordine', titolo: 'Atleta' },
  { chiave: 'passi', titolo: 'Andamento', fissa: true, cella: r => <Striscia passi={r.passi} className="w-[128px]" /> },
  { chiave: 'aderenza', titolo: 'Allenamenti', cella: r => (r.assegnate ? <>{r.sedute}<span className="font-medium text-gray-400"> su {r.assegnate}</span></> : <Vuoto />) },
  { chiave: 'minuti', titolo: 'Tempo', cella: r => (r.minuti == null ? <Vuoto /> : <ValoreDurata valore={oreMinuti(r.minuti)} unita="font-medium text-gray-400" />) },
  { chiave: 'rpeMedio', titolo: 'Sforzo', cella: r => (r.rpeMedio == null ? <Vuoto /> : decimale(r.rpeMedio)) },
  { chiave: 'scartoRpe', titolo: 'Sul previsto', className: LARGHE, cella: r => (r.scartoRpe == null ? <Vuoto /> : conSegno(r.scartoRpe)) },
  { chiave: 'acwr', titolo: 'Carico', cella: r => (r.acwr == null ? <Vuoto /> : `${decimale(r.acwr)}×`) },
  { chiave: 'comeSta', titolo: 'Come sta', className: LARGHE, cella: r => (r.comeSta == null ? <Vuoto /> : <>{decimale(r.comeSta)}<span className="font-medium text-gray-400"> su 5</span></>) },
  { chiave: 'ultima', titolo: 'Ultimo', className: LARGHE, cella: (r, oggi) => <span className="font-medium text-gray-300 whitespace-nowrap">{quandoFa(r.ultima, oggi) ?? <Vuoto />}</span> },
]

/** I valori che mancano stanno in fondo in qualunque verso: un «—» in cima non dice niente. */
function ordina(righe, { chiave, verso }) {
  if (chiave === 'ordine') return verso > 0 ? righe : [...righe].reverse()
  return [...righe].sort((a, b) => {
    const [x, y] = [a[chiave], b[chiave]]
    if (x == null || y == null) return (x == null) - (y == null)
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * verso
  })
}

const Nome = ({ r }) => (
  <span className="block min-w-0">
    <span className="block text-[14px] font-bold leading-snug text-white">{r.nome}</span>
    <span className={`block mt-0.5 text-[13px] font-semibold leading-snug ${tono(r)}`}>{r.etichetta}{r.daGuardare && <span className="font-medium text-gray-400">. {r.motivo}</span>}</span>
  </span>
)

function Tabella({ righe, ordine, onOrdine, onApri, oggi }) {
  return (
    <table className="mt-3 w-full text-[14px] tabular-nums">
      <thead>
        <tr className="text-left text-[13px] text-gray-400">
          {COLONNE.map(c => (
            <th key={c.chiave} scope="col" className={`pr-4 pb-1 font-semibold ${c.className || ''}`}
              aria-sort={ordine.chiave !== c.chiave ? 'none' : ordine.verso > 0 ? 'ascending' : 'descending'}>
              {c.fissa ? c.titolo : (
                <button type="button" onClick={() => onOrdine(c.chiave)} className="min-h-9 flex items-center gap-1 hover:text-white">
                  {c.titolo}{ordine.chiave === c.chiave && (ordine.verso > 0 ? <ArrowDown size={13} aria-hidden="true" /> : <ArrowUp size={13} aria-hidden="true" />)}
                </button>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {righe.map(r => (
          <tr key={r.id} onClick={() => onApri(r)} className="border-t border-white/[.07] cursor-pointer hover:bg-white/[.04]">
            {COLONNE.map(c => (
              <td key={c.chiave} className={`py-2.5 pr-4 font-bold text-white whitespace-nowrap ${c.className || ''}`}>
                {c.chiave !== 'ordine' ? c.cella(r, oggi) : (
                  <button type="button" onClick={(e) => { e.stopPropagation(); onApri(r) }} aria-label={`${r.nome}: ${r.etichetta}`} className="flex items-center gap-3 text-left whitespace-normal">
                    <Volto foto={r.foto} /><Nome r={r} />
                  </button>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const numeriDi = (r) => [
  r.assegnate ? `${r.sedute} su ${r.assegnate}` : null,
  r.minuti == null ? null : oreMinuti(r.minuti),
  r.rpeMedio == null ? null : `sforzo ${decimale(r.rpeMedio)}`,
  r.acwr == null ? null : `carico ${decimale(r.acwr)}×`,
  r.comeSta == null ? null : `sta ${decimale(r.comeSta)} su 5`,
].filter(Boolean).join(', ')

const Righe = ({ righe, onApri }) => (
  <ul aria-label="Atleti" className="mt-3">
    {righe.map(r => (
      <li key={r.id} className="border-t border-white/[.07]">
        <button type="button" onClick={() => onApri(r)} aria-label={`${r.nome}: ${r.etichetta}`} className="w-full py-3 flex items-start gap-3 text-left">
          <Volto foto={r.foto} />
          <span className="flex-1 min-w-0">
            <Nome r={r} />
            {r.passi.some(p => p.stato !== 'niente') && <Striscia passi={r.passi} className="mt-2 max-w-[220px]" />}
            {/* Va a capo, non si tronca: il carico in fondo è spesso la ragione del verdetto. */}
            {numeriDi(r) && <span className="block mt-1.5 text-[13px] font-medium leading-snug text-gray-400 tabular-nums">{numeriDi(r)}</span>}
          </span>
        </button>
      </li>
    ))}
  </ul>
)

const Legenda = () => (
  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-medium text-gray-400">
    {[['fatto', 'Fatti'], ['parte', 'In parte'], ['saltato', 'Saltati'], ['niente', 'Niente da contare'], ['pausa', 'In pausa']].map(([s, nome]) => (
      <li key={s} className="flex items-center gap-1.5"><i aria-hidden="true" className={`w-3 h-3 rounded-[3px] ${COLORE[s]}`} />{nome}</li>
    ))}
  </ul>
)

export default function ElencoSquadra({ righe, soloDaGuardare, onTutti, desktop, onApri, oggi }) {
  const [ordine, setOrdine] = useState({ chiave: 'ordine', verso: 1 })
  const [tutte, setTutte] = useState(false)
  const scelte = useMemo(() => ordina(soloDaGuardare ? righe.filter(r => r.daGuardare) : righe, ordine), [righe, soloDaGuardare, ordine])
  const viste = tutte ? scelte : scelte.slice(0, IN_VISTA)
  const cambiaOrdine = (chiave) => setOrdine(o => ({ chiave, verso: o.chiave === chiave ? -o.verso : 1 }))
  return (
    <section aria-label="Atleta per atleta" className={`${CARTA} @container p-5`}>
      <div className="min-h-9 flex items-center justify-between gap-3">
        <h2 className="text-[20px] font-black tracking-[-.02em] text-white">{soloDaGuardare ? 'Da guardare' : 'Atleta per atleta'}</h2>
        {soloDaGuardare && <button type="button" onClick={onTutti} className="min-h-9 px-4 rounded-full bg-white/[.09] text-[13px] font-bold text-white hover:bg-white/[.13]">Mostra tutti</button>}
      </div>
      <Legenda />
      {desktop ? <Tabella righe={viste} ordine={ordine} onOrdine={cambiaOrdine} onApri={onApri} oggi={oggi} /> : <Righe righe={viste} onApri={onApri} />}
      {viste.length < scelte.length && (
        <button type="button" onClick={() => setTutte(true)} className="mt-3 w-full min-h-11 rounded-xl bg-white/[.07] text-[14px] font-bold text-white hover:bg-white/[.1]">Vedi tutti ({scelte.length})</button>
      )}
      <p className="mt-4 text-[13px] font-medium leading-snug text-gray-400">
        Il carico confronta l’ultima settimana con la media delle ultime quattro e serve l’RPE.{desktop && <span className={LARGHE}> «Sul previsto» dice se faticano più (+) o meno (−) di quanto avevi scritto.</span>}
      </p>
    </section>
  )
}
