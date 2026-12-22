// «Quanta fatica ha addosso»: la Forma detta come la direbbe un coach.
import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { SlidersHorizontal } from 'lucide-react'
import { Riquadro } from '../../AnalisiUI'
import { BRAND, RUNNING } from '../../../lib/colori'
import { curva } from '../../../lib/curve'
import { statoForma } from '../../../lib/analisiCorsa'
import { dalGiorno } from './formato'

const giornoBreve = (g) => format(new Date(`${g}T12:00:00`), 'd MMM', { locale: it })
const giornoIntero = (g) => format(new Date(`${g}T12:00:00`), 'd MMMM', { locale: it })
const SOLITO = '#a1a1aa'

// Le fasce di `statoForma`: nome, nome sulla scala, larghezza sulla scala, colore, cosa vuol dire.
const STATI = {
  troppo: ['Troppo carico', 'Troppo', 20, '#ef4444', 'Sta facendo molto più del solito. Conviene alleggerire i prossimi giorni.'],
  carico: ['Carico alto', 'Alto', 30, '#f97316', 'Sta facendo più del solito. In una settimana dura è normale, poi serve recupero.'],
  equilibrio: ['In equilibrio', 'Equilibrio', 30, '#22c55e', 'Sta facendo più o meno il solito. C\'è spazio per una seduta impegnativa.'],
  fresco: ['Carico leggero', 'Leggero', 20, RUNNING, 'Sta facendo meno del solito. Va bene prima di una gara, meno se dura a lungo.'],
}
// La scala va da −30 a +20, con i limiti di `statoForma`.
const suScala = (forma) => Math.max(2, Math.min(98, ((forma + 30) / 50) * 100))

// Perché non si può dire: mai una linea piatta al posto di un dato che manca.
const SENZA = {
  senzaSoglie: 'Per saperlo servono più corse registrate con il battito, sia facili sia intense. Se conosci la FC massima dell\'atleta, scrivila nelle soglie.',
  nessunCarico: 'In questo periodo non ci sono corse registrate con il battito.',
}
// Con un periodo già finito la data in cui arriverebbe non serve a niente.
const storicoCorto = (dal, finisceOggi) => (finisceOggi
  ? `Per capire qual è il suo solito servono quattro settimane di corse. Lo vedrai ${dalGiorno(giornoIntero(dal))}.`
  : 'Per capire qual era il suo solito servono almeno quattro settimane di corse prima di questa data.')
const perche = ({ motivo, disponibileDal } = {}, fine, finisceOggi) => (motivo === 'storicoCorto' ? storicoCorto(disponibileDal, finisceOggi) : motivo === 'troppeSenzaFc'
  ? `Nelle sei settimane fino al ${giornoBreve(fine)} troppe corse sono senza battito: sembrerebbe più riposo del vero.`
  : SENZA[motivo] || SENZA.nessunCarico)
// Lo stesso, accanto al nome dell'altro lato del confronto.
const SENZA_BREVE = {
  senzaSoglie: 'servono più corse con il battito, sia facili sia intense',
  nessunCarico: 'nessuna corsa con il battito',
  troppeSenzaFc: 'troppe corse senza battito',
  storicoCorto: 'servono quattro settimane di corse',
}

