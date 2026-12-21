// TimerChallenge.jsx — il cronometro della PUSHFIT CHALLENGE sul telefono, e
// lo stesso come telecomando quando la TV è collegata (spec
// docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md, «Il timer
// challenge» e «TV e telecomando»).
//
// Due pezzi:
// - `TimerChallenge`: solo il cronometro. Preparazione di 5 s (dal 15/12/2026; erano 10) con i beep di
//   sempre, poi un tempo che SALE, una stazione per volta con «Avanti»;
//   nell'ultima tutto lo schermo è STOP, ma solo dopo ARMO_STOP_MS
//   dall'inizio della stazione (contro il tocco involontario). Niente pausa.
// - `SessioneChallenge` (default, la carica WorkoutDetail in modo pigro): il
//   cronometro, poi la schermata finale; tiene lo schermo acceso e manda lo
//   stato alla TV nel `timer_state` di sempre, campo `challenge` (una TV
//   vecchia ignora il campo e resta sulla locandina). Il canale sta in
//   useCanaleTV.js: dopo lo STOP, uscendo, la TV resta sul tempo.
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
import {
  STAZIONI_CHALLENGE, cronoNuovo, cronoParti, cronoAvanti, cronoStop, cronoTrascorso,
  stopArmato, avantiPermesso, formatTempoChallenge, quantoStazione,
  COLORE_PIU_VELOCE, coloriParziali, lampoVeloce,
} from '../../lib/challenge'
import { leggiParzialiPrimo, leggiMioRecord } from '../../lib/challengeDb'
import { beepCorto } from '../../lib/avanzaTimer'
import { beepURI, audioBeep } from '../../lib/beepWav'
import { suonaSopraLaMusica, ripristinaSessioneAudio } from '../../lib/sessioneAudio'
import { battito, vibraPresa, vibraScelta, vibraSuccesso } from '../../lib/aptica'
import { CustomConfirm } from '../CustomModals'
import LogoChallenge from '../LogoChallenge'
import FineChallenge from './FineChallenge'
import { useCanaleTV } from './useCanaleTV'

// Il conto alla rovescia dopo «Via»: 5 secondi (committente, 15/12/2026; erano 10).
const PREPARAZIONE_MS = 5_000
const ULTIMA = 3

