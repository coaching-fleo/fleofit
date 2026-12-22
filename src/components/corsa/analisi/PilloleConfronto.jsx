// «Confronta con»: le pillole sopra l'analisi della corsa, una sola accesa alla
// volta (spec 2026-12-21-analisi-corsa-design, «Confronti»). Sola presentazione:
// `valore` è null | 'prima' | 'anno' | 'atleta', e toccare quella accesa la
// spegne (`onCambia(null)`). «Con un atleta» c'è solo con `onAtleta`, che apre
// la scelta; `conAtleta` è il nome di chi è stato scelto.

import { vibraScelta } from '../../../lib/aptica'

function Pillola({ accesa, onClick, children }) {
  return (
    <button type="button" aria-pressed={accesa} onClick={onClick}
      className={`tocco-ampio max-w-full h-9 px-3 rounded-full border text-[12.5px] font-bold transition-colors
        ${accesa ? 'bg-brand text-black border-brand' : 'text-gray-300 border-white/[.1] hover:text-white hover:border-white/25'}`}>
      <span className="block truncate">{children}</span>
    </button>
  )
}

export default function PilloleConfronto({ valore, onCambia, conAtleta = null, onAtleta = null }) {
  const tocca = (chiave) => {
    vibraScelta()
    if (valore === chiave) onCambia(null)
    else if (chiave === 'atleta') onAtleta()
    else onCambia(chiave)
  }
  return (
    <div role="group" aria-label="Confronta con" className="flex flex-wrap gap-x-1.5 gap-y-2">
      <Pillola accesa={valore === 'prima'} onClick={() => tocca('prima')}>Periodo prima</Pillola>
      <Pillola accesa={valore === 'anno'} onClick={() => tocca('anno')}>Anno scorso</Pillola>
      {onAtleta && (
        <Pillola accesa={valore === 'atleta'} onClick={() => tocca('atleta')}>
          {conAtleta ? `Con ${conAtleta}` : 'Con un atleta'}
        </Pillola>
      )}
    </div>
  )
}
