// AttesaTrio — il posto della carta «Trio» mentre DatiAtleta legge (20/12/2026).
//
// Prima, finché il chunk di DatiAtleta scaricava e la lettura del recupero
// era in corso (fino a 2,5 s), al suo posto non c'era niente: poi la carta
// arrivava a metà Home e spingeva giù «Prossimo obiettivo» e «In arrivo»
// mentre l'atleta stava per toccarli. Questa sagoma ha le misure di CardTrio
// (titolo, tre anelli, frase di due righe: 347 px in tutto, misurati il 20/12/2026
// nella demo), così all'arrivo la pagina si sposta al più di una riga.
// ⚠️ Fuori da DatiAtleta apposta: Home la usa anche come fallback del lazy, e
// importarla da lì porterebbe il chunk di DatiAtleta in `index`.
import { CARTA_TRIO } from '../lib/stiliCard'

export default function AttesaTrio() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="mx-1 h-[28px] w-36 rounded-lg bg-white/[.05] animate-pulse" />
      <div className={`${CARTA_TRIO} overflow-hidden h-[300px] bg-[#1c1c1f] animate-pulse`} />
    </div>
  )
}