// ── I beep ──────────────────────────────────────────────────────────────────
// Gli stessi tre del timer guidato (src/lib/beepWav.js) in un <audio>, sopra
// la musica dell'atleta (src/lib/sessioneAudio.js).
function useBeep() {
  const suoni = useRef({})
  const sbloccati = useRef(false)
  useEffect(() => {
    suonaSopraLaMusica()
    const url = { corto: beepURI(600, 200), lungo: beepURI(1200, 1000), finale: beepURI(1200, 1500) }
    suoni.current = Object.fromEntries(Object.entries(url).map(([k, u]) => [k, audioBeep(u)]))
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
// `primo`: i parziali del primo in classifica (o null). Una stazione chiusa più
// veloce della sua diventa FUCSIA, qui e sulla TV (15/12/2026).
// `record`: i parziali del mio tentativo migliore (o null): se no fucsia, la
// stazione è VERDE se lo batte, GIALLA se no (`coloriParziali`).
export function TimerChallenge({ sesso, onStato, onFine, onAnnulla, telecomando = false, primo = null, record = null }) {
  const stazioni = STAZIONI_CHALLENGE[sesso] || STAZIONI_CHALLENGE.uomo
  // 'pronto' → 'prep' (5 s) → 'corsa' → 'ferma' (STOP dato)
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
    // Ogni 25 ms: il tempo mostra i centesimi.
    const id = setInterval(tick, 25)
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
      ...(primo ? { primo } : {}),
      ...(record ? { record } : {}),
      ...(restantePrep != null ? { preparazione: restantePrep } : {}),
    })
  }, [fase, crono, secondo, restantePrep, sesso, primo, record])

  const via = () => {
    sblocca()
    vibraScelta()
    setInizioPrep(Date.now())
    setOra(Date.now())
    setFase('prep')
  }
  // Un doppio tocco non salta una stazione: sotto AVANTI_MIN_MS il tocco non vale.
  const avanti = () => {
    const adesso = Date.now()
    if (!avantiPermesso(crono, adesso)) return
    vibraScelta()
    // Ricontrollato sullo stato vero: due tocchi nello stesso giro di React.
    setCrono(c => (avantiPermesso(c, adesso) ? cronoAvanti(c, adesso) : c))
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
  const colori = coloriParziali(crono.parziali, primo, record)
  const lampo = fase === 'corsa' ? lampoVeloce(crono.parziali, primo, trascorso) : null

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

          {/* Il tempo sta fermo al centro (review UX del 20/12/2026): il lampo e
              l'avviso dell'ultima stazione gli stanno SOTTO, fuori dal flusso, e
              parziali e barra in fondo hanno un'altezza fissa. Prima ogni cosa
              che compariva lo faceva salire e scendere mentre lo si guardava. */}
          <div className="flex-1 flex flex-col items-center justify-center">
           <div className="relative">
            <p aria-label="Tempo" className="text-[min(84px,20vw)] font-black tracking-tighter leading-none tabular-nums">{formatTempoChallenge(trascorso)}</p>
            <div className="absolute top-full left-1/2 -translate-x-1/2 w-max max-w-[90vw] flex flex-col items-center">
            {/* La stazione appena chiusa, se batte il primo: fucsia per qualche secondo.
                Anche nell'ultima (il Rowing prima delle Wall Balls), ma lì sparisce appena
                lo STOP si arma e lo schermo diventa giallo (committente, 15/12/2026). */}
            {lampo != null && !armato && (
              <p role="status" aria-label="Più veloce del primo" style={{ color: COLORE_PIU_VELOCE }}
                className="mt-5 flex flex-col items-center gap-1 lampo-veloce">
                <span className="text-[13px] font-black uppercase tracking-[.16em]">Più veloce del primo</span>
                <span className="text-[30px] font-black tabular-nums leading-none">{stazioni[lampo].nome} {formatTempoChallenge(crono.parziali[lampo])}</span>
              </p>
            )}
            {ultima && (
              <p className={`mt-6 text-[17px] font-bold ${armato ? 'text-black' : 'text-gray-400'}`}>
                {armato ? 'Tocca ovunque per fermare il tempo' : 'Lo STOP si attiva fra un attimo'}
              </p>
            )}
            </div>
           </div>
          </div>

          {/* Il posto dei parziali c'è sempre, alto quanto tutti quelli possibili. */}
          <div className={`w-full max-w-sm mb-4 ${ultima ? 'invisible' : ''}`}
            style={{ minHeight: `${(stazioni.length - 1) * 21 + (stazioni.length - 2) * 6}px` }}>
          {crono.parziali.length > 0 && !ultima && (
            <ol className="w-full flex flex-col gap-1.5" aria-label="Parziali">
              {crono.parziali.map((p, i) => (
                <li key={i} className="flex justify-between text-[14px] font-semibold text-gray-400">
                  <span>{stazioni[i].nome}</span>
                  <span className={`tabular-nums ${colori[i] ? 'font-black' : 'text-gray-200'}`}
                    style={colori[i] ? { color: colori[i] } : undefined}>{formatTempoChallenge(p)}</span>
                </li>
              ))}
            </ol>
          )}
          </div>
        </div>
      )}

      {/* In fondo, sempre alta uguale: «Avanti», e all'ultima stazione lo STOP
          al suo posto (il tocco passa al bottone che copre lo schermo). */}
      {inCorsa && ultima && (
        <div className="relative z-10 pointer-events-none px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
          <div className="h-24 flex items-center justify-center">
            {armato && <p className="text-[96px] font-black leading-none tracking-tight text-black">STOP</p>}
          </div>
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
      <p className="mt-6 text-[14px] text-gray-400 max-w-xs">Dopo «Via» hai 5 secondi per metterti in posizione. Nell'ultima stazione tutto lo schermo ferma il tempo.</p>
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
 * La challenge aperta dalla scheda: `sesso` del workout, `athleteWorkoutId`
 * dove salvare, `utenteId` chi lo fa (per la coda), `tvCode` se la TV è collegata. `onSalvato()`: il tempo è nel
 * database (la RPC segna anche l'allenamento come fatto) o in coda sul
 * telefono: in tutti e due i casi il tentativo è fatto. `onChiudi()`: torna alla
 * scheda. `onClassifica()`: dalla fine, alla classifica (/challenge).
 * `schedaId`: il workout della scheda, per il telecomando di dopo (fineChallengeTV.js).
 */
export default function SessioneChallenge({ sesso, athleteWorkoutId, workoutId = null, per = null, utenteId, tvCode = null, schedaId = null, onChiudi, onSalvato, onClassifica }) {
  const [fine, setFine] = useState(null)
  // Il mio record, per il verde e il giallo: non per una prova condotta (è di un ospite).
  const [record, setRecord] = useState(null)
  useEffect(() => {
    if (per || !utenteId) return
    let vivo = true
    leggiMioRecord({ sesso, utenteId }).then(r => { if (vivo) setRecord(r) }).catch(() => {})
    return () => { vivo = false }
  }, [sesso, utenteId, per])
  // I parziali del primo in classifica, per il fucsia: letti una volta, senza aspettarli.
  const [primo, setPrimo] = useState(null)
  useEffect(() => {
    let vivo = true
    leggiParzialiPrimo(sesso).then(p => { if (vivo) setPrimo(p) }).catch(() => {})
    return () => { vivo = false }
  }, [sesso])
  const invia = useCanaleTV(tvCode)
  useSchermoAcceso()
  if (fine) {
    return (
      <FineChallenge tempoMs={fine.tempoMs} parziali={fine.parziali} sesso={sesso} athleteWorkoutId={athleteWorkoutId}
        workoutId={workoutId} per={per} tv={!!tvCode} schedaId={schedaId} primo={primo} record={record} utenteId={utenteId} onStato={invia} onSalvato={onSalvato} onChiudi={onChiudi} onClassifica={onClassifica} />
    )
  }
  return <TimerChallenge sesso={sesso} telecomando={!!tvCode} primo={primo} record={record} onStato={invia} onFine={setFine} onAnnulla={onChiudi} />
}
