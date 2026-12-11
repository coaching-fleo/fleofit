// SwitchVisuale.jsx — il selettore [Centro | Coach] di chi lavora in un centro.
// Sta SEMPRE nello stesso punto delle due Home (sotto il logo, al posto della
// scritta «Coach» di HeaderCoach; su desktop in alto a sinistra): richiesta
// del committente del 09/12/2026, «non si può spostare da una parte all'altra».
// Larghezza fissa, così non balla nemmeno quando cambia la voce accesa.
// ⚠️ Dal 10/12/2026 SOLO sul telefono: su computer il titolare ha il box come Home
// e il coach del box un tasto verso il box (docs/memoria/centro.md).

import { vibraScelta } from '../lib/aptica'

const VOCI = [['centro', 'Centro'], ['coach', 'Coach']]

export default function SwitchVisuale({ attiva, onCambia }) {
  return (
    <div role="group" aria-label="Visuale"
      className="relative grid grid-cols-2 p-[3px] rounded-full bg-[#111] border border-white/[.1] w-[168px] shrink-0">
      <span aria-hidden="true"
        className="absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-brand transition-transform duration-300 ease-out"
        style={{ transform: attiva === 'coach' ? 'translateX(100%)' : 'none' }} />
      {VOCI.map(([k, n]) => (
        <button key={k} type="button" aria-pressed={attiva === k}
          onClick={() => { if (attiva !== k) { vibraScelta(); onCambia(k) } }}
          className={`relative h-7 rounded-full text-[12px] font-black transition-colors ${attiva === k ? 'text-black' : 'text-gray-400'}`}>
          {n}
        </button>
      ))}
    </div>
  )
}
