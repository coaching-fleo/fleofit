// useDispositivi.jsx — Garmin Connect e Apple Watch (Salute): stato, collega,
// scollega e i due fogli, scritti una volta (03/12/2026).
//
// Stavano in Impostazioni. Dal 03/12/2026 l'atleta li trova nel profilo, alla
// pagina «App e dispositivi connessi» (/profile/dispositivi); il coach che si allena (con il
// profilo atleta) li tiene in Impostazioni, perché il profilo «basic» è solo
// dell'atleta. Le due pagine usano questo hook: la logica è una sola.
//
// Il ritorno da Garmin arriva sempre a `/settings?garmin=…` (lo scrive il
// server, `_shared/garminRegole.ts`, e il deep link): per l'atleta Impostazioni
// lo gira a `/profile/dispositivi?garmin=…`, e qui `riceviEsito` lo legge e lo mostra.

import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'
import { supabase } from './supabaseClient'
import { traccia } from './lib/avvioStatistiche'
import FoglioGarmin from './components/FoglioGarmin'
import FoglioAppleWatch from './components/FoglioAppleWatch'
import { FUNZIONE_APPLE, statoAppleWatch, accendiAppleWatch, spegniAppleWatch, sincronizzaAppleWatch } from './lib/appleWatch'
import { saluteDisponibile, chiediPermessoSalute } from './lib/saluteAllenamenti'
import { GARMIN_IN_ARRIVO, VERSIONE_CONSENSO_GARMIN, dataCollegamento, hyroxPerTutti, leggiStatoGarmin, messaggioEsito, puoCollegareGarmin, ritornoGarmin } from './lib/garmin'
import { statoFunzione, statoNoto } from './lib/funzioniApp'
import { apriInformativa } from './lib/informativa'
import { useFunzione } from './useFunzione'
import { NOME_APP } from './lib/marchio'

const SCOLLEGATO = { disponibile: true, stato: null, dal: null, permessi: [], inviaWorkout: false }

/**
 * @param {object} p
 * @param {boolean} p.attivo      false = non legge niente e non mostra niente (hook chiamato comunque)
 * @param {string}  p.percorso    dove sta la pagina: lì si torna pulendo `?garmin=`
 * @param {boolean} p.riceviEsito se questa pagina legge il ritorno da Garmin
 */
