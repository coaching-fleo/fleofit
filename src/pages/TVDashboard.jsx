import { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react'
import { clientTV } from '../supabaseClient'
// Mai `supabase` (quello con la sessione del browser): vedi clientTV.
const db = () => clientTV()
// Solo i campi che la TV mostra: niente atleta, autore o centro (20/12/2026).
// Gli stessi che restituisce `tv_stato` (supabase/schema/tv_privata_2026-12-20.sql).
const COLONNE_WORKOUT_TV = 'id, title, sections, coach_notes'
import { beepURI, audioBeep } from '../lib/beepWav'
import { Capacitor } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'
import { coloreCategoria, BRAND } from '../lib/colori'
import { mmss, riepilogoWorkout } from '../lib/stimaWorkout'
import { minutiGym } from '../lib/gym'
import { bloccoAScaglioni, beepDegliAltri } from '../lib/personeTV'
import QRCode from 'qrcode'
import { contenutoQR } from '../lib/codiceTV'
import { leggiCodiceTV, leggiSegretoTV, ricordaCodiceTV, dimenticaCodiceTV } from '../lib/codiceTVSalvato'
import { apriSessioneTV, statoSessioneTV, chiudiSessioneTV, nuovoSegretoTV, codiceTVCasuale, OGNI_MS_STATO_TV } from '../lib/sessioneTV'
import { buildTimerSequence, getNormalizedBlocks, haTimerGuidato } from '../lib/timerSequence'
import { statoTV, beepTV } from '../lib/avanzaTimer'
import { vociLocandina, voceBlocco, statoCarosello, statoTurni, nomeFase, ACCENTO_TEMA } from '../lib/schermoTV'
import useAdattaTesto from '../useAdattaTesto'
import { eChallenge, beepChallengeTV } from '../lib/challenge'
import {
  AttesaTV, CaricamentoTV, ErroreTV, LocandinaTV, InCorsoTV,
} from '../components/TVDashboardUI'

// I tre beep: src/lib/beepWav.js (gli stessi byte di sempre).
let shortBeepURI = null;
let longBeepURI = null;
let longerBeepURI = null;
if (typeof window !== 'undefined') {
  shortBeepURI = beepURI(600, 200);
  longBeepURI = beepURI(1200, 1000);
  longerBeepURI = beepURI(1200, 1500);
}

// La PUSHFIT CHALLENGE ha schermate sue (components/challenge/ChallengeTV.jsx),
// caricate solo quando servono. NON nella TV per i browser vecchi delle Smart TV
// (vite.config.tv-vecchia.ts definisce VITE_TV_VECCHIA): lì il ramo sparisce
// dalla build, e una challenge resta la locandina Hyrox di sempre.
const ChallengeTV = import.meta.env.VITE_TV_VECCHIA ? null : lazy(() => import('../components/challenge/ChallengeTV'))

const getIntensityColor = (val) => {
  const num = parseInt(val, 10);
  if (isNaN(num)) return 'text-muted';
  if (num <= 3) return 'text-green-400';
  if (num <= 6) return 'text-yellow-400';
  if (num <= 8) return 'text-orange-500';
  return 'text-red-500';
}

export default function TVDashboard() {
  const [code, setCode] = useState(null)
  const [qr, setQr] = useState(null)
  const [workout, setWorkout] = useState(null)
  const [status, setStatus] = useState('waiting') // 'waiting', 'loading', 'active'
  const [error, setError] = useState(null)

  // Il QR del codice: si rifà quando il codice cambia; se fallisce resta solo il codice.
  // Senza margine (lo dà la carta bianca di AttesaTV, 4 moduli) e a 400px: il
  // link è sempre un QR da 25 moduli, quindi 16px a modulo, il doppio esatto
  // dei 200px a cui si mostra (TVDashboardQR.test.jsx).
  useEffect(() => {
    if (!code) return
    let attivo = true
    QRCode.toDataURL(contenutoQR(code), { margin: 0, width: 400, color: { dark: '#0b0b0b', light: '#ffffff' } })
      .then(url => { if (attivo) setQr(url) })
      .catch(() => { if (attivo) setQr(null) })
    return () => { attivo = false }
  }, [code])
  const [timerState, setTimerState] = useState(null)
  const [lastTimerState, setLastTimerState] = useState(null)
  
  // Audio Sync System
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const audioUnlockedRef = useRef(false)
  const shortBeepAudio = useRef(null)
  const longBeepAudio = useRef(null)
  const longerBeepAudio = useRef(null)
  const prevTimerStateRef = useRef(null)
  const containerRef = useRef(null)

  // MANTIENI LO SCHERMO ACCESO SULLA TV
  useEffect(() => {
    let wakeLock = null;
    const keepScreenAwake = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          await KeepAwake.keepAwake();
        } catch { /* KeepAwake: se non riesce lo schermo si spegne, non è un errore bloccante */ }
      } else if ('wakeLock' in navigator) {
        try {
          wakeLock = await navigator.wakeLock.request('screen');
        } catch { /* Wake Lock API: se non riesce lo schermo si spegne, non è un errore bloccante */ }
      }
    };

    const allowScreenSleep = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          await KeepAwake.allowSleep();
        } catch { /* KeepAwake.allowSleep: se non riesce lo schermo si spegne, non è un errore bloccante */ }
      } else if (wakeLock !== null) {
        try {
          await wakeLock.release();
          wakeLock = null;
        } catch { /* rilascio del wake lock: se non riesce lo schermo si spegne, non è un errore bloccante */ }
      }
    };

    keepScreenAwake();
    return () => { allowScreenSleep(); };
  }, []);

  const unlockAudio = useCallback(() => {
    if (!audioUnlockedRef.current) {
       audioUnlockedRef.current = true;
       setAudioUnlocked(true);
       [shortBeepAudio.current, longBeepAudio.current, longerBeepAudio.current].forEach(a => {
          if (a) {
            a.volume = 0;
            const p = a.play();
            if (p !== undefined) {
              p.then(() => {
                a.pause();
                a.currentTime = 0;
                a.volume = 1;
              }).catch(()=>{});
            }
          }
        });
    }
  }, []);

  useEffect(() => {
    shortBeepAudio.current = audioBeep(shortBeepURI);
    longBeepAudio.current = audioBeep(longBeepURI);
    longerBeepAudio.current = audioBeep(longerBeepURI);

    const handleFirstInteraction = () => {
      unlockAudio();
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
    
    window.addEventListener('click', handleFirstInteraction);
    window.addEventListener('keydown', handleFirstInteraction);
    
    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    }
  }, [unlockAudio]);

  const playBeep = useCallback((freq, duration) => {
    try {
      let audio;
      if (duration <= 0.2) audio = shortBeepAudio.current;
      else if (duration <= 1.0) audio = longBeepAudio.current;
      else audio = longerBeepAudio.current;

      if (audio) {
        audio.currentTime = 0;
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {});
        }
      }
    } catch { /* beep: WebAudio resta bloccato finché non c'è stato un tocco */ }
  }, []);

  // La TV conta da sola fra un messaggio del telefono e l'altro: col telefono
  // bloccato i messaggi smettono di arrivare, e fino al 29/10/2026 il timer qui
  // si fermava sull'ultimo numero (src/lib/avanzaTimer.js).
  // Le pause dopo il Cash In e prima del Cash Out (26/11/2026) solo se il
  // telefono dice di averle: un'app vecchia sugli Store non le ha, e con la
  // sequenza diversa la TV non saprebbe più andare avanti da sola.
  const pauseDalTelefono = timerState?.pause === true
  // Lo stesso per i 5 secondi di preparazione dopo la pausa (02/12/2026).
  const viaDalTelefono = timerState?.via === true
  const sequenza = useMemo(
    () => (workout ? buildTimerSequence(workout, { pause: pauseDalTelefono, via: viaDalTelefono }) : []),
    [workout, pauseDalTelefono, viaDalTelefono],
  )
  // I blocchi, per i beep dei turni di blocco (src/lib/personeTV.js, `beepDegliAltri`).
  const blocchiDelWorkout = useMemo(() => (workout ? getNormalizedBlocks(workout) : []), [workout])
  const [adesso, setAdesso] = useState(() => Date.now())
  useEffect(() => {
    if (!timerState?.isRunning) return
    const id = setInterval(() => setAdesso(Date.now()), 250)
    return () => clearInterval(id)
  }, [timerState])
  const statoMostrato = useMemo(
    () => statoTV(timerState, sequenza, Math.max(adesso, timerState?.ricevuto ?? 0)),
    [timerState, sequenza, adesso],
  )

  useEffect(() => {
    if (audioUnlocked) {
      const prima = prevTimerStateRef.current
      // Nei turni di blocco (16/12/2026) suonano anche i cambi di chi fa un
      // altro blocco: il minuto dell'EMOM mentre il timer fa l'AMRAP.
      const beep = beepTV(prima, statoMostrato) || (prima && statoMostrato?.isRunning
        && prima.currentIdx === statoMostrato.currentIdx && prima.timeLeft - statoMostrato.timeLeft === 1
        ? beepDegliAltri({ blocks: blocchiDelWorkout, sequenza, persone: statoMostrato.persone, stepId: statoMostrato.step?.id, restante: statoMostrato.timeLeft })
        : null);
      if (beep === 'corto') playBeep(600, 0.2);
      else if (beep === 'lungo') playBeep(1200, 1.0);
      else if (beep === 'finale') playBeep(1200, 1.5);
    }
    prevTimerStateRef.current = statoMostrato;
  }, [statoMostrato, audioUnlocked, playBeep, sequenza, blocchiDelWorkout]);

  // La PUSHFIT CHALLENGE ha un suo stato (il campo `challenge` del timer_state),
  // che il beep qui sopra non vede: gli stessi tre beep del telefono, dalla
  // preparazione, dal via e dalla fine (src/lib/challenge.js, 14/12/2026).
  const statoChallenge = timerState?.challenge ?? null
  const prevChallengeRef = useRef(null)
  useEffect(() => {
    if (audioUnlocked) {
      const beep = beepChallengeTV(prevChallengeRef.current, statoChallenge);
      if (beep === 'corto') playBeep(600, 0.2);
      else if (beep === 'lungo') playBeep(1200, 1.0);
      else if (beep === 'finale') playBeep(1200, 1.5);
    }
    prevChallengeRef.current = statoChallenge;
  }, [statoChallenge, audioUnlocked, playBeep]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.focus();
    }
  }, [status]);

  useEffect(() => {
    if (statoMostrato) {
      setLastTimerState(statoMostrato)
    }
  }, [statoMostrato])

  useEffect(() => {
    const updateScale = () => {
      const container = document.getElementById('tv-canvas-container');
      const inner = document.getElementById('tv-inner-content');
      if (container && inner) {
        // Solo orizzontale dal 26/11/2026: la TV ruotata avrà un disegno suo.
        const screenW = window.innerWidth;
        const screenH = window.innerHeight;
        const requiredVisualHeight = Math.max(1080, inner.scrollHeight);
        const finalScale = Math.min(screenW / 1920, screenH / requiredVisualHeight);
        container.style.transform = `scale(${finalScale})`;
      }
    };
    updateScale();

    const resizeObserver = new ResizeObserver(() => {
      updateScale();
    });
    const inner = document.getElementById('tv-inner-content');
    if (inner) resizeObserver.observe(inner);

    window.addEventListener('resize', updateScale);
    
    let channel;
    // Il codice di QUESTA esecuzione: lo state `code` qui dentro resta quello
    // della prima esecuzione (null), e la riga non si cancellava mai (04/11/2026).
    let codice = null
    let spenta = false
    // Con le funzioni di `tv_privata_2026-12-20.sql` (src/lib/sessioneTV.js):
    // il segreto di questa TV e il giro che chiede cosa c'è in onda.
    let segreto = null
    let giro = null
    let inOnda = null

    const inAttesa = () => {
      inOnda = null
      setStatus('waiting')
      setWorkout(null)
      setError(null)
      setTimerState(null)
    }

    // Il workout arrivato da `tv_stato`: cambia lo schermo solo se è un altro.
    const mostra = (w) => {
      if (!w) { if (inOnda !== null) inAttesa(); return }
      if (w.id === inOnda) return
      inOnda = w.id
      setWorkout(w)
      setStatus('active')
      setError(null)
    }

    const aggiorna = async () => {
      const stato = await statoSessioneTV(db(), codice, segreto)
      if (spenta || !stato) return
      if (!stato.esiste) {
        // La sessione non c'è più (cancellata, o ripresa dopo ore): la si riapre
        // con lo stesso codice, che il telefono col timer sta ancora usando.
        if (await apriSessioneTV(db(), codice, segreto) !== 'aperta') {
          if (!spenta) setError("Sessione scaduta. Ricarica la pagina.")
          return
        }
        if (inOnda !== null && !spenta) inAttesa()
        return
      }
      mostra(stato.workout)
    }

    // Il canale `tv_<codice>`: lo stato del timer dal telefono. Con le funzioni
    // nuove niente tempo reale su `tv_sessions`: lo sostituisce `aggiorna`.
    const apriCanale = (nuovoCodice, conTabella) => {
      const base = db().channel(`tv_${nuovoCodice}`, {
        config: { broadcast: { ack: false } }
      })
      let c = base
      if (conTabella) {
        c = c.on('postgres_changes', { event: '*', schema: 'public', table: 'tv_sessions', filter: `code=eq.${nuovoCodice}` }, async (payload) => {
          if (payload.eventType === 'DELETE') {
            inAttesa()
            return
          }

          const newWorkoutId = payload.new?.workout_id
          if (newWorkoutId) {
            setStatus('loading')
            const { data: wData } = await db().from('workouts').select(COLONNE_WORKOUT_TV).eq('id', newWorkoutId).maybeSingle()
            if (wData) {
              setWorkout(wData)
              setStatus('active')
              setError(null)
            } else {
              setError("Workout non trovato.")
            }
          } else {
            inAttesa()
          }
        })
      }
      return c
        .on('broadcast', { event: 'timer_state' }, (payload) => {
          // L'ora della TV in cui è arrivato: da lì conta da sola. La challenge
          // misura con performance.now(), che non salta se l'orologio cambia.
          setTimerState({ ...payload.payload, ricevuto: Date.now(), ricevutoPerf: performance.now() })
          // Il timer parte e la TV non ha ancora il workout: lo chiede subito,
          // senza aspettare il prossimo giro.
          if (!conTabella && inOnda === null) aggiorna()
        })
        .on('broadcast', { event: 'timer_close' }, () => {
          setTimerState(null)
        })
        .subscribe((stato) => {
          if (stato !== 'SUBSCRIBED' || spenta) return
          // Appena in ascolto: chiede al telefono lo stato del timer, che
          // altrimenti, in pausa, non arriverebbe finché non cambia qualcosa.
          // `base` e non `channel`: nell'ambiente di prova questa risposta
          // arriva subito, prima che `channel` sia assegnato.
          base.send({ type: 'broadcast', event: 'tv_pronta', payload: {} })?.catch?.(() => {})
        })
    }

    const initTV = async () => {
      // Il codice di prima, se la TV si è solo riaccesa (corrente saltata):
      // il telefono col timer in corso è ancora su quel canale. Se no, uno
      // nuovo a caso di 4 cifre (src/lib/codiceTVSalvato.js).
      const riusato = leggiCodiceTV()
      let newCode = riusato || codiceTVCasuale()
      segreto = (riusato && leggiSegretoTV()) || nuovoSegretoTV()

      // Le funzioni nuove: un codice occupato da un'altra TV accesa se ne
      // prende un altro (al massimo cinque prove).
      let esito = await apriSessioneTV(db(), newCode, segreto)
      for (let i = 0; esito === 'occupata' && i < 5 && !spenta; i++) {
        newCode = codiceTVCasuale()
        esito = await apriSessioneTV(db(), newCode, segreto)
      }

      if (esito !== 'senzaFunzione') {
        codice = newCode
        if (spenta) {
          if (esito === 'aperta') chiudiSessioneTV(db(), newCode, segreto)
          return
        }
        if (esito !== 'aperta') {
          setError("Errore connessione. Ricarica la pagina.")
          return
        }
        setCode(newCode)
        ricordaCodiceTV(newCode, Date.now(), undefined, segreto)
        channel = apriCanale(newCode, false)
        aggiorna()
        giro = setInterval(aggiorna, OGNI_MS_STATO_TV)
        return
      }

      // ── Il percorso di prima: la migrazione non è ancora applicata ──
      segreto = null
      codice = newCode
      setCode(newCode)
      ricordaCodiceTV(newCode)

      // L'upsert scrive solo `code` e `updated_at`: un `workout_id` già nella
      // riga resta, ed è quello che ci serve per riprendere.
      const { error: insertErr } = await db().from('tv_sessions').upsert({
        code: newCode,
        updated_at: new Date().toISOString()
      }, { onConflict: 'code' })

      // Chiusa mentre la riga si scriveva: la si toglie, e niente canale.
      if (spenta) {
        if (!insertErr) db().from('tv_sessions').delete().eq('code', newCode).then()
        return
      }

      if (insertErr) {
        setError("Errore connessione. Ricarica la pagina.")
        return
      }

      // Resta in ascolto degli aggiornamenti in "Tempo Reale" via Supabase
      channel = apriCanale(newCode, true)

      // Riaccesa a workout in corso: la riga tiene ancora il workout.
      if (riusato) {
        const { data: riga } = await db().from('tv_sessions').select('workout_id').eq('code', newCode).maybeSingle()
        if (!spenta && riga?.workout_id) {
          setStatus('loading')
          const { data: wData } = await db().from('workouts').select(COLONNE_WORKOUT_TV).eq('id', riga.workout_id).maybeSingle()
          if (spenta) return
          if (wData) {
            setWorkout(wData)
            setStatus('active')
            setError(null)
          } else {
            setStatus('waiting')
          }
        }
      }
    }

    initTV()

    return () => {
      spenta = true
      if (giro) clearInterval(giro)
      // Chiusa di proposito (non la corrente, che non passa di qui): la
      // prossima volta un codice nuovo.
      dimenticaCodiceTV()
      if (channel) {
        db().removeChannel(channel)
        if (segreto) chiudiSessioneTV(db(), codice, segreto)
        else db().from('tv_sessions').delete().eq('code', codice).then()
      }
      window.removeEventListener('resize', updateScale);
      if (inner) resizeObserver.unobserve(inner);
    }
  }, [])

  // ── Cosa mostrare: la locandina prima del via, il carosello col timer ──
  // Calcolato qui in cima (e non dentro renderContent) perché useAdattaTesto è
  // un hook: va chiamato sempre, anche sullo schermo del codice.
  const schermo = useMemo(() => {
    if (!workout) return null
    const s = workout.sections || {}
    const rawCat = s?.category || (s?.main?.type === 'Running' || s?.steps ? 'Running' : 'Hyrox')
    const isAuto = rawCat === 'Custom' || rawCat === 'Autonomo' || s?.isAutonomous
    const category = rawCat === 'Event' ? 'Event' : (isAuto ? 'Custom' : rawCat)
    const blocks = category === 'Hyrox' ? getNormalizedBlocks(workout) : []
    const voci = vociLocandina({ categoria: category, blocks, sections: s })
    const secondi = category === 'Hyrox' ? riepilogoWorkout(blocks).secondi
      : category === 'Gym' ? minutiGym(s.gym || []) * 60 : 0
    const minuti = Math.round(secondi / 60)
    const durata = secondi <= 0 ? null
      : secondi < 600 ? { etichetta: 'Durata', valore: mmss(secondi) }
      : { etichetta: 'Circa', valore: minuti >= 60 ? `${Math.floor(minuti / 60)} h ${String(minuti % 60).padStart(2, '0')}` : `${minuti} min` }
    return {
      category, blocks, voci, durata,
      conTimer: haTimerGuidato(workout),
      vociBlocchi: blocks.map((b, k) => voceBlocco(b, k)),
      etichetta: category === 'Event' ? 'Gara / Evento'
        : category === 'Custom' ? 'Allenamento libero'
        : category === 'Running' ? 'Allenamento di corsa'
        : category === 'Gym' ? 'Allenamento Gym'
        : 'Allenamento Hyrox',
    }
  }, [workout])

  // «Avviato» non è «timer aperto»: collegando la TV il telefono apre il timer
  // in pausa sulla preparazione, e la locandina deve restare finché non si preme
  // Avvia. Partito = sta andando, o è già andato avanti almeno di un secondo.
  const avviato = !!schermo?.conTimer && !!timerState && (
    timerState.isRunning || timerState.currentIdx > 0 || timerState.timeLeft < (timerState.step?.duration ?? 0))
  // Il telefono può richiamare il workout intero a timer partito, senza fermarlo
  // (26/11/2026): la locandina torna davanti, col tempo che scorre nel piede.
  const mostraWorkout = avviato && timerState?.mostraWorkout === true
  // Più persone sfasate sullo stesso timer: arrivano dal telefono insieme al
  // `timer_state` (src/lib/personeTV.js).
  const persone = timerState && Array.isArray(timerState.persone) && timerState.persone.length > 0
    ? timerState.persone : null
  const passo = lastTimerState?.step
  const carosello = useMemo(() => (schermo && avviato
    ? statoCarosello({ blocks: schermo.blocks, sequenza, step: passo, persone })
    : null), [schermo, avviato, sequenza, passo, persone])

  // I turni di blocco (16/12/2026): più gruppi su blocchi diversi nello stesso
  // tempo. Il tempo che resta serve a sapere dove sta chi fa un altro blocco.
  const tempoCheResta = lastTimerState?.timeLeft
  const turni = useMemo(() => (schermo && avviato
    ? statoTurni({ blocks: schermo.blocks, sequenza, step: passo, timeLeft: tempoCheResta, persone })
    : null), [schermo, avviato, sequenza, passo, tempoCheResta, persone])

  const chiavePersone = persone ? persone.map(p => `${p.nome}${p.partenza}${p.blocco ?? ''}`).join() : ''
  const chiaveTurni = turni ? `${turni.turno}${turni.inArrivo}${turni.carte.map(c => `${c.finito}${c.resta != null}${c.taglio != null}${c.riposo}`).join()}` : ''
  const refLista = useAdattaTesto([schermo, avviato, mostraWorkout])
  const refCarosello = useAdattaTesto([schermo, avviato, chiavePersone, chiaveTurni, carosello?.corrente, passo?.type, passo?.id === 'prep'])

  const renderContent = () => {
    if (error) {
      return <ErroreTV messaggio={error} />
    }

    if (status === 'waiting') {
      return <AttesaTV codice={code} qr={qr} audioAttivo={audioUnlocked} />
    }

    if (status === 'loading' || !schermo) {
      return <CaricamentoTV />
    }

    // La challenge: il tempo arriva nel campo `challenge` del `timer_state`.
    if (ChallengeTV && eChallenge(workout)) {
      const stato = timerState?.challenge ? { ...timerState.challenge, ricevuto: timerState.ricevutoPerf } : null
      return (
        <Suspense fallback={<CaricamentoTV />}>
          <ChallengeTV workout={workout} stato={stato} audioAttivo={audioUnlocked} codice={code} />
        </Suspense>
      )
    }

    const formatT = (totalSeconds) => {
      if (isNaN(totalSeconds)) return '0:00';
      const m = Math.floor(totalSeconds / 60);
      const s = totalSeconds % 60;
      return `${m}:${s.toString().padStart(2, '0')}`;
    };

    // Solo lettura dello stato che arriva dal telefono: nessun conto sul tempo,
    // solo come mostrarlo. Gli step a cronometro (duration 0) non hanno una fine,
    // quindi niente barra.
    const fine = passo?.type === 'done'
    const avanzamento = fine ? 1 : passo?.duration > 0 && lastTimerState
      ? (passo.duration - lastTimerState.timeLeft) / passo.duration
      : null
    // Con più persone il compito del timer («Wall Balls») vale per una sola:
    // nel blocco a scaglioni il timer rimanda ai colori delle righe.
    const inGruppo = !!carosello?.inGruppo
    // Nel turno ognuno fa il suo blocco: il riposo dell'ON/OFF vale per un gruppo
    // solo, quindi niente verde in alto (lo dice la sua carta).
    const nelTurno = !!turni && !turni.inArrivo
    const accento = nelTurno ? BRAND : ACCENTO_TEMA[passo?.theme] || BRAND
    const fase = nelTurno ? `Turno ${turni.turno + 1} di ${turni.quanti}`
      : [nomeFase(passo), /^Round/.test(passo?.subtitle || '') || passo?.blocco != null ? passo.subtitle : '']
        .filter(Boolean).join(' · ')

    // Il piede della carta di pausa: chi parte da dove, o come aggiungere le persone.
    const piedePausa = (b) => !bloccoAScaglioni(b)
      ? 'Si parte tutti insieme.'
      : persone
        ? <>Ognuno parte dal suo colore. Per cambiare: <b className="font-semibold text-gray-200">Persone sulla TV</b>, sul telefono.</>
        : <>Siete in più? Aggiungi le persone dal telefono, in <b className="font-semibold text-gray-200">Persone sulla TV</b>: ognuno parte da un esercizio diverso.</>

    const carte = carosello
      ? carosello.tappe.map((tappa, j) => ({
          chiave: `${tappa.tipo}-${tappa.k ?? ''}`,
          tappa,
          voce: tappa.k != null ? schermo.vociBlocchi[tappa.k] : null,
          stato: carosello.carte[j],
          piede: tappa.tipo === 'pausa' ? piedePausa(schermo.blocks[tappa.k]) : null,
        }))
      : []

    return (
      <>
        <LocandinaTV
          visibile={!avviato || mostraWorkout}
          inCorso={mostraWorkout ? {
            fase: fase || nomeFase(passo),
            colore: accento,
            tempo: fine || !lastTimerState || passo?.pausa ? null : formatT(lastTimerState.timeLeft),
            inPausa: !!lastTimerState && !lastTimerState.isRunning && !fine,
            // Il blocco in corso (o quello che viene, nella pausa): solo Hyrox ha
            // una carta per blocco nello stesso ordine.
            blocco: schermo.category === 'Hyrox' ? carosello?.tappe[carosello.corrente]?.k ?? null : null,
          } : null}
          etichettaCategoria={schermo.etichetta}
          coloreCategoria={coloreCategoria(schermo.category)}
          titolo={workout.title}
          intensita={workout.sections?.intensity}
          classeIntensita={getIntensityColor(workout.sections?.intensity)}
          durata={schermo.durata}
          quantiBlocchi={schermo.category === 'Hyrox' ? schermo.blocks.length : 0}
          nota={workout.coach_notes}
          voci={schermo.voci}
          conTimer={schermo.conTimer}
          audioAttivo={audioUnlocked}
          codice={code}
          refLista={refLista}
          classeIntensitaRiga={getIntensityColor}
        />
        {schermo.conTimer && (
          <InCorsoTV
            visibile={avviato && !mostraWorkout}
            titolo={workout.title}
            audioAttivo={audioUnlocked}
            codice={code}
            timer={{
              fase,
              colore: accento,
              compito: turni ? (turni.inArrivo ? 'Poi ognuno al suo blocco' : 'Ognuno al suo blocco')
                : inGruppo ? (passo?.type === 'rest' ? 'Riposo · poi al tuo colore' : 'Ognuno al suo colore') : passo?.task,
              poi: turni || inGruppo ? null : passo?.nextTask,
              // La pausa fra i blocchi (16/12/2026): niente cronometro che sale, solo il blocco che viene.
              tempo: fine || !lastTimerState || passo?.pausa ? null : formatT(lastTimerState.timeLeft),
              inPausa: !!lastTimerState && !lastTimerState.isRunning && !fine,
              avanzamento,
              coloreCifre: passo?.theme === 'rest' && !nelTurno ? ACCENTO_TEMA.rest : '#ffffff',
            }}
            turni={turni ? {
              inArrivo: turni.inArrivo,
              carte: turni.carte.map(c => ({ chiave: `turno-${c.k}`, voce: schermo.vociBlocchi[c.k], carta: c })),
            } : null}
            carte={carte}
            corrente={carosello?.corrente ?? 0}
            classeIntensita={getIntensityColor}
            notaLibera={workout.coach_notes}
            refCarosello={refCarosello}
          />
        )}
      </>
    )
  }

  return (
    <div 
      ref={containerRef}
      tabIndex={0}
      className="fixed inset-0 flex items-center justify-center overflow-hidden outline-none cursor-pointer"
      onClick={unlockAudio}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.code === 'Enter' || e.keyCode === 13) {
          unlockAudio();
        }
      }}
    >
      <div
        id="tv-canvas-container"
        style={{
          width: '1920px',
          height: '1080px',
          transformOrigin: 'center',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0b0b0b'
        }}
      >
        <div 
          id="tv-inner-content"
          className="bg-[#0B0B0B] text-white relative flex flex-col overflow-hidden"
          // Locandina e carosello sono disegnati su 1920×1080 esatti; lo schermo
          // del codice è più alto e si rimpicciolisce con la scala, come prima.
          style={{ width: '1920px', minHeight: '1080px', height: status === 'active' && schermo ? '1080px' : 'max-content' }}
        >
          {renderContent()}
        </div>
      </div>
    </div>
  )
}