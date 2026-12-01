import { righeParziali } from '../../lib/corsaGarmin'

// I parziali al km. Un dato che manca è «—», mai uno zero; il km più veloce
// (solo fra quelli interi: lo spezzone finale non fa classifica) in azzurro.
export default function TabellaParziali({ dettagli }) {
  const righe = righeParziali(dettagli)
  if (righe.length === 0) return null
  const conDislivello = righe.some(r => r.dislivello)
  return (
    <table aria-label="Parziali" className="w-full text-[13px] tabular-nums">
      <thead>
        <tr className="text-[10.5px] text-gray-500 text-left">
          <th scope="col" className="font-semibold py-1">Km</th>
          <th scope="col" className="font-semibold py-1">Passo</th>
          <th scope="col" className="font-semibold py-1">FC</th>
          {conDislivello && <th scope="col" className="font-semibold py-1 text-right">Disl.</th>}
        </tr>
      </thead>
      <tbody>
        {righe.map((r, i) => (
          <tr key={i} className="border-t border-white/[.06]" data-piu-veloce={r.piuVeloce || undefined}>
            <td className="py-1.5 text-gray-400">{r.km}</td>
            <td className={`py-1.5 font-bold ${r.piuVeloce ? 'text-running' : 'text-white'}`}>
              {r.passo}{r.piuVeloce && <span className="sr-only"> (il più veloce)</span>}
            </td>
            <td className="py-1.5 text-gray-300">{r.fc || '—'}</td>
            {conDislivello && <td className="py-1.5 text-gray-400 text-right">{r.dislivello || '—'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
