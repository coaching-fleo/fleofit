// FoglioCategoriaGara.jsx — «Che categoria?» dopo una simulazione Hyrox (07/12/2026).
//
// «Genera con IA» ha scritto una gara Hyrox senza che il coach dicesse la
// categoria: l'IA ha messo i pesi Open uomo, e qui il coach sceglie. La
// scelta riscrive i pesi (src/lib/simulazioneHyrox.js), senza richiamare l'IA.
// Chiudere senza scegliere tiene Open uomo, che è già nel builder.
// Cornice: CorniceFoglio, lo stile del foglio dei feedback (regola del committente).

import CorniceFoglio from './CorniceFoglio'
import { CATEGORIE_GARA, PESI_GARA } from '../lib/simulazioneHyrox'
import { vibraScelta } from '../lib/aptica'

const riassunto = (pesi) =>
  `Sled ${pesi['Sled Push']}/${pesi['Sled Pull']} · Farmers 2×${pesi['Farmers Carry']} · Lunges ${pesi['Sandbag Lunges']} · Wall ball ${pesi['Wall Balls']} kg`

export default function FoglioCategoriaGara({ onScegli, onChiudi }) {
  return (
    <CorniceFoglio titolo="Che categoria?" sottotitolo="I pesi della simulazione cambiano con la categoria"
      z="z-[160]" onChiudi={onChiudi}>
      <div className="grid gap-2.5">
        {CATEGORIE_GARA.map(c => (
          <button key={c} type="button"
            onClick={() => { vibraScelta(); onScegli(c) }}
            className="text-left w-full rounded-2xl bg-white/[.05] border border-white/[.08] px-4 py-3.5 hover:border-brand active:scale-[.98] transition">
            <span className="block text-[16px] font-black text-white">{c}</span>
            <span className="block mt-0.5 text-[12.5px] font-semibold text-gray-400">{riassunto(PESI_GARA[c])}</span>
          </button>
        ))}
      </div>
    </CorniceFoglio>
  )
}
