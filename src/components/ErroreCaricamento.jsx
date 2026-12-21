// Il riquadro «Non riesco a leggere…» con «Riprova» (review UX del 20/12/2026):
// una lettura fallita non deve lasciare la pagina in un vicolo cieco. Lo usano
// Cestino, Messaggi e Report.
import { WifiOff } from 'lucide-react'

export default function ErroreCaricamento({ titolo, testo = 'Controlla la connessione e riprova.', onRiprova }) {
  return (
    <div role="alert" className="rounded-3xl border border-dashed border-[#333] px-6 py-10 flex flex-col items-center gap-3 text-center">
      <span className="w-14 h-14 rounded-full bg-[#1e1e1e] flex items-center justify-center text-gray-500">
        <WifiOff size={24} aria-hidden="true" />
      </span>
      <p className="text-[15px] font-bold text-white">{titolo}</p>
      <p className="text-[13.5px] text-gray-400 leading-relaxed max-w-xs">{testo}</p>
      <button type="button" onClick={onRiprova}
        className="mt-1 min-h-11 px-5 rounded-xl bg-white/[.08] border border-white/[.12] text-white text-[14px] font-bold hover:border-white/25 transition active:scale-[.98]">
        Riprova
      </button>
    </div>
  )
}
