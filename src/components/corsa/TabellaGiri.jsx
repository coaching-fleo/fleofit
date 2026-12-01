import { confrontoGiri, formattaPasso } from '../../lib/corsaGarmin'
import { chilometri, positivo } from '../../lib/attivitaGarmin'

// I giri dell'orologio. Con un programma (l'allenamento mandato all'orologio)
// diventa il confronto «chiesto ↔ fatto», con il pallino verde (dentro, ±5 s/km)
// o arancione (fuori); senza programma, solo i giri.

const ESITI = { dentro: 'bg-green-500', fuori: 'bg-orange-500' }
const TESTO_ESITO = { dentro: 'dentro il passo chiesto', fuori: 'fuori dal passo chiesto' }

function tempo(s) {
  if (!positivo(s)) return '—'
  const t = Math.round(s)
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

export default function TabellaGiri({ dettagli }) {
  const confronto = confrontoGiri(dettagli)
  if (confronto) {
    if (confronto.length === 0) return null
    return (
      <table aria-label="Confronto con il programma" className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="text-[10.5px] text-gray-500 text-left">
            <th scope="col" className="font-semibold py-1">Giro</th>
            <th scope="col" className="font-semibold py-1">Chiesto</th>
            <th scope="col" className="font-semibold py-1">Fatto</th>
          </tr>
        </thead>
        <tbody>
          {confronto.map(r => (
            <tr key={r.n} className="border-t border-white/[.06] align-top">
              <td className="py-1.5 pr-2">
                <span className="block text-gray-400">{r.n}</span>
                <span className="block text-[11px] text-gray-500">{r.tipo}</span>
              </td>
              <td className="py-1.5 pr-2 text-gray-300">{r.chiesto || '—'}</td>
              <td className="py-1.5">
                <span className="flex items-center gap-2 font-bold text-white">
                  {r.esito && (
                    <span data-esito={r.esito} className={`w-2 h-2 rounded-full shrink-0 ${ESITI[r.esito]}`}>
                      <span className="sr-only">{TESTO_ESITO[r.esito]}</span>
                    </span>
                  )}
                  {r.fatto}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  const giri = Array.isArray(dettagli?.giri) ? dettagli.giri : []
  if (giri.length === 0) return null
  return (
    <table aria-label="Giri" className="w-full text-[13px] tabular-nums">
      <thead>
        <tr className="text-[10.5px] text-gray-500 text-left">
          <th scope="col" className="font-semibold py-1">Giro</th>
          <th scope="col" className="font-semibold py-1">Distanza</th>
          <th scope="col" className="font-semibold py-1">Tempo</th>
          <th scope="col" className="font-semibold py-1">Passo</th>
          <th scope="col" className="font-semibold py-1 text-right">FC</th>
        </tr>
      </thead>
      <tbody>
        {giri.map(g => (
          <tr key={g.n} className="border-t border-white/[.06]">
            <td className="py-1.5 text-gray-400">{g.n}</td>
            <td className="py-1.5 text-gray-300">{positivo(g.distanza_m) ? chilometri(g.distanza_m) : '—'}</td>
            <td className="py-1.5 text-gray-300">{tempo(g.tempo_s)}</td>
            <td className="py-1.5 font-bold text-white">{formattaPasso(g.passo_s) || '—'}</td>
            <td className="py-1.5 text-gray-300 text-right">{positivo(g.fc) ? Math.round(g.fc) : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
