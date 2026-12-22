import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { X } from 'lucide-react'
import { confrontoGiri, kmGiro } from '../../../lib/corsaGarmin'
import { NOMI_PASSO } from '../../../lib/passiCorsa'
import { VETRO } from '../../../lib/stiliCard'
import { testoKm, testoPasso, testoTempo } from './formato'

const valido = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0
const listaGiri = (d) => (Array.isArray(d?.giri) ? d.giri : [])
const quanti = (n) => (n === 1 ? '1 giro' : `${n} giri`)

/** I giri nel passo chiesto fra quelli giudicati, come `nelPasso` di analisiCorsa.js; `null` senza programma. */
function passoChiesto(c) {
  const esiti = (confrontoGiri({ programma: c.programma, giri: c.giri }) || [])
    .map(r => r.esito).filter(Boolean)
  if (esiti.length === 0) return null
  return { dentro: esiti.filter(e => e === 'dentro').length, totale: esiti.length }
}

function PassoChiesto({ corsa }) {
  const p = passoChiesto(corsa)
  if (!p) return '—'
  return (
    <span className={p.dentro === p.totale ? 'text-green-400' : 'text-orange-400'}>
      {quanti(p.dentro)} su {p.totale}
    </span>
  )
}

const RIGHE = [
  { nome: 'Data', valore: (c) => format(new Date(`${c.giorno}T12:00:00`), 'd MMM yyyy', { locale: it }) },
  { nome: 'Distanza', valore: (c) => testoKm(valido(c.distanza_m) ? c.distanza_m / 1000 : null) },
  {
    nome: 'Passo medio',
    valore: (c) => testoPasso(valido(c.distanza_m) && valido(c.durata_s) ? c.durata_s / (c.distanza_m / 1000) : null),
  },
  { nome: 'FC media', valore: (c) => (valido(c.fc_media) ? `${Math.round(c.fc_media)} bpm` : '—') },
  { nome: 'Nel passo chiesto', valore: (c) => <PassoChiesto corsa={c} /> },
]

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
  if (!confrontabile || !valido(x.passo_s) || !valido(y.passo_s)) return <span className="text-gray-500">—</span>
  const s = Math.round(y.passo_s) - Math.round(x.passo_s)
  const testo = `${s === 0 ? '±' : s < 0 ? '−' : '+'}${Math.abs(s)} s`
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
      {conTipo && <><span className="block text-[11px] text-gray-500">{NOMI_PASSO[giro.tipo]}</span>{' '}</>}
      <span className="block text-[11px] text-gray-500">{kmGiro(giro.distanza_m) || '—'}</span>
    </td>
  )
}

