// DurataSeduta.jsx — «Durata» dell'allenamento libero (21/12/2026, proposta C).
//
// Una riga chiusa, «Aggiungi la durata», che si apre su due ruote come quelle
// del timer dell'iPhone: ore e minuti, minuto per minuto, che girano
// all'infinito (RuotaInfinita.jsx). Una fascia grigia sola attraversa le due
// ruote, come in iOS.
//
// 🔴 Nessun valore inventato: finché le ruote stanno su 0 ore 0 minuti la
// durata non c'è (`null`), e altrove non si mostra (src/lib/durataLibera.js).

import { useRef, useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import RuotaInfinita from './RuotaInfinita'
import { ALTEZZA_RIGA } from '../lib/ruotaInfinita'
import { ORE_MASSIME, oreEMinuti, testoDurata } from '../lib/durataLibera'

const ORE = Array.from({ length: ORE_MASSIME + 1 }, (_, i) => i)
const MINUTI = Array.from({ length: 60 }, (_, i) => i)

// `apriSubito`: arrivando dalla tessera «Durata stimata» della Home le ruote
// sono già aperte: si è toccato proprio per segnarla.
export default function DurataSeduta({ valore, onCambia, apriSubito = false }) {
  const [aperta, setAperta] = useState(apriSubito)
  // Ore e minuti stanno qui, non ricavati da `valore`: due ruote mosse
  // insieme non si rubano il numero l'una con l'altra.
  const [hm, setHm] = useState(() => oreEMinuti(valore))
  const ultimo = useRef(hm)

  const metti = (parte) => {
    const dopo = { ...ultimo.current, ...parte }
    ultimo.current = dopo
    setHm(dopo)
    const tot = dopo.ore * 60 + dopo.minuti
    onCambia(tot === 0 ? null : tot)
  }
  const togli = (e) => {
    e.stopPropagation()
    ultimo.current = { ore: 0, minuti: 0 }
    setHm(ultimo.current)
    onCambia(null)
    setAperta(false)
  }

  return (
    <div>
      <label className="text-gray-400 text-xs pl-1 mb-1 block">
        Durata <span className="text-muted font-normal">(facoltativa)</span>
      </label>
      <div className="bg-[#111] border border-[#333] rounded-xl overflow-hidden">
        <div className="flex items-center">
          <button type="button" onClick={() => setAperta(a => !a)} aria-expanded={aperta}
            className="flex-1 flex items-center justify-between pl-4 pr-3 py-3 text-base text-left">
            {valore == null
              ? <span className="text-gray-500">Aggiungi la durata</span>
              : <span className="text-white font-bold">{testoDurata(valore)}</span>}
            <ChevronDown size={18} aria-hidden="true"
              className={`text-gray-500 transition-transform duration-200 ${aperta ? 'rotate-180' : ''}`} />
          </button>
          {valore != null && (
            <button type="button" aria-label="Togli la durata" onClick={togli}
              className="mr-3 w-7 h-7 rounded-full bg-[#2a2a2a] text-gray-400 hover:text-white flex items-center justify-center">
              <X size={14} />
            </button>
          )}
        </div>
        {aperta && (
          <div className="relative flex px-2 pb-2 sheet-in">
            {/* La fascia di iOS: una sola, dietro tutte e due le ruote. */}
            <div aria-hidden="true" className="absolute left-2 right-2 top-1/2 rounded-[10px] bg-white/[0.08] pointer-events-none"
              style={{ height: ALTEZZA_RIGA, marginTop: -ALTEZZA_RIGA / 2 - 4 }} />
            <RuotaInfinita valori={ORE} indice={hm.ore} etichetta="Ore"
              unita={(v) => (v === 1 ? 'ora' : 'ore')} onIndice={(i) => metti({ ore: ORE[i] })} />
            <RuotaInfinita valori={MINUTI} indice={hm.minuti} etichetta="Minuti"
              unita={() => 'min'} onIndice={(i) => metti({ minuti: MINUTI[i] })} />
          </div>
        )}
      </div>
    </div>
  )
}
