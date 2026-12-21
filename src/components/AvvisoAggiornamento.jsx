// AvvisoAggiornamento.jsx — il blocco e il banner dell'aggiornamento (06/12/2026).
//
// Blocco: a tutto schermo, sotto la versione minima. ⚠️ Nessuna X e nessun
// «Annulla/Chiudi/Indietro/No»: è così che il tasto indietro di Android
// (src/lib/indietroAndroid.js) non lo chiude.
// Banner: in alto, sotto la consigliata, con la X. Stile del foglio dei
// feedback (CorniceFoglio), regola del committente.
// Spec: docs/superpowers/specs/2026-12-06-aggiornamento-obbligatorio-design.md

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Browser } from '@capacitor/browser'
import { Download, X } from 'lucide-react'
import Logo from './Logo'
import { NOME_APP } from '../lib/marchio'
import { battito } from '../lib/aptica'
import { useAggiornamento } from '../useAggiornamento'

const TESTO_BLOCCO = "Questa versione non è più supportata. Aggiorna l'app per continuare ad allenarti."
const TESTO_BANNER = `È disponibile una nuova versione di ${NOME_APP}`

const apriStore = (url) => Promise.resolve(Browser.open({ url })).catch(() => {})

export function Blocco({ messaggio, url }) {
  return createPortal(
    <div role="alertdialog" aria-modal="true" aria-label={`Aggiorna ${NOME_APP}`}
      className="fixed inset-0 z-[1000] bg-[#0B0B0B] flex flex-col items-center justify-center px-6
                 pt-[var(--margine-alto)] pb-[env(safe-area-inset-bottom)] modal-transition">
      <div className="w-full max-w-sm rounded-3xl border border-white/[.08] bg-gradient-to-b from-[#1b1b1e] to-[#141416]
                      shadow-[0_24px_60px_-12px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,255,255,.07)] p-6 text-center">
        <Logo altezza={22} className="mx-auto" style={{ objectPosition: 'center' }} />
        <h2 className="mt-6 text-[22px] font-black tracking-[-.02em] text-white">Aggiorna {NOME_APP}</h2>
        <p className="mt-2 text-[15px] font-semibold text-gray-400 leading-snug">{messaggio || TESTO_BLOCCO}</p>
        {url && (
          <button type="button" onClick={() => apriStore(url)}
            className="mt-6 w-full h-12 rounded-2xl bg-brand text-black font-bold flex items-center justify-center gap-2 hover:brightness-110">
            <Download size={18} aria-hidden="true" />
            Aggiorna
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}

export function Banner({ messaggio, url, onChiudi }) {
  useEffect(() => { battito() }, [])
  return createPortal(
    <div role="status"
      className="fixed inset-x-3 top-[calc(var(--margine-alto)+.5rem)] z-[190] rounded-3xl border border-white/[.08]
                 bg-gradient-to-b from-[#1b1b1e] to-[#141416] shadow-[0_24px_60px_-12px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,255,255,.07)]
                 p-3 pl-4 flex items-center gap-3 modal-transition">
      <p className="flex-1 min-w-0 text-[14px] font-semibold text-white leading-snug">{messaggio || TESTO_BANNER}</p>
      {url && (
        <button type="button" onClick={() => apriStore(url)}
          className="shrink-0 h-9 px-3.5 rounded-xl bg-brand text-black text-[14px] font-bold hover:brightness-110">
          Aggiorna
        </button>
      )}
      <button type="button" onClick={onChiudi} aria-label="Chiudi"
        className="tocco-ampio shrink-0 w-9 h-9 rounded-full bg-white/[.07] shadow-[inset_0_1px_0_rgba(255,255,255,.08)] text-gray-300 flex items-center justify-center hover:text-white">
        <X size={18} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  )
}

export default function AvvisoAggiornamento() {
  const { stato, messaggio, url, chiudiBanner } = useAggiornamento()
  if (stato === 'blocco') return <Blocco messaggio={messaggio} url={url} />
  if (stato === 'banner') return <Banner messaggio={messaggio} url={url} onChiudi={chiudiBanner} />
  return null
}
