// FoglioCollega.jsx — il foglio con la lista degli atleti dello staff: sceglie
// un atleta e lo passa a chi chiama (`onScelto`). Serve a due cose: collegare un
// tempo senza account a un profilo e abilitare qualcuno a condurre le prove.
// Stile dei fogli dell'app (CorniceFoglio, come FoglioTempoManuale). L'errore
// di chi chiama resta dentro il foglio, che non si chiude da solo.

import CorniceFoglio from '../CorniceFoglio'
import ScegliAtleta from './ScegliAtleta'

export default function FoglioCollega({ aperto, titolo = 'Collega a un profilo', sottotitolo, errore = null, onScelto, onChiudi }) {
  if (!aperto) return null
  return (
    <CorniceFoglio titolo={titolo} sottotitolo={sottotitolo} onChiudi={onChiudi} z="z-[110]">
      <div className="flex flex-col gap-4">
        <ScegliAtleta onScelto={onScelto} />
        {errore && <p role="alert" className="px-1 text-[13.5px] text-red-500">{errore}</p>}
      </div>
    </CorniceFoglio>
  )
}
