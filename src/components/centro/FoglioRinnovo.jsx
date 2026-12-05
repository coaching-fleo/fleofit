// FoglioRinnovo.jsx — «Ha rinnovato» (piano 4 del Centro, Task 5): la nuova
// scadenza dell'abbonamento di un atleta, da oggi in avanti. Dallo stesso
// foglio il titolare può anche rimuoverlo dal centro.

import { useEffect, useRef, useState } from 'react'
import CorniceFoglio from '../CorniceFoglio'
import { validaRinnovo } from '../../lib/centro'
import { vibraScelta } from '../../lib/aptica'

const CAMPO = 'w-full h-12 px-3.5 rounded-[14px] bg-[#0f0f10] border border-white/[.07] text-[15px] text-white outline-none focus:border-brand transition-colors'

function piuMesi(g, mesi) {
  const d = new Date(`${g}T12:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + mesi)
  return d.toISOString().slice(0, 10)
}

export default function FoglioRinnovo({ atleta, nome, oggi, laterale = false, onSalva, onRimuovi, onChiudi }) {
  // Le scorciatoie partono dalla scadenza vecchia se è ancora futura, se no da oggi.
  const base = atleta.scadenza && atleta.scadenza >= oggi ? atleta.scadenza : oggi
  const [data, setData] = useState(() => piuMesi(base, 1))
  const [occupato, setOccupato] = useState(false)
  const errore = validaRinnovo(data, oggi)
  // Salvato, chi apre il foglio lo chiude: niente stato su un foglio già smontato.
  const aperto = useRef(true)
  useEffect(() => () => { aperto.current = false }, [])

  const salva = async () => {
    if (errore) return
    setOccupato(true)
    try { await onSalva(data) } finally { if (aperto.current) setOccupato(false) }
  }

  return (
    <CorniceFoglio titolo={nome} sottotitolo="La nuova scadenza dell'abbonamento" laterale={laterale} onChiudi={onChiudi}>
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="nuova-scadenza" className="block text-[13px] font-bold text-gray-300 mb-1.5">Nuova scadenza</label>
          <input id="nuova-scadenza" type="date" min={oggi} value={data} onChange={e => setData(e.target.value)} className={CAMPO} />
          {errore && <p className="mt-1 text-[12.5px] font-semibold text-red-400">{errore}</p>}
        </div>
        <div className="flex gap-2">
          {[['+1 mese', 1], ['+3 mesi', 3], ['+1 anno', 12]].map(([etichetta, mesi]) => (
            <button key={etichetta} type="button" onClick={() => { vibraScelta(); setData(piuMesi(base, mesi)) }}
              className="flex-1 h-10 rounded-xl bg-white/[.04] border border-white/[.07] text-[13px] font-bold text-gray-200">
              {etichetta}
            </button>
          ))}
        </div>
        <button type="button" onClick={salva} disabled={!!errore || occupato}
          className="h-12 rounded-2xl bg-brand text-black text-[15px] font-black disabled:opacity-50">
          Salva
        </button>
        {onRimuovi && (
          <button type="button" onClick={onRimuovi}
            className="h-11 rounded-2xl text-[14px] font-bold text-red-400">
            Rimuovi dal centro
          </button>
        )}
      </div>
    </CorniceFoglio>
  )
}

