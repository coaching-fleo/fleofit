import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { Riquadro } from '../../AnalisiUI'
import { BRAND, RUNNING } from '../../../lib/colori'

const FATICA = '#ec4899'
const W = 320
const H = 120

const giornoBreve = (g) => format(new Date(`${g}T12:00:00`), 'd MMM', { locale: it })

// Perché la Forma non c'è: mai una linea piatta al posto di un dato che manca.
const SENZA_FORMA = {
  senzaSoglie: 'Per la Forma servono più corse con la frequenza cardiaca.',
  nessunCarico: 'Nessuna corsa con la frequenza cardiaca in questo periodo.',
}

function Linee({ punti }) {
  const max = Math.max(...punti.map(p => Math.max(p.fitness, p.fatica)), 1)
  const min = Math.min(...punti.map(p => p.forma), 0)
  const y = (v) => H - 6 - ((v - min) / (max - min || 1)) * (H - 12)
  const x = (i) => (i / Math.max(punti.length - 1, 1)) * W
  const linea = (k) => punti.map((p, i) => `${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ')
  return (
    <svg role="img" aria-label="Forma: Fitness, Fatica e Forma giorno per giorno" viewBox={`0 0 ${W} ${H}`}
      className="w-full h-[130px]" preserveAspectRatio="none">
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="#3a3a3c" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      <polyline fill="none" stroke={RUNNING} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" points={linea('fitness')} />
      <polyline fill="none" stroke={FATICA} strokeWidth="1.5" opacity=".85" vectorEffect="non-scaling-stroke" strokeLinejoin="round" points={linea('fatica')} />
      <polyline fill="none" stroke={BRAND} strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" points={linea('forma')} />
    </svg>
  )
}

/**
 * La Forma (`serieForma` di analisiCorsa.js): Fitness (42 giorni), Fatica (7)
 * e Forma = Fitness − Fatica, il valore di oggi in testa. Senza una serie vera
 * una frase che dice perché. Sotto, gli avvisi: corse senza FC che non contano
 * e storico troppo corto.
 */
export default function GraficoForma({ forma }) {
  const punti = forma?.punti
  const ultimo = punti?.at(-1)
  const senzaFc = forma?.senzaFc || 0
  return (
    <Riquadro titolo="Forma"
      spiega="La Fitness sale piano con le settimane, la Fatica segue gli ultimi giorni. Forma sotto zero: è carico; sopra: è fresco.">
      {punti ? (
        <>
          <p className="text-[12.5px] text-gray-400 mb-2 tabular-nums">
            Oggi <b className="text-white text-[15px]">{Math.round(ultimo.forma)}</b>
            <span className="text-gray-500"> · Fitness {Math.round(ultimo.fitness)} · Fatica {Math.round(ultimo.fatica)}</span>
          </p>
          <Linee punti={punti} />
          <div className="flex justify-between mt-1 text-[10.5px] text-gray-500 tabular-nums">
            <span>{giornoBreve(punti[0].giorno)}</span>
            <span>{giornoBreve(ultimo.giorno)}</span>
          </div>
          <ul className="flex flex-wrap gap-3 mt-2">
            {[['Fitness', RUNNING], ['Fatica', FATICA], ['Forma', BRAND]].map(([nome, colore]) => (
              <li key={nome} className="flex items-center gap-1.5 text-xs text-gray-400">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: colore }} aria-hidden="true" />{nome}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-[13px] text-gray-400">{SENZA_FORMA[forma?.motivo] || SENZA_FORMA.nessunCarico}</p>
      )}
      {(senzaFc > 0 || (punti && forma.affidabile === false)) && (
        <div className="mt-3 flex flex-col gap-1">
          {punti && forma.affidabile === false && (
            <p className="text-[12px] font-semibold text-orange-400">Stima poco affidabile: servono più settimane di corse</p>
          )}
          {senzaFc > 0 && (
            <p className="text-[12px] text-gray-500">
              {senzaFc === 1
                ? '1 corsa senza frequenza cardiaca non conta nella Forma'
                : `${senzaFc} corse senza frequenza cardiaca non contano nella Forma`}
            </p>
          )}
        </div>
      )}
    </Riquadro>
  )
}
