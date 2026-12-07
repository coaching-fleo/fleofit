// PiedeLegale.jsx — «Termini e condizioni · Informativa privacy» in fondo a una pagina.
//
// Il committente (06/12/2026) li vuole come il piè di pagina di un sito: per
// l'atleta in fondo al profilo (`/profile`), per il coach in fondo alle
// Impostazioni. Testo piccolo e quieto, non una riga di menu: è un rimando,
// non un'azione che si fa spesso. Le pagine sono statiche (`public/termini.html`,
// `public/privacy-policy.html`) e si aprono con `src/lib/informativa.js`:
// nel browser in-app sul telefono, in una scheda nuova sul web.
// `coach`: in più l'accordo sul trattamento dei dati (art. 28), che vale solo per loro.

import { apriAccordo, apriInformativa, apriTermini } from '../lib/informativa'

const LINK = `min-h-[32px] px-1 rounded-md text-[12px] font-semibold text-[#8b909c] underline underline-offset-[3px]
              decoration-[#3a3d45] hover:text-gray-200 hover:decoration-gray-500 transition`

export default function PiedeLegale({ coach = false, className = '' }) {
  return (
    <nav aria-label="Note legali" className={`flex flex-wrap items-center justify-center gap-x-1.5 ${className}`}>
      <button type="button" onClick={apriTermini} className={LINK}>Termini e condizioni</button>
      <span aria-hidden="true" className="text-[12px] text-[#3a3d45]">·</span>
      <button type="button" onClick={apriInformativa} className={LINK}>Informativa privacy</button>
      {coach && <>
        <span aria-hidden="true" className="text-[12px] text-[#3a3d45]">·</span>
        <button type="button" onClick={apriAccordo} className={LINK}>Accordo sul trattamento dei dati</button>
      </>}
    </nav>
  )
}