/** `solitoB`: il solito dell'altro lato, `{ i, v }` sul giorno `i` di questo grafico; `nomeB` di chi è. */
function Linee({ punti, solitoB, nomeB }) {
  const max = Math.max(...punti.map(p => Math.max(p.fitness, p.fatica)), ...solitoB.map(p => p.v), 1)
  const p = (i, v) => [(i / Math.max(1, punti.length - 1)) * 600, 176 - (v / max) * 164]
  const linea = (k) => curva(punti.map((x, i) => p(i, x[k])))
  return (
    <svg viewBox="0 0 600 180" preserveAspectRatio="none" className="w-full h-[170px] mt-5" role="img"
      aria-label={`Fatica: ultimi 7 giorni e il suo solito, giorno per giorno${solitoB.length > 0 ? `; tratteggiato, il solito, ${nomeB}` : ''}`}>
      <defs><linearGradient id="fatica" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={RUNNING} stopOpacity=".5" /><stop offset="1" stopColor={RUNNING} stopOpacity="0" /></linearGradient></defs>
      <path d={`${linea('fatica')}L600,180L0,180Z`} fill="url(#fatica)" />
      {solitoB.length > 0 && (
        <path data-lato="confronto" d={curva(solitoB.map(({ i, v }) => p(i, v)))} fill="none" stroke={BRAND} strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
      )}
      <path data-linea="solito" d={linea('fitness')} fill="none" stroke={SOLITO} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <path data-linea="ultimi" d={linea('fatica')} fill="none" stroke={RUNNING} strokeWidth="3" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/**
 * La serie di `serieForma` (analisiCorsa.js) senza i suoi nomi: la Fatica (7 giorni)
 * è «Ultimi 7 giorni», la Fitness (42) è «Il suo solito», e la Forma, la loro
 * differenza, è lo stato in testa e il segno sulla scala. Senza una serie vera,
 * una frase che dice perché. `fine`: l'ultimo giorno del periodo, `finisceOggi`
 * se è oggi. `onSoglie` apre le soglie, da cui dipende tutto.
 * `confronto`: `{ nome, breve, forma }` dell'altro lato, in giallo.
 */
export default function GraficoForma({ forma, fine, finisceOggi = true, onSoglie, confronto = null }) {
  const punti = forma?.punti
  const ultimo = punti?.at(-1)
  const chiave = ultimo && statoForma(ultimo.forma)
  const stato = STATI[chiave]
  const senzaFc = forma?.senzaFc || 0
  const puntiB = confronto?.forma.punti
  const ultimoB = puntiB?.at(-1)
  // Un giorno in più (anno bisestile) non esce dal grafico.
  const scarto = (confronto?.forma.saltati || 0) - (forma?.saltati || 0)
  const solitoB = punti && puntiB
    ? puntiB.map((p, i) => ({ i: i + scarto, v: p.fitness })).filter(p => p.i >= 0 && p.i < punti.length) : []
  return (
    <Riquadro titolo="Quanta fatica ha addosso" spiega="Il lavoro di corsa degli ultimi 7 giorni, rispetto alle sue ultime 6 settimane.">
      <div data-forma={ultimo ? Math.round(ultimo.forma) : ''} data-forma-confronto={ultimoB ? Math.round(ultimoB.forma) : undefined}>
        {stato ? (
          <>
            <p className="flex items-baseline gap-2 text-[34px] leading-none font-black tracking-tight text-white">
              {stato[0]}<span className="text-[12px] font-medium tracking-normal text-gray-400">{finisceOggi ? 'oggi' : giornoBreve(fine)}</span>
            </p>
            <p className="text-[14px] text-gray-300 mt-2">{stato[4]}</p>
            <div className="relative mt-4 mb-1.5 flex gap-0.5 h-2.5" aria-hidden="true">
              {Object.entries(STATI).map(([k, s]) => (
                <span key={k} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${s[2]}%`, background: s[3], opacity: k === chiave ? 1 : 0.3 }} />
              ))}
              {ultimoB && <span className="absolute -top-1 w-[5px] h-[18px] -ml-[2px] rounded-full bg-brand ring-2 ring-[#1e1e1e]" style={{ left: `${suScala(ultimoB.forma)}%` }} />}
              <span className="absolute -top-1 w-[5px] h-[18px] -ml-[2px] rounded-full bg-white ring-2 ring-[#1e1e1e]" style={{ left: `${suScala(ultimo.forma)}%` }} />
            </div>
            <div className="flex text-[11px] text-gray-400" aria-hidden="true">
              {Object.entries(STATI).map(([k, s]) => <span key={k} style={{ width: `${s[2]}%` }} className="last:text-right">{s[1]}</span>)}
            </div>
          </>
        ) : <p className="text-[14px] text-gray-300">{perche(forma, fine, finisceOggi)}</p>}
        {confronto && (
          <p className="mt-2 text-[13px] text-brand">
            {confronto.nome}: <b>{ultimoB ? STATI[statoForma(ultimoB.forma)][0].toLowerCase() : SENZA_BREVE[confronto.forma.motivo] || SENZA_BREVE.nessunCarico}</b>
          </p>
        )}
      </div>
      {punti && (
        <>
          <Linee punti={punti} solitoB={solitoB} nomeB={confronto?.breve} />
          <div className="flex justify-between mt-1 text-[11px] text-gray-400 tabular-nums">
            <span>{giornoBreve(punti[0].giorno)}</span><span>{giornoBreve(ultimo.giorno)}</span>
          </div>
        </>
      )}
      <div className="flex items-center gap-3 mt-1">
        {punti && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-gray-300">
            {[['Ultimi 7 giorni', RUNNING], ['Il suo solito', SOLITO]].map(([n, c]) => (
              <li key={n} className="flex items-center gap-1.5 whitespace-nowrap"><i className="w-2.5 h-2.5 rounded-full" style={{ background: c }} aria-hidden="true" />{n}</li>
            ))}
            {solitoB.length > 0 && (
              <li className="flex items-center gap-1.5"><i className="w-4 border-t-2 border-dashed border-brand" aria-hidden="true" />Il solito, {confronto.breve}</li>
            )}
          </ul>
        )}
        <button type="button" onClick={onSoglie} aria-label="Apri le soglie" className="ml-auto min-h-11 px-1 flex items-center gap-1.5 text-[13px] font-bold text-gray-200">
          <SlidersHorizontal size={15} aria-hidden="true" />Soglie
        </button>
      </div>
      {forma?.saltati > 0 && punti && (
        <p className="mt-2 text-[12px] text-gray-400">Il grafico parte dalla prima corsa registrata con il battito.</p>
      )}
      {senzaFc > 0 && (
        <p className="mt-2 text-[12px] text-gray-400">{senzaFc === 1 ? '1 corsa senza battito qui non conta.' : `${senzaFc} corse senza battito qui non contano.`}</p>
      )}
    </Riquadro>
  )
}
