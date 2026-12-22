// La carta «Trio» della Home atleta (05/12/2026): tre anelli affiancati e,
// nella stessa carta, la frase che li spiega. Stile Bevel su fondo scuro.
// Spec: docs/superpowers/specs/2026-12-05-home-atleta-stile-design.md
// I numeri arrivano già pronti da `trioDati.js`: qui non si calcola niente.
//
// 🔴 Si importa solo da DatiAtleta (pigro): fuori dal chunk `index`.
import { BRAND, RUNNING, CUSTOM, GYM, conVelo } from '../lib/colori'
import { CARTA_TRIO } from '../lib/stiliCard'

const COLORI = { brand: BRAND, running: RUNNING, custom: CUSTOM, gym: GYM }
// Raggio 54 su 120: 2π×54 = 339, la stessa circonferenza di `ringIn` (index.css).
const CIRCONFERENZA = 2 * Math.PI * 54

function Anello({ voce }) {
  const colore = COLORI[voce.colore] || BRAND
  const manca = voce.valore == null
  const descrizione = manca ? `${voce.nome}: nessun dato`
    : `${voce.nome} ${voce.valore}${voce.unita.startsWith('/') ? ` su ${voce.unita.slice(1)}` : ` ${voce.unita === 'gg' ? 'giorni' : voce.unita}`}`.trim()
  return (
    <div className="flex flex-col items-center gap-2.5 min-w-0">
      <div className="relative w-[86px] h-[86px]" role="img" aria-label={descrizione}>
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r="54" fill="none" strokeWidth="11" className="stroke-white/[.07]" />
          {!manca && voce.p > 0 && (
            <circle cx="60" cy="60" r="54" fill="none" strokeWidth="11" strokeLinecap="round"
              stroke={colore} className="anello-progresso"
              style={{ filter: `drop-shadow(0 0 6px ${conVelo(colore, 0.35)})` }}
              strokeDasharray={CIRCONFERENZA} strokeDashoffset={CIRCONFERENZA * (1 - voce.p)} />
          )}
        </svg>
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <span className="text-[22px] font-extrabold tracking-[-.03em] text-white tabular-nums leading-none">
            {manca ? '—' : voce.valore}
            {!manca && voce.unita && <span className="text-[12px] font-bold text-gray-400">{voce.unita}</span>}
          </span>
        </div>
      </div>
      <span className="text-[13px] font-bold text-gray-300 truncate">{voce.nome}</span>
    </div>
  )
}

// `onApri` (21/12/2026): «Dettagli» accanto al titolo porta a «Come sto andando»
// del profilo, come «Tutte» delle medaglie. Senza, il titolo resta da solo.
export default function CardTrio({ trio, onApri = null }) {
  return (
    <section aria-label={trio.titolo} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between px-1">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-[19px] font-extrabold tracking-[-.02em] text-white">{trio.titolo}</h2>
          {/* La fonte accanto al titolo: linee guida di marchio Garmin. */}
          {trio.fonte && <span className="text-[13px] text-gray-400 truncate">da {trio.fonte}</span>}
        </div>
        {onApri && <button type="button" onClick={onApri} className="tocco-ampio shrink-0 text-[13px] font-bold text-brand">Dettagli</button>}
      </div>
      <div className={`${CARTA_TRIO} overflow-hidden`}>
        <div className="grid grid-cols-3 divide-x divide-white/[.06] py-5 bg-[#1c1c1f]">
          {trio.voci.map(v => <Anello key={v.chiave} voce={v} />)}
        </div>
        {(trio.frase.forte || trio.frase.testo) && (
          <p className="px-5 pt-4 pb-5 text-[14px] leading-[1.45] text-gray-400">
            {trio.frase.forte && <b className="block mb-1 text-[15px] font-extrabold text-white">{trio.frase.forte}</b>}
            {trio.frase.testo}
            {trio.frase.nota && <span className="block mt-1.5">{trio.frase.nota}</span>}
          </p>
        )}
      </div>
    </section>
  )
}
