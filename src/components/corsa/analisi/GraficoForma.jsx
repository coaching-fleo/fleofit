import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { SlidersHorizontal } from 'lucide-react'
import { Riquadro } from '../../AnalisiUI'
import { BRAND, RUNNING } from '../../../lib/colori'
import { dalGiorno } from './formato'

const FATICA = '#ec4899'
// Bianca come il suo numero in testa: il giallo è sempre e solo l'altro lato del confronto.
const FORMA = '#ffffff'
const W = 320
const H = 120

const giornoBreve = (g) => format(new Date(`${g}T12:00:00`), 'd MMM', { locale: it })
const giornoIntero = (g) => format(new Date(`${g}T12:00:00`), 'd MMMM', { locale: it })

// Perché la Forma non c'è: mai una linea piatta al posto di un dato che manca.
const SENZA_FORMA = {
  senzaSoglie: 'Per la Forma servono più corse con la frequenza cardiaca, sia facili sia intense. Se conosci la FC massima dell\'atleta, scrivila nelle soglie.',
  nessunCarico: 'Nessuna corsa con la frequenza cardiaca in questo periodo.',
}
// Con un periodo già finito la data in cui arriverebbe non serve a niente.
const storicoCorto = (dal, finisceOggi) => (finisceOggi
  ? `Disponibile ${dalGiorno(giornoIntero(dal))}, dopo quattro settimane di corse.`
  : 'Servono almeno quattro settimane di corse prima di questa data.')
const senzaForma = ({ motivo, disponibileDal } = {}, fine, finisceOggi) => (motivo === 'storicoCorto' ? storicoCorto(disponibileDal, finisceOggi) : motivo === 'troppeSenzaFc'
  ? `Nelle sei settimane fino al ${giornoBreve(fine)} troppe corse sono senza frequenza cardiaca: la Forma sembrerebbe più alta del vero.`
  : SENZA_FORMA[motivo] || SENZA_FORMA.nessunCarico)
// Lo stesso, accanto al nome dell'altro lato del confronto.
const SENZA_BREVE = {
  senzaSoglie: 'servono più corse con la frequenza cardiaca, sia facili sia intense',
  nessunCarico: 'nessuna corsa con la frequenza cardiaca',
  troppeSenzaFc: 'troppe corse senza frequenza cardiaca',
  storicoCorto: 'servono quattro settimane di corse',
}

