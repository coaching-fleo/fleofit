import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { formattaPasso, kmGiro, tempoGiro } from '../../lib/corsaGarmin'
import { positivo } from '../../lib/attivitaGarmin'
import { NOMI_PASSO } from '../../lib/passiCorsa'

// La corsa a ripetute come la scheda «Ripetute» di Garmin Connect: un passo
// per riga (Riscaldamento, Recupero, 1 Corsa…), le ripetute numerate e in
// evidenza. Un passo fatto di più giri (il riscaldamento di 2 km, una
// ripetuta lunga spezzata dai giri al km) si apre e mostra i giri dentro.
// I passi li dà `passiDaGiri`: esatti dal file FIT dell'allenamento eseguito
// sull'orologio (`esatto`), se no riconosciuti dal ritmo. Chi monta questa
// tabella li ha già calcolati, e senza passi mostra la lista dei giri.

function Celle({ p, forte, decimi }) {
  // Le ripetute col passo in giallo PUSHFIT (variante A, 09/12/2026).
  return (
    <>
      <td className="py-2 pr-2 text-gray-300">{tempoGiro(p.tempo_s, decimi) || '—'}</td>
      <td className="py-2 pr-2 text-gray-300">{kmGiro(p.distanza_m) || '—'}</td>
      <td className={`py-2 pr-2 font-bold ${forte ? 'text-brand' : 'text-gray-300'}`}>{formattaPasso(p.passo_s) || '—'}</td>
      <td className="py-2 text-gray-300 text-right">{positivo(p.fc) ? Math.round(p.fc) : '—'}</td>
    </>
  )
}

export default function TabellaPassi({ passi, decimi = false }) {
  const [aperti, setAperti] = useState(() => new Set())
  if (!Array.isArray(passi) || passi.length === 0) return null
  const apri = (i) => setAperti(prima => {
    const dopo = new Set(prima)
    if (dopo.has(i)) dopo.delete(i)
    else dopo.add(i)
    return dopo
  })

  return (
    <>
      <table aria-label="Passi della corsa" className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="text-[10.5px] text-gray-500 text-left">
            <th scope="col" className="font-semibold py-1">Passo</th>
            <th scope="col" className="font-semibold py-1">Tempo</th>
            <th scope="col" className="font-semibold py-1">Distanza</th>
            <th scope="col" className="font-semibold py-1">Passo/km</th>
            <th scope="col" className="font-semibold py-1 text-right">FC</th>
          </tr>
        </thead>
        <tbody>
          {passi.map((p, i) => {
            const corsa = p.tipo === 'corsa'
            const apribile = p.giri.length > 1
            const aperto = aperti.has(i)
            const nome = NOMI_PASSO[p.tipo] || 'Corsa'
            return [
              <tr key={i} data-passo={p.tipo}
                className={`border-t border-white/[.06] ${corsa ? 'bg-brand/[.08] shadow-[inset_3px_0_0_var(--color-brand)]' : ''}`}>
                <td className="py-2 pr-2 pl-2">
                  {apribile ? (
                    <button type="button" onClick={() => apri(i)} aria-expanded={aperto}
                      className="flex items-center gap-1 text-left font-semibold text-white">
                      {corsa && <span className="text-brand tabular-nums w-4">{p.numero}</span>}
                      <span>{nome}</span>
                      <ChevronDown size={14} aria-hidden="true"
                        className={`text-gray-500 transition-transform duration-200 ${aperto ? 'rotate-180' : ''}`} />
                      <span className="sr-only">{aperto ? ', nascondi i giri' : `, ${p.giri.length} giri`}</span>
                    </button>
                  ) : (
                    <span className={`flex items-center gap-1 ${corsa ? 'font-semibold text-white' : 'text-gray-400'}`}>
                      {corsa && <span className="text-brand tabular-nums w-4">{p.numero}</span>}
                      <span>{nome}</span>
                    </span>
                  )}
                </td>
                <Celle p={p} forte={corsa} decimi={decimi} />
              </tr>,
              ...(aperto ? p.giri.map(g => (
                <tr key={`${i}-${g.n}`} className="text-[12px] text-gray-500">
                  <td className="py-1 pl-5 pr-2">Giro {g.n}</td>
                  <Celle p={g} decimi={decimi} />
                </tr>
              )) : []),
            ]
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-gray-500">
        {passi[0].esatto ? 'Passi dell\'allenamento eseguito sull\'orologio.' : 'Passi riconosciuti dal ritmo dei giri.'}
        {passi.some(p => p.giri.length > 1) && ' Tocca un passo con la freccia per vedere i giri dentro.'}
      </p>
    </>
  )
}
