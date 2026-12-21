// InvitoApp.jsx — la fascia «Apri / Scarica l'app» del sito da telefono (14/12/2026).
//
// Solo web, solo da telefono, solo dopo «Entra in PUSHFIT»: le regole stanno in
// src/lib/invitoApp.js. Stile del banner dell'aggiornamento (AvvisoAggiornamento),
// regola del committente sui fogli; in alto perché in fondo c'è la tab bar.
// Spec: docs/superpowers/specs/2026-12-14-invito-app-dal-sito-design.md

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { X } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { NOME_APP } from '../lib/marchio'
import { leggiJson, scriviJson } from '../lib/offlineQueue'
import { dispositivo, urlAppStore, urlPlayStore } from '../lib/linkInvito'
import { mostraInvitoApp, intentApriApp, LINK_APRI_APP, CHIAVE_CHIUSO } from '../lib/invitoApp'

const icona = '/apple-touch-icon.png'

/** La fascia da sola: `dove` è 'ios' | 'android'. */
export function FasciaApp({ dove, onChiudi }) {
  const store = dove === 'ios' ? urlAppStore() : urlPlayStore('')
  const apri = dove === 'android' ? intentApriApp(window.location.href) : LINK_APRI_APP
  return createPortal(
    <div role="region" aria-label={`L'app ${NOME_APP}`} data-via-col-tutorial=""
      className="fixed inset-x-3 top-[calc(var(--margine-alto)+.5rem)] z-[190] rounded-3xl border border-white/[.08]
                 bg-gradient-to-b from-[#1b1b1e] to-[#141416] shadow-[0_24px_60px_-12px_rgba(0,0,0,.8),inset_0_1px_0_rgba(255,255,255,.07)]
                 p-3 pl-3 flex items-center gap-3 modal-transition">
      <img src={icona} alt="" className="shrink-0 w-10 h-10 rounded-[11px]" />
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-bold text-white leading-tight">{NOME_APP} va meglio nell'app</p>
        {store
          ? <a href={apri} className="text-[13px] font-semibold text-gray-400 underline underline-offset-2">Ho già l'app: aprila</a>
          : <p className="text-[13px] font-semibold text-gray-400 leading-tight">Notifiche, timer e orologio</p>}
      </div>
      <a href={store || apri}
        className="shrink-0 h-9 px-3.5 rounded-xl bg-brand text-black text-[14px] font-bold flex items-center hover:brightness-110">
        {store ? 'Scarica' : 'Apri'}
      </a>
      <button type="button" onClick={onChiudi} aria-label="Chiudi"
        className="tocco-ampio shrink-0 w-9 h-9 rounded-full bg-white/[.07] shadow-[inset_0_1px_0_rgba(255,255,255,.08)] text-gray-300 flex items-center justify-center hover:text-white">
        <X size={18} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  )
}

export default function InvitoApp() {
  const posizione = useLocation()
  const nativa = Capacitor.isNativePlatform()
  const dove = useMemo(() => (
    typeof navigator === 'undefined' ? 'desktop' : dispositivo(navigator.userAgent, navigator.maxTouchPoints || 0)
  ), [])
  const [conSessione, setConSessione] = useState(false)
  const [chiusoIl, setChiusoIl] = useState(() => leggiJson(CHIAVE_CHIUSO, null))
  // L'ora di apertura della pagina basta: la pausa è di giorni.
  const [ora] = useState(() => Date.now())

  useEffect(() => {
    if (nativa || dove === 'desktop') return undefined
    let vivo = true
    supabase.auth.getSession()
      .then(({ data }) => { if (vivo) setConSessione(!!data?.session) })
      .catch(() => {})
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setConSessione(!!s))
    return () => { vivo = false; data?.subscription?.unsubscribe?.() }
  }, [nativa, dove])

  if (!mostraInvitoApp(posizione, { nativa, dispositivo: dove, conSessione, chiusoIl, ora })) return null

  const chiudi = () => {
    scriviJson(CHIAVE_CHIUSO, ora)
    setChiusoIl(ora)
  }
  return <FasciaApp dove={dove} onChiudi={chiudi} />
}
