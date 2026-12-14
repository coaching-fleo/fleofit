// TimerChallenge.jsx — il cronometro della PUSHFIT CHALLENGE sul telefono, e
// lo stesso come telecomando quando la TV è collegata (spec
// docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md, «Il timer
// challenge» e «TV e telecomando»).
//
// Due pezzi:
// - `TimerChallenge`: solo il cronometro. Preparazione di 10 s con i beep di
//   sempre, poi un tempo che SALE, una stazione per volta con «Avanti»;
//   nell'ultima tutto lo schermo è STOP, ma solo dopo ARMO_STOP_MS
//   dall'inizio della stazione (contro il tocco involontario). Niente pausa.
// - `SessioneChallenge` (default, la carica WorkoutDetail in modo pigro): il
//   cronometro, poi la schermata finale; tiene lo schermo acceso e manda lo
//   stato alla TV nel `timer_state` di sempre, campo `challenge` (una TV
//   vecchia ignora il campo e resta sulla locandina).
//
// 🔴 Il tempo viene SEMPRE da Date.now() (src/lib/challenge.js): i tick
// servono solo a ridisegnare. Col telefono bloccato i tick si fermano e il
// tempo no. Per lo stesso motivo nessun calcolo si appoggia a `ora` (lo
// state del tick) quando conta: STOP e «Avanti» leggono Date.now() al tocco.
//
// ⚠️ Niente Live Activity per la challenge: quella del timer guidato conta
// alla rovescia sui passi della sequenza, e un cronometro che sale con le
// stazioni a mano non ci sta senza toccare il plugin nativo. Col telefono
// bloccato il tempo resta giusto lo stesso.

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Capacitor } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'
import { MonitorUp, X } from 'lucide-react'
import { supabase } from '../../supabaseClient'
import {
  STAZIONI_CHALLENGE, cronoNuovo, cronoParti, cronoAvanti, cronoStop, cronoTrascorso,
  stopArmato, formatTempoChallenge, quantoStazione,
} from '../../lib/challenge'
import { beepCorto } from '../../lib/avanzaTimer'
import { suonaSopraLaMusica, ripristinaSessioneAudio } from '../../lib/sessioneAudio'
import { battito, vibraPresa, vibraScelta, vibraSuccesso } from '../../lib/aptica'
import { CustomConfirm } from '../CustomModals'
import LogoChallenge from '../LogoChallenge'
import FineChallenge from './FineChallenge'

const PREPARAZIONE_MS = 10_000
const ULTIMA = 3

// ── I beep ──────────────────────────────────────────────────────────────────
// Gli stessi tre del timer guidato (WorkoutDetail): un WAV sinusoidale in un
// <audio>, sopra la musica dell'atleta (src/lib/sessioneAudio.js).
function beepWav(freq, durataMs) {
  try {
    const campioni = Math.floor(44100 * (durataMs / 1000))
    const buffer = new ArrayBuffer(44 + campioni * 2)
    const v = new DataView(buffer)
    const scrivi = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }
    scrivi(0, 'RIFF'); v.setUint32(4, 36 + campioni * 2, true); scrivi(8, 'WAVE'); scrivi(12, 'fmt ')
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
    v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
    scrivi(36, 'data'); v.setUint32(40, campioni * 2, true)
    for (let i = 0; i < campioni; i++) {
      const inviluppo = i < 1000 ? i / 1000 : i > campioni - 1000 ? (campioni - i) / 1000 : 1
      v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * freq * (i / 44100)) * 32767 * inviluppo, true)
    }
    return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
  } catch {
    return null
  }
}

function useBeep() {
  const suoni = useRef({})
  const sbloccati = useRef(false)
  useEffect(() => {
    suonaSopraLaMusica()
    const url = { corto: beepWav(600, 200), lungo: beepWav(1200, 1000), finale: beepWav(1200, 1500) }
    suoni.current = Object.fromEntries(Object.entries(url).map(([k, u]) => [k, u ? new Audio(u) : null]))
    return () => {
      ripristinaSessioneAudio()
      // Più tardi: allo STOP il beep finale suona mentre il cronometro lascia il posto alla fine.
      setTimeout(() => Object.values(url).forEach(u => { try { if (u) URL.revokeObjectURL(u) } catch { /* niente */ } }), 3000)
    }
  }, [])
  // Al primo tocco («Via»): iOS suona solo ciò che un tocco ha avviato.
  const sblocca = useCallback(() => {
    if (sbloccati.current) return
    sbloccati.current = true
    Object.values(suoni.current).forEach(a => {
      if (!a) return
      a.volume = 0
      Promise.resolve(a.play()).then(() => { a.pause(); a.currentTime = 0; a.volume = 1 }).catch(() => {})
    })
  }, [])
  const suona = useCallback((tipo) => {
    const a = suoni.current[tipo]
    if (!a) return
    try { a.currentTime = 0; Promise.resolve(a.play()).catch(() => {}) } catch { /* beep: non blocca niente */ }
  }, [])
  return { sblocca, suona }
}

