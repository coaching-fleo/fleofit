import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { X } from 'lucide-react'
import { supabase } from '../../../supabaseClient'
import { leggiDettagliCorsa } from '../../../lib/attivitaGarmin'
import { confrontoGiri } from '../../../lib/corsaGarmin'
import { VETRO } from '../../../lib/stiliCard'
import { testoKm, testoPasso } from './formato'

const valido = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0
const listaGiri = (d) => (Array.isArray(d?.giri) ? d.giri : [])
const quanti = (n) => (n === 1 ? '1 giro' : `${n} giri`)

// Dalle colonne di `leggiCorseAnalisi` alla chiave che `leggiDettagliCorsa` conosce.
const chiaveRiga = (fonte, id) => (fonte === 'apple' ? { apple_id: id } : { garmin_id: id })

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

/** Lo scarto fra i passi COME SONO SCRITTI (arrotondati), così il conto torna a chi legge. */
function Scarto({ prima, dopo }) {
  if (!valido(prima) || !valido(dopo)) return '—'
  const s = Math.round(dopo) - Math.round(prima)
  if (s === 0) return <span className="text-gray-400">±0 s</span>
  return (
    <>
      <span className={`font-bold ${s < 0 ? 'text-green-400' : 'text-orange-400'}`}>{s < 0 ? '−' : '+'}{Math.abs(s)} s</span>
      <span className="sr-only">, {s < 0 ? 'più veloce' : 'più lento'}</span>
    </>
  )
}

function TabellaScarti({ prima, dopo }) {
  return (
    <table aria-label="Giro per giro" className="w-full text-[13px] tabular-nums">
      <thead>
        <tr className="h-7 text-[11px] text-left">
          <th scope="col" className="font-semibold text-gray-500">Giro</th>
          <th scope="col" className="font-semibold text-white">Prima</th>
          <th scope="col" className="font-semibold text-brand">Dopo</th>
          <th scope="col" className="font-semibold text-gray-500 text-right">Scarto</th>
        </tr>
      </thead>
      <tbody>
        {prima.map((g, i) => (
          <tr key={i} className="h-8 border-t border-white/[.06]">
            <th scope="row" className="font-normal text-left text-gray-400">{i + 1}</th>
            <td className="text-white">{testoPasso(g.passo_s)}</td>
            <td className="text-brand">{testoPasso(dopo[i].passo_s)}</td>
            <td className="text-right"><Scarto prima={g.passo_s} dopo={dopo[i].passo_s} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// Perché manca la tabella dei giri. `null` da `leggiDettagliCorsa` vuol dire sia
// «lettura fallita» sia «nessun dettaglio salvato»: li distingue la riga, che
// porta già parziali, giri e programma se nel database ci sono.
const conDettagli = (c) => [c.parziali, c.giri, c.programma].some(l => Array.isArray(l) && l.length > 0)

function perche(corse, dettagli) {
  const fallite = [0, 1].filter(i => dettagli[i] === null && conDettagli(corse[i]))
  const nomi = ['«Prima»', '«Dopo»']
  if (fallite.length > 0) {
    const quali = fallite.length === 2 ? 'delle due corse' : `della corsa ${nomi[fallite[0]]}`
    return `Non sono riuscito a leggere i giri ${quali}. Controlla la connessione, chiudi e riprova.`
  }
  const [prima, dopo] = dettagli.map(d => listaGiri(d).length)
  if (prima === 0 && dopo === 0) return 'Queste due corse non hanno i giri dell\'orologio: il confronto si ferma ai numeri qui sopra.'
  if (prima === 0 || dopo === 0) {
    return `La corsa ${nomi[prima === 0 ? 0 : 1]} non ha i giri dell'orologio: il confronto si ferma ai numeri qui sopra.`
  }
  if (prima !== dopo) {
    return `«Prima» ha ${quanti(prima)}, «Dopo» ne ha ${dopo}: il confronto giro per giro si può fare solo con lo stesso numero di giri.`
  }
  return null
}

/**
 * Due corse affiancate, in cima alla sezione corsa del Report. «Prima» è la più
 * vecchia, qualunque sia stata scelta per prima. I numeri vengono dalle righe
 * di `leggiCorseAnalisi` e si vedono subito; i giri si scaricano con
 * `leggiDettagliCorsa`, e intanto se ne tiene il posto.
 * Lo scarto è sul PASSO, non sul tempo del giro: due giri di lunghezza diversa
 * si confrontano lo stesso.
 */
export default function ConfrontoDueCorse({ a, b, onChiudi }) {
  const corse = b.giorno < a.giorno ? [b, a] : [a, b]
  const [{ fonte: fontePrima, id: idPrima }, { fonte: fonteDopo, id: idDopo }] = corse

  // La lettura porta con sé la sua chiave: cambiate le corse, i giri di prima
  // non si mostrano nemmeno per un attimo.
  const chiave = `${fontePrima}-${idPrima}|${fonteDopo}-${idDopo}`
  const [letti, setLetti] = useState({ chiave: null, dettagli: null })
  useEffect(() => {
    let vivo = true
    Promise.all([
      leggiDettagliCorsa(supabase, chiaveRiga(fontePrima, idPrima)),
      leggiDettagliCorsa(supabase, chiaveRiga(fonteDopo, idDopo)),
    ]).then(dettagli => { if (vivo) setLetti({ chiave, dettagli }) })
    return () => { vivo = false }
  }, [chiave, fontePrima, idPrima, fonteDopo, idDopo])
  const dettagli = letti.chiave === chiave ? letti.dettagli : null

  const motivo = dettagli && perche(corse, dettagli)
  // Quante righe tenere: i giri che la riga conosce già; una sola se si va verso una frase.
  const [attesiPrima, attesiDopo] = corse.map(c => listaGiri(c).length)
  const attesi = attesiPrima === attesiDopo ? attesiPrima : 0

  return (
    <section aria-labelledby="titolo-due-corse" className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-3xl p-4 md:p-5 min-w-0">
      <div className="flex items-start gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <h2 id="titolo-due-corse" className="text-base font-extrabold text-white">Due corse a confronto</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {a.giorno === b.giorno
              ? 'Sono dello stesso giorno: restano nell\'ordine in cui le hai scelte.'
              : '«Prima» è la corsa più vecchia, «Dopo» la più recente.'}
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
      {motivo
        ? <p role="status" className="mt-1 text-[13px] text-gray-400">{motivo}</p>
        : (
          <>
            <p className="mt-0.5 mb-1 text-xs text-gray-500">
              Il passo di ogni giro. Lo scarto è in secondi al km: verde se «Dopo» è più veloce, arancione se è più lento.
            </p>
            {dettagli
              ? <TabellaScarti prima={listaGiri(dettagli[0])} dopo={listaGiri(dettagli[1])} />
              : (
                <div role="status">
                  <span className="sr-only">Carico i giri…</span>
                  {/* Stesse altezze della tabella: h-7 la testata, h-8 ogni giro. */}
                  <div aria-hidden="true" className="animate-pulse">
                    {attesi > 0 && <div className="h-7" />}
                    {Array.from({ length: Math.max(1, attesi) }, (_, i) => (
                      <div key={i} className="h-8 border-t border-white/[.06] flex items-center">
                        <span className="h-3 w-full rounded bg-white/[.06]" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </>
        )}
    </section>
  )
}
