// FoglioArrivo.jsx — l'elenco degli inviti «In arrivo» (21/12/2026), dalla fascia
// della pagina Atleti. Cornice: CorniceFoglio, come gli altri fogli nuovi.
// Pigro: si scarica quando il coach tocca la fascia.

import CorniceFoglio from './CorniceFoglio'
import { RigaInvitato } from './AtletiUI'

export default function FoglioArrivo({ righe, onChiudi }) {
  return (
    <CorniceFoglio titolo="In arrivo"
      sottotitolo={`${righe.length} ${righe.length === 1 ? 'invito non ancora usato' : 'inviti non ancora usati'}`}
      onChiudi={onChiudi}>
      <div className="flex flex-col gap-2 pb-2">
        {righe.map(r => <RigaInvitato key={r.id} {...r} />)}
      </div>
    </CorniceFoglio>
  )
}
