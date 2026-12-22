// InvitoApp.jsx — la fascia «Apri / Scarica l'app» del sito da telefono (14/12/2026).
//
// Solo web, solo da telefono, solo dopo «Entra in PUSHFIT»: le regole stanno in
// src/lib/invitoApp.js. Dal 22/12/2026 ha la forma del banner di Apple (richiesta del
// committente): in Safari su iPhone c'è quello VERO, messo da index.html, e questa
// fascia tace; altrove (Chrome, Android, chi arriva dalla landing) si vede questa.
// Spec: docs/superpowers/specs/2026-12-14-invito-app-dal-sito-design.md

import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { X } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { NOME_APP } from '../lib/marchio'
import { leggiJson, scriviJson } from '../lib/offlineQueue'
import { dispositivo, urlAppStore, urlPlayStore } from '../lib/linkInvito'
import { mostraInvitoApp, intentApriApp, CHIAVE_CHIUSO } from '../lib/invitoApp'

const icona = '/apple-touch-icon.png'

/**
 * La fascia da sola: `dove` è 'ios' | 'android'. Sta NEL FLUSSO, prima della
 * pagina: la spinge giù e scorre via con lei, come il banner di Apple. Un solo
 * bottone: su App Store chi ha già l'app trova «Apri».
 */
export function FasciaApp({ dove, onChiudi }) {
  const store = dove === 'ios' ? urlAppStore() : urlPlayStore('')
  return (
    <div role="region" aria-label={`L'app ${NOME_APP}`} data-fascia-app="" data-via-col-tutorial=""
      className="print:hidden bg-[#1e1e1e] border-b border-[#2a2a2a]">
      <div className="h-[76px] pl-4 pr-3 flex items-center gap-3">
        <img src={icona} alt="" className="shrink-0 w-12 h-12 rounded-[11px]" />
        <div className="flex-1 min-w-0">
          <p className="text-[16px] text-white leading-tight truncate">{NOME_APP}: Training</p>
          <p className="mt-0.5 text-[13px] text-gray-400 leading-tight truncate">Notifiche, timer e orologio</p>
        </div>
        <a href={store || intentApriApp(window.location.href)}
          className="tocco-ampio shrink-0 h-8 px-4 rounded-full bg-brand text-black text-[14px] font-bold flex items-center hover:brightness-110">
          {store ? 'Ottieni' : 'Apri'}
        </a>
        <button type="button" onClick={onChiudi} aria-label="Chiudi"
          className="tocco-ampio shrink-0 w-8 h-8 rounded-full bg-[#111111] text-gray-300 flex items-center justify-center hover:text-white">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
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

  // Safari mostra già il banner di Apple su questa pagina (index.html).
  if (window.__bannerApple) return null
  if (!mostraInvitoApp(posizione, { nativa, dispositivo: dove, conSessione, chiusoIl, ora })) return null

  const chiudi = () => {
    scriviJson(CHIAVE_CHIUSO, ora)
    setChiusoIl(ora)
  }
  return <FasciaApp dove={dove} onChiudi={chiudi} />
}
