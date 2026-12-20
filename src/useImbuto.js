// Statistiche d'uso, gli imbuti (spec §5.2) e i fogli chiusi subito (§5.3).
// Spec: docs/superpowers/specs/2026-12-09-posthog-design.md.
//
// Un imbuto è una serie di eventi con lo stesso nome e la proprietà `passo`:
// PostHog li lega con l'id della sessione, che vive finché l'app è aperta.
// Lo usano solo pagine pigre (builder, scheda, RpeModal): fuori da `index`.
//
// Regole:
// - si apre con il suo PRIMO passo (`aperto`, `avviato`, `foglio_aperto`), e solo
//   da aperto partono gli altri, ognuno una volta;
// - `chiudi(esito)` parte una volta sola;
// - senza `chiudi`, smontaggio, app in background (solo nativo) e `pagehide`
//   mandano l'esito d'abbandono (`abbandonato`, `chiuso_a_meta`, `chiuso`), una
//   volta sola. Chi torna nell'app e finisce dopo un background conta ancora: il
//   suo `chiudi` parte, e così l'esito d'uscita che non è un abbandono (`salvato`).
// - 🔴 il TIMER non si chiude andando in background: continua a contare (Live
//   Activity, audio, TV) e l'atleta blocca il telefono a metà allenamento. Lì
//   l'uscita dall'app sarebbe un falso `chiuso_a_meta`.

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { traccia } from './lib/avvioStatistiche'
import { chiusoSubito } from './lib/attrito'

const PRIMO = { crea_workout: 'aperto', timer: 'avviato', completamento: 'aperto', assegna: 'foglio_aperto' }
const ABBANDONO = { crea_workout: 'abbandonato', timer: 'chiuso_a_meta', completamento: 'chiuso', assegna: 'chiuso' }
const RESTA_IN_BACKGROUND = ['timer']

/** 43 → 40; fra 10 e 90 (l'elenco chiuso di `timer.percentuale`). */
export function decina(p) {
  const n = Math.round(Number(p) / 10) * 10
  return Number.isFinite(n) ? Math.min(90, Math.max(10, n)) : undefined
}

/**
 * Quanto del timer è passato, 0–100: dal tempo dei passi con una durata; se
 * nessuno ne ha (cronometri), dal numero del passo. Il passo `done` non conta.
 */
export function percentualeTimer(sequence, idx, timeLeft) {
  const passi = (sequence || []).filter(p => p?.type !== 'done')
  if (passi.length === 0) return 0
  const durata = (p) => (p.type === 'stopwatch' ? 0 : Math.max(0, Number(p.duration) || 0))
  const totale = passi.reduce((s, p) => s + durata(p), 0)
  if (totale === 0) return Math.round((Math.min(idx, passi.length) / passi.length) * 100)
  let fatto = 0
  passi.forEach((p, i) => {
    if (i < idx) fatto += durata(p)
    else if (i === idx) fatto += Math.max(0, durata(p) - (Number(timeLeft) || 0))
  })
  return Math.round((Math.min(fatto, totale) / totale) * 100)
}

/**
 * `useImbuto(nome, { esitoUscita?, extraUscita? })`: `esitoUscita()` può
 * cambiare l'esito d'uscita (RPE con «Fatto!» già premuto → `salvato`),
 * `extraUscita()` aggiunge proprietà (il timer: `percentuale`).
 */
export function useImbuto(nome, opzioni = {}) {
  const stato = useRef({ aperto: false, uscito: false, passi: null, percorso: null })
  const opz = useRef(opzioni)
  useEffect(() => { opz.current = opzioni })

  const api = useMemo(() => {
    const manda = (passo, extra) => {
      const proprieta = { ...extra, passo }
      if ('percentuale' in proprieta) proprieta.percentuale = decina(proprieta.percentuale)
      traccia(nome, proprieta, stato.current.percorso)
    }
    const passo = (p, extra) => {
      const s = stato.current
      if (p === PRIMO[nome]) {
        stato.current = { aperto: true, uscito: false, passi: new Set([p]), percorso: window.location.pathname }
        manda(p, extra)
        return
      }
      if (!s.aperto || s.passi.has(p)) return
      s.passi.add(p)
      manda(p, extra)
    }
    const chiudi = (esito, extra) => {
      const s = stato.current
      if (!s.aperto) return
      s.aperto = false
      // L'abbandono è già partito col background: non si ripete.
      if (s.uscito && esito === ABBANDONO[nome]) return
      manda(esito, extra)
    }
    const esci = () => {
      const s = stato.current
      if (!s.aperto) return
      const o = opz.current || {}
      const esito = o.esitoUscita?.() || ABBANDONO[nome]
      // 🔴 Un esito che NON è l'abbandono (RPE: «Fatto!» premuto) parte anche dopo
      // un background: chi è tornato nell'app e ha salvato ha salvato. Solo
      // l'abbandono si ferma a `uscito`, per non ripeterlo.
      if (esito !== ABBANDONO[nome]) { chiudi(esito, o.extraUscita?.()); return }
      if (s.uscito) return
      s.uscito = true
      manda(esito, o.extraUscita?.())
    }
    // Chiude senza mandare niente: un'azione che non deve contare (assegnare
    // solo a Marco, l'atleta di esempio). Senza, lo smontaggio manderebbe l'abbandono.
    const annulla = () => { stato.current.aperto = false }
    return { passo, chiudi, esci, annulla }
  }, [nome])

  useEffect(() => {
    const suPagehide = () => api.esci()
    window.addEventListener('pagehide', suPagehide)
    let ascolto = null
    let finito = false
    // 🔴 Solo sul NATIVO: sul web `appStateChange` è `visibilitychange`, e ogni
    // cambio di scheda o finestra ridotta diventerebbe un abbandono. Lì bastano
    // `pagehide` e lo smontaggio.
    if (Capacitor.isNativePlatform() && !RESTA_IN_BACKGROUND.includes(nome)) {
      // Sul web il plugin può mancare: un `.catch`, mai un errore (CLAUDE.md §A).
      Promise.resolve()
        .then(() => CapacitorApp.addListener('appStateChange', ({ isActive }) => { if (!isActive) api.esci() }))
        .then((h) => { if (finito) h?.remove?.(); else ascolto = h })
        .catch(() => {})
    }
    return () => {
      finito = true
      window.removeEventListener('pagehide', suPagehide)
      try { ascolto?.remove?.() } catch { /* niente */ }
      api.esci()
    }
  }, [api, nome])

  return useMemo(() => ({ passo: api.passo, chiudi: api.chiudi, annulla: api.annulla }), [api])
}

/**
 * `foglio_chiuso_subito` (spec §5.3): un foglio chiuso — o smontato — entro 2 s
 * senza averci fatto niente. Torna `fatto()`, da chiamare quando il foglio fa la
 * sua cosa (sceglie un blocco, salva, assegna): chiudersi DOPO non è attrito.
 * `foglio` è un nome dell'elenco chiuso FOGLI di `src/lib/statisticheUso.js`.
 */
export function useFoglioSubito(foglio, aperto) {
  const fatto = useRef(false)
  useEffect(() => {
    if (!aperto) return undefined
    const alle = Date.now()
    fatto.current = false
    return () => {
      if (!fatto.current && chiusoSubito(alle, Date.now())) traccia('foglio_chiuso_subito', { foglio })
    }
  }, [aperto, foglio])
  return useCallback(() => { fatto.current = true }, [])
}
