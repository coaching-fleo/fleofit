// «Giro per giro» nelle due corse a confronto: si confrontano solo i giri simili.
import { useContext } from 'react'
import { NOMI_PASSO } from '../../../lib/passiCorsa'
import { kmGiro } from '../../../lib/corsaGarmin'
import { Etichette, maiuscola, quandoCorse } from './etichette'
import { testoPasso, testoTempo } from './formato'

const valido = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0
const listaGiri = (d) => (Array.isArray(d?.giri) ? d.giri : [])
const quanti = (n) => (n === 1 ? '1 giro' : `${n} giri`)

// Quando due giri sono lo stesso lavoro: distanza entro il 5% del più lungo (mai
// meno di 20 m: i giri ricostruiti dai campioni e il GPS sbagliano di qualche
// metro), oppure stessa durata. La durata serve alle ripetute a tempo: 3 minuti
// corsi meglio sono più metri, e la sola distanza li scarterebbe.
const MARGINE_DISTANZA = 0.05
const MARGINE_METRI = 20
const MARGINE_DURATA_S = 3

// Oltre 15:00 al km l'atleta è quasi fermo (un recupero sul posto): il passo
// non dice niente, e il giro mostra quanto è durato.
const PASSO_FERMO_S = 900
const quasiFermo = (g) => g.passo_s > PASSO_FERMO_S
const testoDurata = (s) => (valido(s) ? `${testoTempo(s)} min` : '—')

/** Il tipo del giro: dal file dell'orologio, o dal programma se ha un passo per ogni giro; `null` se non si sa. */
function tipoGiro(corsa, i) {
  const giri = listaGiri(corsa)
  const dalProgramma = corsa.programma?.length === giri.length ? corsa.programma[i]?.tipo : null
  return [giri[i].tipo, dalProgramma].find(t => NOMI_PASSO[t]) ?? null
}

function confrontabili(x, y) {
  if (quasiFermo(x) || quasiFermo(y)) return false
  if (x.tipo && y.tipo && x.tipo !== y.tipo) return false
  const [m1, m2] = [x.distanza_m, y.distanza_m]
  if (valido(m1) && valido(m2) && Math.abs(m1 - m2) <= Math.max(MARGINE_METRI, MARGINE_DISTANZA * Math.max(m1, m2))) return true
  return valido(x.tempo_s) && valido(y.tempo_s) && Math.abs(x.tempo_s - y.tempo_s) <= MARGINE_DURATA_S
}

/** Una riga per giro; chi chiama ha già controllato che i giri siano lo stesso numero. */
function righeGiri([prima, dopo]) {
  return listaGiri(prima).map((g, i) => {
    const x = { ...g, tipo: tipoGiro(prima, i) }
    const y = { ...listaGiri(dopo)[i], tipo: tipoGiro(dopo, i) }
    const tipo = x.tipo ?? y.tipo
    return {
      x, y,
      tipiDiversi: !!x.tipo && !!y.tipo && x.tipo !== y.tipo,
      confrontabile: confrontabili(x, y),
      // Riscaldamento, recupero e defaticamento: più svelti non vuol dire meglio.
      diContorno: tipo && tipo !== 'corsa' ? tipo : null,
    }
  })
}

/** Lo scarto fra i passi COME SONO SCRITTI (arrotondati), così il conto torna a chi legge. */
function Scarto({ x, y, confrontabile, diContorno }) {
  if (!confrontabile || !valido(x.passo_s) || !valido(y.passo_s)) return <span className="text-gray-400">—</span>
  const s = Math.round(y.passo_s) - Math.round(x.passo_s)
  const testo = s === 0 ? 'uguale' : `${s < 0 ? '−' : '+'}${Math.abs(s)} s`
  if (s === 0 || diContorno) return <span className="text-gray-400">{testo}</span>
  return (
    <>
      <span className={`font-bold ${s < 0 ? 'text-green-400' : 'text-orange-400'}`}>{testo}</span>
      <span className="sr-only">, {s < 0 ? 'più veloce' : 'più lento'}</span>
    </>
  )
}