/** `fitnessB`: la Fitness del confronto, `{ i, v }` sul giorno `i` di questo grafico; `nomeB` di chi è. */
function Linee({ punti, fitnessB = [], nomeB }) {
  const max = Math.max(...punti.map(p => Math.max(p.fitness, p.fatica)), ...fitnessB.map(p => p.v), 1)
  const min = Math.min(...punti.map(p => p.forma), 0)
  const y = (v) => H - 6 - ((v - min) / (max - min || 1)) * (H - 12)
  const x = (i) => (i / Math.max(punti.length - 1, 1)) * W
  const linea = (k) => punti.map((p, i) => `${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ')
  return (
    <svg role="img" aria-label={`Forma: Fitness, Fatica e Forma giorno per giorno${fitnessB.length > 0 ? `; tratteggiata, Fitness, ${nomeB}` : ''}`}
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-[130px]" preserveAspectRatio="none">
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="#3a3a3c" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      <polyline fill="none" stroke={RUNNING} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" points={linea('fitness')} />
      {fitnessB.length > 0 && (
        <polyline data-lato="confronto" fill="none" stroke={BRAND} strokeWidth="2" strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke" strokeLinejoin="round"
          points={fitnessB.map(({ i, v }) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} />
      )}
      <polyline fill="none" stroke={FATICA} strokeWidth="1.5" opacity=".85" vectorEffect="non-scaling-stroke" strokeLinejoin="round" points={linea('fatica')} />
      <polyline fill="none" stroke={FORMA} strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" points={linea('forma')} />
    </svg>
  )
}

/**
 * La Forma (`serieForma` di analisiCorsa.js): Fitness (42 giorni), Fatica (7)
 * e Forma = Fitness − Fatica, il valore di oggi in testa. Senza una serie vera
 * una frase che dice perché (con meno di quattro settimane di corse, da quando ci
 * sarà). Il grafico comincia dalla prima corsa. Sotto, le corse senza FC che non contano. `fine`: l'ultimo giorno del periodo, `finisceOggi` se
 * è oggi. Il tocco sul valore apre le soglie (`onSoglie`), da cui dipende.
 * `confronto`: `{ nome, breve, forma }` dell'altro lato, con la Fitness tratteggiata in giallo.
 */
export default function GraficoForma({ forma, fine, finisceOggi = true, onSoglie, confronto = null }) {
  const punti = forma?.punti
  const ultimo = punti?.at(-1)
  const senzaFc = forma?.senzaFc || 0
  const puntiB = confronto?.forma.punti
  // Un giorno in più (anno bisestile) non esce dal grafico.
  const scarto = (confronto?.forma.saltati || 0) - (forma?.saltati || 0)
  const fitnessB = punti && puntiB
    ? puntiB.map((p, i) => ({ i: i + scarto, v: p.fitness })).filter(p => p.i >= 0 && p.i < punti.length) : []
  return (
    <Riquadro titolo="Forma"
      spiega="La Fitness sale piano con le settimane, la Fatica segue gli ultimi giorni. Forma sotto zero: è carico; sopra: è fresco.">
      <div data-forma className="mb-2 text-[12.5px] text-gray-400 tabular-nums">
        <div className="flex flex-wrap items-center gap-x-2">
          <button type="button" onClick={onSoglie}
            className="min-h-11 -ml-2 px-2 rounded-xl inline-flex items-center gap-1.5 hover:bg-white/[.04] active:bg-white/[.06] transition-colors">
            <span>{finisceOggi ? 'Oggi' : giornoBreve(fine)} <b className="text-white text-[15px]">{punti ? Math.round(ultimo.forma) : '—'}</b></span>
            <SlidersHorizontal size={13} className="text-gray-500" aria-hidden="true" />
            <span className="sr-only">, apri le soglie</span>
          </button>
          {punti && <span className="text-gray-500">Fitness {Math.round(ultimo.fitness)} · Fatica {Math.round(ultimo.fatica)}</span>}
        </div>
        {confronto && (
          <p className="text-brand">
            {confronto.nome} <b className="text-[15px]">{puntiB ? Math.round(puntiB.at(-1).forma) : '—'}</b>
            <span className="text-gray-500"> · {puntiB
              ? `Fitness ${Math.round(puntiB.at(-1).fitness)} · Fatica ${Math.round(puntiB.at(-1).fatica)}`
              : SENZA_BREVE[confronto.forma.motivo] || SENZA_BREVE.nessunCarico}</span>
          </p>
        )}
      </div>
      {punti ? (
        <>
          <Linee punti={punti} fitnessB={fitnessB} nomeB={confronto?.breve} />
          <div className="flex justify-between mt-1 text-[10.5px] text-gray-500 tabular-nums">
            <span>{giornoBreve(punti[0].giorno)}</span>
            <span>{giornoBreve(ultimo.giorno)}</span>
          </div>
          <ul className="flex flex-wrap gap-3 mt-2">
            {[['Fitness', RUNNING], ['Fatica', FATICA], ['Forma', FORMA]].map(([nome, colore]) => (
              <li key={nome} className="flex items-center gap-1.5 text-xs text-gray-400">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: colore }} aria-hidden="true" />{nome}
              </li>
            ))}
            {fitnessB.length > 0 && (
              <li className="flex items-center gap-1.5 text-xs text-gray-400">
                <span className="w-4 border-t-2 border-dashed border-brand" aria-hidden="true" />Fitness, {confronto.breve}
              </li>
            )}
          </ul>
        </>
      ) : (
        <p className="text-[13px] text-gray-400">{senzaForma(forma, fine, finisceOggi)}</p>
      )}
      {forma?.saltati > 0 && punti && (
        <p className="mt-3 text-[12px] text-gray-500">Il grafico parte dalla prima corsa che conta nella Forma.</p>
      )}
      {senzaFc > 0 && (
        <p className="mt-3 text-[12px] text-gray-500">
          {senzaFc === 1
            ? '1 corsa senza frequenza cardiaca non conta nella Forma'
            : `${senzaFc} corse senza frequenza cardiaca non contano nella Forma`}
        </p>
      )}
    </Riquadro>
  )
}