function TabellaScarti({ righe, conScarto }) {
  return (
    <table aria-label="Giro per giro" className="w-full text-[13px] tabular-nums">
      <thead>
        <tr className="h-7 text-[11px] text-left">
          <th scope="col" className="font-semibold text-gray-500">Giro</th>
          <th scope="col" className="font-semibold text-white">Prima</th>
          <th scope="col" className="font-semibold text-brand">Dopo</th>
          {conScarto && <th scope="col" className="font-semibold text-gray-500 text-right">Scarto</th>}
        </tr>
      </thead>
      <tbody>
        {righe.map((r, i) => (
          <tr key={i} className="border-t border-white/[.06] align-top">
            <th scope="row" className="py-1.5 pr-2 font-normal text-left text-gray-400">
              {i + 1}
              {r.diContorno && !r.tipiDiversi && (
                <>{' '}<span className="block text-[11px] text-gray-500">{NOMI_PASSO[r.diContorno]}</span></>
              )}
            </th>
            <Giro giro={r.x} conTipo={r.tipiDiversi} colore="text-white" />
            <Giro giro={r.y} conTipo={r.tipiDiversi} colore="text-brand" />
            {conScarto && <td className="py-1.5 text-right whitespace-nowrap"><Scarto {...r} /></td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Perché manca la tabella dei giri; `null` se si può fare. */
function perche(corse) {
  const [prima, dopo] = corse.map(c => listaGiri(c).length)
  if (prima === 0 && dopo === 0) return 'Queste due corse non hanno i giri dell\'orologio: il confronto si ferma ai numeri qui sopra.'
  if (prima === 0 || dopo === 0) {
    return `La corsa ${prima === 0 ? '«Prima»' : '«Dopo»'} non ha i giri dell'orologio: il confronto si ferma ai numeri qui sopra.`
  }
  if (prima !== dopo) {
    return `«Prima» ha ${quanti(prima)}, «Dopo» ne ha ${dopo}: il confronto giro per giro si può fare solo con lo stesso numero di giri.`
  }
  return null
}

function GiroPerGiro({ corse }) {
  const motivo = perche(corse)
  if (motivo) return <p className="mt-1 text-[13px] text-gray-400">{motivo}</p>
  const righe = righeGiri(corse)
  const conScarto = righe.some(r => r.confrontabile)
  return (
    <>
      {conScarto
        ? (
          <p className="mt-0.5 mb-1 text-xs text-gray-500">
            Lo scarto è sul passo, in secondi al km: verde se «Dopo» è più veloce, arancione se è più lento.
            {righe.some(r => r.diContorno && r.confrontabile) && ' In grigio riscaldamento, recuperi e defaticamento.'}
            {righe.some(r => quasiFermo(r.x) || quasiFermo(r.y)) && ' Nei giri quasi da fermo c\'è la durata al posto del passo.'}
            {righe.some(r => !r.confrontabile) && ' Dove c\'è «—» i due giri sono troppo diversi, o manca un dato per confrontarli.'}
          </p>
        )
        : (
          <p className="mt-1 mb-1 text-[13px] text-gray-400">
            Nessun giro si può confrontare: nelle due corse sono troppo diversi. Qui sotto trovi passo e distanza di ognuno.
          </p>
        )}
      <TabellaScarti righe={righe} conScarto={conScarto} />
    </>
  )
}

/** Le due corse dalla più vecchia; `inOrdine` è falso se non si sa quale viene prima. */
function ordina(a, b) {
  // `inizio` (l'ora) c'è solo se la lettura lo porta: serve a due corse dello stesso giorno.
  const scarto = a.giorno === b.giorno
    ? Date.parse(a.inizio) - Date.parse(b.inizio)
    : a.giorno < b.giorno ? -1 : 1
  return { corse: scarto > 0 ? [b, a] : [a, b], inOrdine: scarto < 0 || scarto > 0 }
}

/**
 * Due corse affiancate, in cima alla sezione corsa del Report. «Prima» è la più
 * vecchia, qualunque sia stata scelta per prima. Tutto viene dalle righe di
 * `leggiCorseAnalisi`, giri compresi: nessuna lettura in più.
 * I giri si confrontano uno per uno, e solo se sono lo stesso lavoro
 * (`confrontabili`): lo scarto fra un 400 m e un 1 km non direbbe niente.
 */
export default function ConfrontoDueCorse({ a, b, onChiudi }) {
  const { corse, inOrdine } = ordina(a, b)

  return (
    <section aria-labelledby="titolo-due-corse" className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl p-4 md:p-5 min-w-0">
      <div className="flex items-start gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <h2 id="titolo-due-corse" tabIndex={-1} className="outline-none text-base font-extrabold text-white">Due corse a confronto</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {inOrdine
              ? '«Prima» è la corsa più vecchia, «Dopo» la più recente.'
              : 'Sono dello stesso giorno: restano nell\'ordine in cui le hai scelte.'}
          </p>
        </div>
        <button type="button" aria-label="Chiudi" onClick={onChiudi}
          className={`shrink-0 w-11 h-11 rounded-full ${VETRO} flex items-center justify-center text-gray-200 hover:text-white transition`}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <table aria-label="I numeri delle due corse" className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="h-7 text-left">
            <td />
            <th scope="col" className="font-bold text-white">Prima</th>
            <th scope="col" className="font-bold text-brand">Dopo</th>
          </tr>
        </thead>
        <tbody>
          {RIGHE.map(r => (
            <tr key={r.nome} className="h-8 border-t border-white/[.06]">
              <th scope="row" className="font-normal text-left text-gray-400 pr-2">{r.nome}</th>
              {corse.map((c, i) => <td key={i} className="font-bold text-white pr-2 last:pr-0">{r.valore(c)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className="mt-5 text-[13px] font-bold text-white">Giro per giro</h3>
      <GiroPerGiro corse={corse} />
    </section>
  )
}