// Il passo e sotto la distanza, con due decimali: con uno 140 m sarebbero «0,1 km».
function Giro({ giro, conTipo, colore }) {
  return (
    <td className="py-1.5 pr-2">
      <span className={`block whitespace-nowrap ${colore}`}>{quasiFermo(giro) ? testoDurata(giro.tempo_s) : testoPasso(giro.passo_s)}</span>{' '}
      {conTipo && <><span className="block text-[12px] font-normal text-gray-400">{NOMI_PASSO[giro.tipo]}</span>{' '}</>}
      <span className="block text-[12px] font-normal text-gray-400">{kmGiro(giro.distanza_m) || '—'}</span>
    </td>
  )
}

function TabellaScarti({ righe, conScarto }) {
  const nomi = useContext(Etichette)
  return (
    <table aria-label="Giro per giro" className="w-full text-[15px] font-bold tabular-nums">
      <thead>
        <tr className="h-7 text-[12px] font-normal text-left">
          <th scope="col" className="font-semibold text-gray-400">Giro</th>
          <th scope="col" className="font-semibold text-white">{nomi[0]}</th>
          <th scope="col" className="font-semibold text-[#38b6e0]">{nomi[1]}</th>
          {conScarto && <th scope="col" className="font-semibold text-gray-400 text-right">Differenza</th>}
        </tr>
      </thead>
      <tbody>
        {righe.map((r, i) => (
          <tr key={i} className="border-t border-white/[.06] align-top">
            <th scope="row" className="py-1.5 pr-2 font-normal text-left text-gray-400">
              {i + 1}
              {r.diContorno && !r.tipiDiversi && (
                <>{' '}<span className="block text-[12px] font-normal text-gray-400">{NOMI_PASSO[r.diContorno]}</span></>
              )}
            </th>
            <Giro giro={r.x} conTipo={r.tipiDiversi} colore="text-gray-200" />
            <Giro giro={r.y} conTipo={r.tipiDiversi} colore="text-[#38b6e0]" />
            {conScarto && <td className="py-1.5 text-right whitespace-nowrap"><Scarto {...r} /></td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Perché manca la tabella dei giri; `null` se si può fare. */
function perche(corse, q) {
  const [prima, dopo] = corse.map(c => listaGiri(c).length)
  if (prima === 0 && dopo === 0) return 'In queste due corse l\'orologio non ha registrato i giri.'
  if (prima === 0 || dopo === 0) {
    return `${maiuscola(q[prima === 0 ? 0 : 1])} l'orologio non ha registrato i giri.`
  }
  if (prima !== dopo) {
    return `${maiuscola(q[0])} ha fatto ${quanti(prima)}, ${q[1]} ${dopo}: per confrontarli devono essere lo stesso numero.`
  }
  return null
}

export default function GiroPerGiro({ corse }) {
  const q = quandoCorse(useContext(Etichette))
  const motivo = perche(corse, q)
  if (motivo) return <p className="mt-1 text-[13px] text-gray-400">{motivo}</p>
  const righe = righeGiri(corse)
  const conScarto = righe.some(r => r.confrontabile)
  return (
    <>
      {conScarto
        ? (
          <p className="mt-0.5 mb-1 text-xs text-gray-400">
            Differenza di passo, in secondi al km: verde dove è più veloce {q[1]}, arancione dove è più lento.
            {righe.some(r => r.diContorno && r.confrontabile) && ' Riscaldamento, recuperi e defaticamento restano in grigio.'}
            {righe.some(r => quasiFermo(r.x) || quasiFermo(r.y)) && ' Dove era quasi da fermo trovi la durata al posto del passo.'}
            {righe.some(r => !r.confrontabile) && ' «—» vuol dire che i due giri sono troppo diversi o che manca un dato.'}
          </p>
        )
        : (
          <p className="mt-1 mb-1 text-[13px] text-gray-400">
            I giri delle due corse sono troppo diversi per calcolare la differenza. Ecco passo e distanza di ognuno.
          </p>
        )}
      <TabellaScarti righe={righe} conScarto={conScarto} />
    </>
  )
}