// ── Il cronometro ───────────────────────────────────────────────────────────

/**
 * `onStato(stato)`: per la TV, a ogni cambio e una volta al secondo in corsa:
 * `{ fase: 'pronto'|'corsa', stazione, trascorsoMs, parziali, sesso, preparazione? }`.
 * `onFine({ tempoMs, parziali })`: allo STOP, una volta sola.
 * `onAnnulla()`: dopo la conferma; nessun tempo salvato.
 * `telecomando`: la TV è collegata (solo la pillola in alto).
 */
export function TimerChallenge({ sesso, onStato, onFine, onAnnulla, telecomando = false }) {
  const stazioni = STAZIONI_CHALLENGE[sesso] || STAZIONI_CHALLENGE.uomo
  // 'pronto' → 'prep' (10 s) → 'corsa' → 'ferma' (STOP dato)
  const [fase, setFase] = useState('pronto')
  const [inizioPrep, setInizioPrep] = useState(null)
  const [crono, setCrono] = useState(cronoNuovo)
  const [ora, setOra] = useState(() => Date.now())
  const [conferma, setConferma] = useState(null)
  const fermato = useRef(false)
  const { sblocca, suona } = useBeep()

  // Il tick: solo per ridisegnare (e per accorgersi che la preparazione è finita).
  useEffect(() => {
    if (fase !== 'prep' && fase !== 'corsa') return
    const finePrep = inizioPrep + PREPARAZIONE_MS
    let restantePrima = Math.ceil((finePrep - Date.now()) / 1000)
    const tick = () => {
      const adesso = Date.now()
      if (fase === 'prep') {
        if (adesso >= finePrep) {
          // Il via è all'ora prevista, non al tick che se ne accorge.
          setCrono(c => cronoParti(c, finePrep))
          setFase('corsa')
          suona('lungo')
          vibraPresa()
        } else {
          const restante = Math.ceil((finePrep - adesso) / 1000)
          // Un beep per secondo, come il timer guidato; dopo un salto (telefono
          // bloccato) niente raffica.
          if (restantePrima - restante === 1 && beepCorto({ id: 'prep' }, restante)) { suona('corto'); battito() }
          restantePrima = restante
        }
      }
      setOra(adesso)
    }
    const id = setInterval(tick, 100)
    const sveglia = () => { if (!document.hidden) tick() }
    document.addEventListener('visibilitychange', sveglia)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', sveglia) }
  }, [fase, inizioPrep, suona])

  const restantePrep = fase === 'prep' ? Math.max(1, Math.ceil((inizioPrep + PREPARAZIONE_MS - ora) / 1000)) : null
  const trascorso = fase === 'corsa' || fase === 'ferma' ? cronoTrascorso(crono, ora) : 0
  const secondo = fase === 'corsa' ? Math.floor(trascorso / 1000) : null

  // Alla TV: a ogni cambio di fase, stazione o secondo.
  const onStatoRef = useRef(onStato)
  useEffect(() => { onStatoRef.current = onStato })
  useEffect(() => {
    if (fase === 'ferma') return
    onStatoRef.current?.({
      fase: fase === 'corsa' ? 'corsa' : 'pronto',
      stazione: crono.stazione,
      trascorsoMs: fase === 'corsa' ? cronoTrascorso(crono, Date.now()) : 0,
      parziali: crono.parziali,
      sesso,
      ...(restantePrep != null ? { preparazione: restantePrep } : {}),
    })
  }, [fase, crono, secondo, restantePrep, sesso])

  const via = () => {
    sblocca()
    vibraScelta()
    setInizioPrep(Date.now())
    setOra(Date.now())
    setFase('prep')
  }
  const avanti = () => {
    vibraScelta()
    const adesso = Date.now()
    setCrono(c => cronoAvanti(c, adesso))
    setOra(adesso)
  }
  const stop = () => {
    const adesso = Date.now()
    if (fermato.current || !stopArmato(crono, adesso)) return
    fermato.current = true
    const finito = cronoStop(crono, adesso)
    setCrono(finito)
    setOra(adesso)
    setFase('ferma')
    vibraSuccesso()
    suona('finale')
    onFine?.({ tempoMs: cronoTrascorso(finito, adesso), parziali: finito.parziali })
  }
  const chiediAnnulla = () => setConferma({
    title: 'Annullare la challenge?',
    message: 'Il tempo non si salva. Potrai rifarla quando vuoi.',
    cancelLabel: 'Continua',
    confirmLabel: 'Annulla la challenge',
    onConfirm: () => onAnnulla?.(),
  })

  const inCorsa = fase === 'corsa' || fase === 'ferma'
  const ultima = inCorsa && crono.stazione === ULTIMA
  const armato = ultima && (fase === 'ferma' || stopArmato(crono, ora))
  const stazione = stazioni[crono.stazione]

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="PUSHFIT CHALLENGE"
      className={`fixed inset-0 z-[200] flex flex-col text-white transition-colors duration-300 ${armato ? 'bg-brand' : 'bg-[#0B0B0B]'}`}>

      {/* Ultima stazione: TUTTO lo schermo è lo STOP. Prima dell'armo il tocco non fa niente. */}
      {ultima && (
        <button type="button" aria-label="Ferma il tempo" aria-disabled={!armato} onClick={stop}
          className="absolute inset-0 z-0 w-full h-full cursor-pointer" />
      )}

      <div className="relative z-10 pointer-events-none flex items-center justify-between gap-3 px-5 pt-[calc(var(--margine-alto)+.75rem)]">
        {!armato ? (
          <button type="button" aria-label="Annulla la challenge" onClick={chiediAnnulla}
            className="pointer-events-auto w-11 h-11 rounded-full bg-white/[.07] border border-white/[.12] flex items-center justify-center text-gray-300">
            <X size={22} />
          </button>
        ) : <span className="w-11 h-11" />}
        {telecomando && (
          <span className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[12px] font-bold ${armato ? 'bg-black/15 text-black' : 'bg-white/[.07] text-gray-200'}`}>
            <MonitorUp size={14} aria-hidden="true" /> Telecomando TV
          </span>
        )}
        <span className="w-11 h-11" />
      </div>

      {fase === 'pronto' && <Pronto stazioni={stazioni} sesso={sesso} onVia={via} />}

      {fase === 'prep' && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-6 px-6 text-center">
          <p className="text-[13px] font-bold uppercase tracking-[.14em] text-muted">Si parte</p>
          <p aria-label="Si parte fra" className="text-[180px] font-black leading-none tabular-nums text-brand">{restantePrep}</p>
          <p className="text-[18px] font-bold text-gray-300">Prima stazione: <span className="text-white">{stazioni[0].nome}</span></p>
        </div>
      )}

      {inCorsa && (
        <div className={`relative z-10 pointer-events-none flex-1 min-h-0 flex flex-col items-center px-6 text-center ${armato ? 'text-black' : ''}`}>
          <p className={`mt-4 text-[13px] font-bold uppercase tracking-[.14em] ${armato ? 'text-black/60' : 'text-muted'}`}>
            Stazione {crono.stazione + 1} di {stazioni.length}
          </p>
          <h2 className="mt-2 text-[44px] font-black uppercase tracking-tight leading-none">{stazione.nome}</h2>
          <p className={`mt-2 text-[22px] font-bold ${armato ? 'text-black/70' : 'text-brand'}`}>{quantoStazione(stazione)}</p>

          <div className="flex-1 flex flex-col items-center justify-center">
            <p aria-label="Tempo" className="text-[84px] font-black tracking-tighter leading-none tabular-nums">{formatTempoChallenge(trascorso)}</p>
            {ultima && (
              <p className={`mt-6 text-[17px] font-bold ${armato ? 'text-black' : 'text-gray-400'}`}>
                {armato ? 'Tocca ovunque per fermare il tempo' : 'Lo STOP si attiva fra un attimo'}
              </p>
            )}
          </div>

          {crono.parziali.length > 0 && !ultima && (
            <ol className="w-full max-w-sm flex flex-col gap-1.5 mb-4" aria-label="Parziali">
              {crono.parziali.map((p, i) => (
                <li key={i} className="flex justify-between text-[14px] font-semibold text-gray-400">
                  <span>{stazioni[i].nome}</span><span className="tabular-nums text-gray-200">{formatTempoChallenge(p)}</span>
                </li>
              ))}
            </ol>
          )}
          {armato && <p className="mb-[calc(env(safe-area-inset-bottom)+3rem)] text-[96px] font-black leading-none tracking-tight">STOP</p>}
        </div>
      )}

      {inCorsa && !ultima && (
        <div className="relative z-10 px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
          <button type="button" onClick={avanti}
            className="w-full h-24 rounded-3xl bg-brand text-black flex flex-col items-center justify-center active:scale-[.98] transition-transform">
            <span className="text-[30px] font-black leading-none">Avanti</span>
            <span className="mt-1 text-[14px] font-bold text-black/65">Poi: {stazioni[crono.stazione + 1].nome}</span>
          </button>
        </div>
      )}

      <div className="relative z-[160]"><CustomConfirm info={conferma} onClose={() => setConferma(null)} /></div>
    </div>,
    document.body,
  )
}

/** Prima del via: il logo, le quattro stazioni coi pesi, «Via». */
function Pronto({ stazioni, sesso, onVia }) {
  return (
    <div className="relative z-10 flex-1 min-h-0 flex flex-col items-center px-6 text-center overflow-y-auto">
      <div className="mt-4 flex justify-center"><LogoChallenge altezza={30} /></div>
      <p className="mt-3 text-[13px] font-bold uppercase tracking-[.14em] text-muted">{sesso === 'donna' ? 'Donne' : 'Uomini'}</p>
      <ol className="mt-6 w-full max-w-sm flex flex-col gap-2.5">
        {stazioni.map((s, i) => (
          <li key={s.nome} className="flex items-center gap-4 rounded-2xl bg-white/[.04] border border-white/[.07] px-4 py-3.5 text-left">
            <span className="w-6 text-[22px] font-extralight text-brand tabular-nums">{i + 1}</span>
            <span className="flex-1 text-[17px] font-bold">{s.nome}</span>
            <span className="text-[15px] font-semibold text-gray-300">{quantoStazione(s)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-[14px] text-gray-400 max-w-xs">Dopo «Via» hai 10 secondi per metterti in posizione. Nell'ultima stazione tutto lo schermo ferma il tempo.</p>
      <div className="flex-1" />
      <button type="button" onClick={onVia}
        className="w-full max-w-sm h-20 mb-[calc(env(safe-area-inset-bottom)+1.5rem)] mt-6 rounded-3xl bg-brand text-black text-[30px] font-black active:scale-[.98] transition-transform">
        Via
      </button>
    </div>
  )
}

// ── La sessione: cronometro, poi la schermata finale ────────────────────────

/** Lo schermo resta acceso finché la challenge è aperta (come il timer guidato). */
function useSchermoAcceso() {
  useEffect(() => {
    let wakeLock = null
    let spento = false
    if (Capacitor.isNativePlatform()) {
      KeepAwake.keepAwake().catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      navigator.wakeLock.request('screen')
        .then(l => { if (spento) l.release().catch(() => {}); else wakeLock = l })
        .catch(() => { /* senza, lo schermo si spegne: non blocca niente */ })
    }
    return () => {
      spento = true
      if (Capacitor.isNativePlatform()) KeepAwake.allowSleep().catch(() => {})
      else if (wakeLock) wakeLock.release().catch(() => {})
    }
  }, [])
}

/**
 * Il canale della TV collegata: lo stesso `tv_<codice>` e lo stesso evento
 * `timer_state` del timer guidato, col campo `challenge`. Alla chiusura
 * `timer_close`, e la TV torna alla locandina. Restituisce `invia(stato)`:
 * l'ultimo stato si ricorda e parte appena il canale è aperto.
 */
function useCanaleTV(tvCode) {
  const manda = useRef(null)
  const ultimo = useRef(null)
  useEffect(() => {
    if (!tvCode) return
    let unito = false
    const canale = supabase.channel(`tv_${tvCode}`, { config: { broadcast: { ack: false } } })
    const invia = (event, payload) => {
      try { Promise.resolve(canale.send({ type: 'broadcast', event, payload })).catch(() => {}) } catch { /* la TV è un di più */ }
    }
    canale.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return
      unito = true
      if (ultimo.current) invia('timer_state', { challenge: ultimo.current })
    })
    manda.current = (stato) => { if (unito) invia('timer_state', { challenge: stato }) }
    return () => {
      if (unito) invia('timer_close', {})
      manda.current = null
      supabase.removeChannel(canale)
    }
  }, [tvCode])
  return useCallback((stato) => {
    ultimo.current = stato
    manda.current?.(stato)
  }, [])
}

/**
 * La challenge aperta dalla scheda: `sesso` del workout, `athleteWorkoutId`
 * dove salvare, `tvCode` se la TV è collegata. `onSalvato()`: il tempo è nel
 * database (la RPC segna anche l'allenamento come fatto). `onChiudi()`.
 */
export default function SessioneChallenge({ sesso, athleteWorkoutId, tvCode = null, onChiudi, onSalvato }) {
  const [fine, setFine] = useState(null)
  const invia = useCanaleTV(tvCode)
  useSchermoAcceso()
  if (fine) {
    return (
      <FineChallenge tempoMs={fine.tempoMs} parziali={fine.parziali} sesso={sesso} athleteWorkoutId={athleteWorkoutId}
        onStato={invia} onSalvato={onSalvato} onChiudi={onChiudi} />
    )
  }
  return <TimerChallenge sesso={sesso} telecomando={!!tvCode} onStato={invia} onFine={setFine} onAnnulla={onChiudi} />
}
