import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { CheckCircle2 } from 'lucide-react'
import { CARTA_TRIO, ETICHETTA_TRIO } from '../lib/stiliCard'
import { daSegnareIeri, leggiNascostiIeri, nascondiIeri } from '../lib/segnaIeri'

/**
 * In Home, l'allenamento di ieri non segnato (21/12/2026, `src/lib/segnaIeri.js`).
 * Decide qui se mostrarsi, non in Home: la Home è nel peso d'avvio, questa
 * card è pigra e si porta dietro la sua logica (CLAUDE.md §2).
 * Lo stile è quello di `InvitoRisultato`. «Sì, segnalo» apre lo stesso
 * «Com'è andata?» della card di oggi; «Non l'ho fatto» la nasconde su questo
 * dispositivo, senza toccare il database: un allenamento saltato resta da fare,
 * come prima. Toccare il titolo apre la scheda.
 */
export default function InvitoSegnaIeri({ storico, userId, onSegna, onOpen }) {
  const [giro, setGiro] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const nascosti = useMemo(() => (userId ? leggiNascostiIeri(userId) : []), [userId, giro])
  const w = daSegnareIeri(storico, format(new Date(), 'yyyy-MM-dd'), nascosti)
  if (!w) return null

  return (
    <div className={`${CARTA_TRIO} px-5 py-4`}>
      <button type="button" onClick={() => onOpen(w)}
        className="flex w-full items-center gap-3.5 text-left active:scale-[.99] transition">
        <span className="w-11 h-11 rounded-full bg-brand text-black flex items-center justify-center shrink-0">
          <CheckCircle2 size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block ${ETICHETTA_TRIO}`}>Ieri avevi</span>
          <span className="mt-1 block text-[16px] font-black tracking-[-.02em] text-white truncate">{w.workouts?.title}</span>
          <span className="block text-[12.5px] font-medium text-muted">L'hai fatto? Segnalo, così resta nel tuo storico.</span>
        </span>
      </button>
      <div className="mt-3.5 flex gap-2">
        <button type="button" onClick={(e) => onSegna(e, w)}
          className="flex-1 h-11 rounded-xl bg-brand text-black text-[14px] font-bold transition hover:brightness-110 active:scale-[.98]">
          Sì, segnalo
        </button>
        <button type="button" onClick={() => { nascondiIeri(userId, w.id); setGiro(g => g + 1) }}
          className="flex-1 h-11 rounded-xl bg-[#2a2a2a] text-white text-[14px] font-bold transition hover:bg-[#333] active:scale-[.98]">
          Non l'ho fatto
        </button>
      </div>
    </div>
  )
}