export function useDispositivi({ user, role, attivo = true, percorso, riceviEsito = true, setAlertInfo, setConfirmInfo, onCollegaAvviato }) {
  const navigate = useNavigate()
  const location = useLocation()
  const simulando = (() => { try { return localStorage.getItem('adminRoleOverride') === 'athlete' } catch { return false } })()

  // Garmin Connect (src/lib/garmin.js). `disponibile: false` finché non è letto,
  // e per sempre se `stato_garmin` non esiste ancora: la riga semplicemente non c'è.
  const [garmin, setGarmin] = useState({ disponibile: false, stato: null, dal: null, permessi: [], inviaWorkout: false })
  const [foglioGarmin, setFoglioGarmin] = useState(false)
  const [garminLetto, setGarminLetto] = useState(false)
  const [occupato, setOccupato] = useState(null)
  const inviaInCorso = useRef(false)
  const [inviaOccupato, setInviaOccupato] = useState(false)

  // Il coach si allena anche lui (18/11/2026): Garmin anche allo staff, ma solo
  // se ha una riga in `athletes` (collegamento e attività sono legati a quella).
  // L'atleta non fa questa lettura: la riga ce l'ha per costruzione.
  const staffVero = attivo && (role === 'coach' || role === 'admin') && !simulando
  const [haProfilo, setHaProfilo] = useState(false)
  const [staffLetto, setStaffLetto] = useState(false)
  useEffect(() => {
    if (!staffVero || !user?.id) return undefined
    let vivo = true
    supabase.from('athletes').select('id').eq('id', user.id).is('deleted_at', null).maybeSingle()
      .then(({ data }) => { if (vivo) { setHaProfilo(!!data?.id); setStaffLetto(true) } }, () => { if (vivo) setStaffLetto(true) })
    return () => { vivo = false }
  }, [staffVero, user?.id])
  const garminVisibile = attivo && puoCollegareGarmin({ role, simulando, haProfilo })
  // L'Hyrox all'orologio acceso per tutti (riga `garmin_hyrox`): cambia solo il testo del foglio.
  // Lo stato grezzo, non `useFunzione`: «admin» farebbe dire «Gli allenamenti» a un admin
  // a cui il server l'Hyrox non lo manda (`hyroxPerTutti`).
  const [statoHyrox, setStatoHyrox] = useState(() => statoNoto('garmin_hyrox'))
  useEffect(() => {
    let vivo = true
    statoFunzione('garmin_hyrox').then(s => { if (vivo) setStatoHyrox(s) })
    return () => { vivo = false }
  }, [])
  const hyroxGarmin = hyroxPerTutti(statoHyrox)

  // Apple Watch: solo su iPhone (Salute), con l'interruttore acceso, e NON dipende da Garmin.
  const funzioneApple = useFunzione(FUNZIONE_APPLE)
  const [saluteOk, setSaluteOk] = useState(false)
  const [saluteLetta, setSaluteLetta] = useState(false)
  useEffect(() => {
    if (!attivo) return undefined
    let vivo = true
    saluteDisponibile().then(
      ok => { if (vivo) { setSaluteOk(ok === true); setSaluteLetta(true) } },
      () => { if (vivo) setSaluteLetta(true) })
    return () => { vivo = false }
  }, [attivo])
  const appleVisibile = saluteOk && funzioneApple === true && garminVisibile
  const [apple, setApple] = useState(() => statoAppleWatch(user?.id))
  const [foglioApple, setFoglioApple] = useState(false)

  useEffect(() => {
    if (!garminVisibile || !user?.id) return undefined
    let vivo = true
    leggiStatoGarmin(supabase, user.id).then(s => { if (vivo) { setGarmin(s); setGarminLetto(true) } })
    return () => { vivo = false }
  }, [garminVisibile, user?.id])

  /**
   * Il ritorno da Garmin: `?garmin=ok|errore[&motivo=…]`, dal sito direttamente
   * o dal deep link `fleofit://garmin` (App.jsx, DeeplinkHandler).
   * Si pulisce subito l'indirizzo (`replace`: un «indietro» non deve rimostrare
   * l'esito), si rilegge lo stato e POI si mostra il messaggio.
   * ⚠️ Niente `vivo` qui: pulire l'indirizzo rifà girare l'effetto, e un
   * cleanup che spegne la promessa farebbe sparire il messaggio.
   */
  const parametri = new URLSearchParams(location.search)
  const esitoGarmin = riceviEsito ? parametri.get('garmin') : null
  const motivoGarmin = parametri.get('motivo')
  useEffect(() => {
    if (!esitoGarmin) return
    const info = messaggioEsito(esitoGarmin, motivoGarmin)
    navigate(percorso, { replace: true })
    const rilettura = garminVisibile && user?.id ? leggiStatoGarmin(supabase, user.id) : Promise.resolve(null)
    rilettura.then(s => {
      if (s) setGarmin(s)
      if (esitoGarmin === 'ok') traccia('orologio_collegato', { tipo: 'garmin' })
      setAlertInfo(info)
    })
  }, [esitoGarmin, motivoGarmin, garminVisibile, user?.id, navigate, percorso, setAlertInfo])

  /**
   * «Collega»: `garmin-auth` / `inizia` prepara il PKCE lato server e risponde
   * con l'indirizzo di Garmin. Sul nativo si apre nel browser in-app (il ritorno
   * è il deep link `fleofit://garmin`), sul web nella stessa scheda.
   */
  const collegaGarmin = async () => {
    // «Collega il tuo orologio» si segna vista qui, non quando apre il foglio:
    // chi lo chiude con la X ha solo sbagliato riga (06/12/2026).
    onCollegaAvviato?.()
    setOccupato('garmin')
    try {
      const { data, error } = await supabase.functions.invoke('garmin-auth', {
        body: { azione: 'inizia', consenso: VERSIONE_CONSENSO_GARMIN, ritorno: ritornoGarmin() },
      })
      if (error) {
        // Prima dell'approvazione di Garmin il server lascia passare solo gli
        // atleti di prova; agli altri risponde 403 `non_ancora`. Il corpo sta
        // nella Response di `error.context` (FunctionsHttpError).
        let motivo = null
        try { motivo = (await error.context?.json?.())?.error ?? null } catch { /* resta l'errore generico */ }
        if (motivo === 'non_ancora') {
          setAlertInfo({ title: GARMIN_IN_ARRIVO.titolo, message: GARMIN_IN_ARRIVO.testo, type: 'success' })
          return
        }
        throw error
      }
      // Senza indirizzo non c'è niente da aprire: lo si dice, come un errore.
      if (!data?.url) throw new Error('garmin-auth senza url')
      if (Capacitor.isNativePlatform()) await Browser.open({ url: data.url })
      else window.location.assign(data.url)
    } catch (e) {
      console.error('Collegamento Garmin non avviato:', e)
      setAlertInfo({ title: 'Garmin non collegato', message: 'Non siamo riusciti ad avviare il collegamento con Garmin: riprova fra qualche minuto.', type: 'error' })
    } finally {
      setOccupato(null)
    }
  }

  /** «Scollega»: il server avvisa Garmin e cancella i dati arrivati (policy, sezione 3). */
  const scollegaGarmin = () => {
    setConfirmInfo({
      title: 'Scollegare Garmin?',
      message: `${NOME_APP} smetterà di ricevere i dati del tuo Garmin e cancellerà quelli già arrivati. Puoi ricollegarlo quando vuoi.`,
      confirmLabel: 'Scollega Garmin',
      onConfirm: async () => {
        setConfirmInfo(null)
        setOccupato('garmin')
        const { error } = await supabase.functions.invoke('garmin-auth', { body: { azione: 'scollega' } })
          .catch(e => ({ error: e }))
        setOccupato(null)
        if (error) {
          console.error('Scollegamento Garmin non riuscito:', error)
          setAlertInfo({ title: 'Errore', message: 'Non siamo riusciti a scollegare Garmin: riprova fra qualche minuto.', type: 'error' })
          return
        }
        setFoglioGarmin(false)
        // Lo stato si scrive qui e non si rilegge: una rilettura fallita
        // (`disponibile: false`) farebbe sparire la riga appena scollegata.
        setGarmin(SCOLLEGATO)
        setAlertInfo({ title: 'Garmin scollegato', message: 'Non riceviamo più i dati del tuo Garmin.', type: 'success' })
      }
    })
  }

  /**
   * L'interruttore «Manda i workout all'orologio»: aggiornamento ottimistico.
   * Lo salva `garmin-training` (l'atleta non ha policy di scrittura sulla tabella):
   * se non risponde bene si torna indietro e si avvisa.
   */
  const cambiaInviaWorkout = async (acceso) => {
    // Una chiamata alla volta: il ref è sincrono, lo state no (doppio tocco).
    if (inviaInCorso.current) return
    inviaInCorso.current = true
    setInviaOccupato(true)
    const prima = garmin.inviaWorkout
    setGarmin(g => ({ ...g, inviaWorkout: acceso }))
    const { data, error } = await supabase.functions.invoke('garmin-training', { body: { azione: 'invia_workout', acceso } })
      .catch(e => ({ data: null, error: e }))
    if (error || !data?.ok) {
      console.error('Interruttore workout Garmin non salvato:', error ?? data)
      // Se nel frattempo l'atleta ha scollegato Garmin, non si riporta in vita lo stato.
      setGarmin(g => (g.stato === 'attivo' ? { ...g, inviaWorkout: prima } : g))
      setAlertInfo({ title: 'Errore', message: 'Non siamo riusciti a cambiare l\'impostazione: riprova fra qualche minuto.', type: 'error' })
    }
    inviaInCorso.current = false
    setInviaOccupato(false)
  }

  /** «Continua» nel foglio Apple Watch: permesso di Salute, interruttore locale, prima lettura. */
  const collegaApple = async () => {
    onCollegaAvviato?.()
    setOccupato('apple')
    // `chiediPermessoSalute` non lancia mai: torna false se la richiesta non si è potuta mostrare.
    const mostrato = await chiediPermessoSalute()
    if (!mostrato) {
      setOccupato(null)
      // Spento, il foglio non ha una X (5.1.1(iv)): se la richiesta non parte lo chiudiamo noi.
      setFoglioApple(false)
      setAlertInfo({ title: 'Apple Watch non collegato', message: 'Non siamo riusciti a chiedere l\'accesso a Salute: riprova fra qualche minuto e controlla in Salute che l\'accesso non sia bloccato.', type: 'error' })
      return
    }
    accendiAppleWatch(user.id, new Date())
    traccia('orologio_collegato', { tipo: 'apple_watch' })
    setApple(statoAppleWatch(user.id))
    sincronizzaAppleWatch(supabase, user)
    setOccupato(null)
  }

  /** «Scollega»: spegne solo il locale, quello che è già arrivato resta. */
  const scollegaApple = () => {
    setConfirmInfo({
      title: 'Scollegare Apple Watch?',
      message: `${NOME_APP} smetterà di leggere da Salute gli allenamenti del tuo Apple Watch. Quelli già arrivati restano.`,
      confirmLabel: 'Scollega Apple Watch',
      onConfirm: () => {
        setConfirmInfo(null)
        spegniAppleWatch(user.id)
        setApple(statoAppleWatch(user.id))
        setFoglioApple(false)
        setAlertInfo({ title: 'Apple Watch scollegato', message: 'Non leggiamo più gli allenamenti del tuo Apple Watch.', type: 'success' })
      }
    })
  }

  const dettaglioGarmin = garmin.stato === 'attivo'
    ? (dataCollegamento(garmin.dal) ? `Collegato · dal ${dataCollegamento(garmin.dal)}` : 'Collegato')
    : garmin.stato === 'da_ricollegare' ? 'Da ricollegare' : 'Non collegato'
  const dettaglioApple = apple.acceso
    ? (dataCollegamento(apple.attivatoAt) ? `Collegato · dal ${dataCollegamento(apple.attivatoAt)}` : 'Collegato')
    : 'Non collegato'

  const mostraGarmin = garminVisibile && garmin.disponibile

  // Ha finito di leggere tutto? Serve a «Collega il tuo orologio»
  // (src/components/CollegaOrologio.jsx), che decide una volta sola e non deve
  // comparire per poi sparire. Lo staff aspetta di sapere se ha il profilo atleta.
  const garminPronto = garminVisibile ? garminLetto : (staffVero ? staffLetto : true)
  const pronto = attivo && garminPronto && saluteLetta && (!saluteOk || funzioneApple !== null)

  const fogli = (
    <>
      {foglioGarmin && mostraGarmin && (
        <FoglioGarmin
          stato={garmin.stato} dal={garmin.dal} permessi={garmin.permessi}
          inviaWorkout={garmin.inviaWorkout} hyroxAcceso={hyroxGarmin} inviaOccupato={inviaOccupato} onInviaWorkout={cambiaInviaWorkout}
          occupato={occupato === 'garmin'}
          onCollega={collegaGarmin} onScollega={scollegaGarmin} onInformativa={apriInformativa}
          onChiudi={() => setFoglioGarmin(false)} />
      )}
      {foglioApple && appleVisibile && (
        <FoglioAppleWatch
          acceso={apple.acceso} attivatoAt={apple.attivatoAt} occupato={occupato === 'apple'}
          onAccendi={collegaApple} onSpegni={scollegaApple} onInformativa={apriInformativa}
          onChiudi={() => setFoglioApple(false)} />
      )}
    </>
  )

  return {
    mostraGarmin, mostraApple: appleVisibile,
    pronto,
    garmin: { disponibile: mostraGarmin, stato: garmin.stato },
    apple: { visibile: appleVisibile, acceso: appleVisibile && apple.acceso },
    dettaglioGarmin, dettaglioApple,
    occupato,
    apriGarmin: () => setFoglioGarmin(true),
    apriApple: () => setFoglioApple(true),
    chiudiFogli: () => { setFoglioGarmin(false); setFoglioApple(false) },
    // Un foglio è aperto: «Collega il tuo orologio» si fa da parte e torna se lo si chiude.
    foglioAperto: (foglioGarmin && mostraGarmin) || (foglioApple && appleVisibile),
    fogli,
  }
}
