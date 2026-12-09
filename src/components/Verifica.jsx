import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ShieldCheck } from 'lucide-react'
import {
  URL_VERIFICA, ORIGINE_VERIFICA, riceviMessaggio, registraRinnovo, iscriviti,
  annullaVerifica, dimenticaToken,
} from '../lib/captcha'
import { BOLLA_MODALE, BOTTONE_QUIETO, CARTA_MODALE, TESTO_MODALE, TITOLO_MODALE, TONO_BOLLA } from '../lib/stiliCard'

/**
 * L'iframe della verifica anti-bot (Turnstile), da montare dove si accede:
 * login e cambio password. Di solito resta invisibile; se Cloudflare chiede
 * la casella si mostra in una modale come quelle di CustomModals — ma SOLO
 * mentre una chiamata aspetta il token, e sempre con «Annulla»: una casella
 * che non riesce non deve mai chiudere fuori qualcuno dal login (revisione
 * finale del 09/12/2026).
 *
 * ⚠️ L'iframe è SEMPRE lo stesso elemento: cambia solo il vestito attorno.
 * Spostarlo in un altro punto dell'albero lo ricaricherebbe, e la casella
 * ripartirebbe da capo sotto il dito di chi la sta spuntando.
 * ⚠️ Nascosto fuori schermo, mai `display:none`: in alcuni WebView un iframe
 * con display:none non esegue lo script del widget.
 */
const VELO = 'fixed inset-0 bg-black/85 z-[150] flex items-center justify-center p-4 velo-in'
const FUORI_SCHERMO = 'fixed top-0 -left-[9999px] w-[320px] h-[80px] opacity-0 pointer-events-none'

export default function Verifica() {
  const [stato, setStato] = useState({ interattivo: false, inAttesa: false })
  const interattivo = stato.interattivo && stato.inAttesa
  const iframe = useRef(null)

  useEffect(() => {
    const ascolta = (evento) => riceviMessaggio(evento)
    window.addEventListener('message', ascolta)
    const togliIscrizione = iscriviti((s) => setStato({ interattivo: s.interattivo, inAttesa: s.inAttesa }))
    const togliRinnovo = registraRinnovo(() => {
      iframe.current?.contentWindow?.postMessage({ fonte: 'pushfit-captcha', tipo: 'rinnova' }, ORIGINE_VERIFICA)
    })
    return () => {
      window.removeEventListener('message', ascolta)
      togliIscrizione()
      togliRinnovo()
      dimenticaToken()
    }
  }, [])

  if (import.meta.env.VITE_DEMO === '1') return null

  return createPortal(
    <div className={interattivo ? VELO : FUORI_SCHERMO} aria-hidden={interattivo ? undefined : 'true'}>
      <div
        role={interattivo ? 'dialog' : undefined}
        aria-modal={interattivo ? 'true' : undefined}
        aria-label={interattivo ? 'Verifica di sicurezza' : undefined}
        className={interattivo ? CARTA_MODALE : ''}
      >
        {interattivo && (
          <>
            <div className={`${BOLLA_MODALE} ${TONO_BOLLA.avviso}`}><ShieldCheck size={26} aria-hidden="true" /></div>
            <h2 className={TITOLO_MODALE}>Un controllo veloce</h2>
            <p className={TESTO_MODALE}>Spunta la casella per confermare che sei una persona.</p>
          </>
        )}
        <iframe
          ref={iframe}
          src={URL_VERIFICA}
          title="Verifica di sicurezza"
          className="w-full h-[80px] border-0 bg-transparent"
        />
        {interattivo && (
          <div className="flex gap-3 mt-2">
            <button type="button" onClick={annullaVerifica} className={BOTTONE_QUIETO}>Annulla</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
