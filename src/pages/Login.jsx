import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import { verificaCodiceInvito } from '../lib/codiceInvitoDb'
import { Mail, Lock } from 'lucide-react'
import { CustomAlert } from '../components/CustomModals'
import { Browser } from '@capacitor/browser'
import { apriInformativa } from '../lib/informativa'
import { SignInWithApple } from '@capacitor-community/apple-sign-in'
import { generaNonce, nomeDaApple, annullatoDallUtente } from '../lib/appleLogin'
import { leggiJson } from '../lib/offlineQueue'
import { recuperoInCorso, avviaRecupero, chiudiRecupero } from '../lib/recuperoPassword'
import { ascoltaErroreLink, messaggioErroreLink } from '../lib/esitoLink'
import { vibraErrore, vibraSuccesso } from '../lib/aptica'
import {
  normalizzaCodice, codiceCompleto, LUNGHEZZA_CODICE,
  AVVISO_CODICE_RIFIUTATO, AVVISO_CODICE_OFFLINE,
} from '../lib/codiceInvito'
import {
  Guscio, Marchio, BottoneIdentita, IconaApple, IconaGoogle, NotaInvito,
  TestataPasso, CaselleCodice, BottoneIncolla, AvvisoCodice, RigaAiuto,
  CardInvitoValido, CardProfilo, CtaGialla, FoglioAiuto, CampoTesto,
} from '../components/LoginUI'
import { NOME_APP } from '../lib/marchio'
import { useFunzione } from '../useFunzione'
import { SCHEMA } from '../lib/schema'
import Verifica from '../components/Verifica'
import { traccia, misuraAccesso, segnaAttesaGoogle, togliAttesaGoogle, consumaRitornoGoogle } from '../lib/avvioStatistiche'
import { iscriviti as iscrivitiCaptcha, conCaptcha, eErroreCaptcha, MESSAGGIO_CAPTCHA } from '../lib/captcha'

// PostgREST / Postgres: «funzione non trovata» (come in codiceInvitoDb.js).
const FUNZIONE_ASSENTE = ['PGRST202', '42883']

/**
 * L'accesso, rifatto sull'artboard `Login.dc.html` opzione 1b (04/09/2026).
 *
 * 🔴 **Il bivio è sparito, ed è tutta la sostanza del rework.** La schermata
 * di benvenuto chiedeva «Accedi» o «Nuovo Utente», cioè una cosa che l'utente
 * non sa: chi sbagliava finiva contro il muro del codice invito, che non
 * spiegava né cos'era il codice né chi lo dà né cosa fare senza. E la CTA
 * gialla — l'unico tratto forte della pagina — stava sul percorso che riguarda
 * una persona al mese, mentre chi torna ogni giorno prendeva il bottone grigio.
 *
 * Ora c'è **una colonna sola di modi per entrare**, identica per chi ha un
 * profilo e per chi non ce l'ha. Il codice non è più una porta davanti alla
 * casa: è la domanda che l'app fa quando scopre di non conoscerti — cioè al
 * passo 2, e solo a chi serve.
 *
 * ⚠️ Il passo 2 si raggiunge anche da FUORI questa pagina: `ProtectedRoute`
 * manda qui con `?serve=invito` chi si è autenticato ma non ha un profilo, che
 * fino al 04/09/2026 era un `signOut()` e un alert «Accesso Negato» senza
 * nessuna via d'uscita se non chiudere l'app.
 */
// ⚠️ PROVVISORIO (09/12/2026): la riga che dice se il captcha ha dato un
// token, per la prova sul telefono del piano 2026-12-09-captcha-turnstile.
// Si toglie (costante e componente) quando la prova è passata.
const PROVA_CAPTCHA = true

function RigaProvaCaptcha() {
  const [stato, setStato] = useState('in attesa')
  useEffect(() => iscrivitiCaptcha((s) => setStato(s.haToken ? 'token ✓' : s.errore ? 'errore' : 'in attesa')), [])
  return (
    <p className="fixed bottom-[calc(env(safe-area-inset-bottom)+6px)] inset-x-0 text-center text-[11px] text-gray-500 pointer-events-none z-[5]">
      captcha: {stato}
    </p>
  )
}

// L'imbuto d'accesso (statistiche d'uso, spec §5.4): mai il testo dell'errore,
// solo la categoria. Il captcha lo si vede solo dall'esito, mai dentro l'iframe.
const motivoErrore = (error) => eErroreCaptcha(error)
  ? 'captcha'
  : /fetch|network|offline/i.test(error?.message || '') ? 'rete' : 'altro'
const erroreAccesso = (motivo) => traccia('accesso', { passo: 'errore', motivo })
// L'attesa del ritorno da Google sta SOLO in memoria (avvioStatistiche.js, 10/12/2026):
// niente sul dispositivo. Un'attesa rimasta da un tentativo abbandonato non deve
// finire su un altro accesso.
const togliSegnoGoogle = togliAttesaGoogle
const entrato = (metodo) => traccia('accesso', { passo: 'entrato', metodo })

/** L'alert di un errore di autenticazione: quello del captcha in italiano. */
function alertAutenticazione(error) {
  return eErroreCaptcha(error)
    ? { title: 'Verifica non riuscita', message: MESSAGGIO_CAPTCHA, type: 'error' }
    : { title: 'Errore di autenticazione', message: error.message, type: 'error' }
}

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  // benvenuto · email (passo 1) · codice (passo 2) · recupero (dal link di reset)
  const [vista, setVista] = useState('benvenuto')
  const [recuperoPassword, setRecuperoPassword] = useState(false)
  const [nonRiconosciuto, setNonRiconosciuto] = useState(false)

  const [codice, setCodice] = useState('')
  const [invito, setInvito] = useState(null)      // il codice VERIFICATO, non quello scritto
  const [centroInvito, setCentroInvito] = useState(null)  // il nome del centro, se l'invito è di un centro
  const [avviso, setAvviso] = useState(null)
  const [verificando, setVerificando] = useState(false)
  const [aiutoAperto, setAiutoAperto] = useState(false)
  // La mail di conferma è partita: da qui il passo 2 non crea più il profilo
  // (rifarlo rimanda la mail e basta), ma fa entrare chi ha già confermato.
  const [mailInviata, setMailInviata] = useState(false)
  // Registrazione aperta (09/12/2026): con l'interruttore `registrazione_aperta`
  // acceso il codice è facoltativo, e «Non ho un codice» porta avanti senza.
  // Spento (o non ancora letto) la pagina è quella di sempre.
  const aperta = useFunzione('registrazione_aperta') === true
  const [senzaCodice, setSenzaCodice] = useState(false)
  const campoCodice = useRef(null)

  // Chi è, e come rientra: lo sa `ProtectedRoute` quando ci manda qui, e lo
  // sappiamo noi quando l'email l'ha appena scritta l'utente. Se non lo sa
  // nessuno — è il caso di chi arriva dal link del coach — resta `null`, e la
  // schermata del codice offre di nuovo i tre modi di entrare invece di
  // inventarsi un indirizzo.
  const [emailNota, setEmailNota] = useState('')
  const [ripresa, setRipresa] = useState(null)    // 'apple' | 'google' | 'email' | null

  // L'onboarding del ruolo coach è disattivato: qui il ruolo è sempre 'athlete'.
  const role = 'athlete'
  const [alertInfo, setAlertInfo] = useState(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // Il codice del link con cui si è aperta la pagina (piano 4 del Centro).
  const invitoAllApertura = useRef(normalizzaCodice(searchParams.get('invite') || ''))
  const giaDentro = useRef(false)

  // L'imbuto parte all'apertura della pagina (una volta sola).
  useEffect(() => { traccia('accesso', { passo: 'aperto' }) }, [])

  // Il bottone Apple si mostra SOLO sul nativo. Il flusso web richiederebbe un
  // Services ID e una chiave .p8 su Apple Developer, che questo progetto non ha
  // (decisione del committente, 03/09/2026: la web app resta fuori dal lavoro
  // su Sign in with Apple). Un bottone che non può funzionare è peggio che non
  // averlo: è la stessa regola del badge sulla navbar (CLAUDE.md §9-quaterdecies)
  // e del pannello filtri dell'archivio (§9-sedecies).
  const isNativo = typeof window !== 'undefined' && !!window?.Capacitor?.isNativePlatform?.()
  // Sign in with Apple esiste solo su iOS: su Android il plugin non ha implementazione.
  const isIOS = isNativo && window?.Capacitor?.getPlatform?.() === 'ios'

  // Gli appunti si LEGGONO solo dove il browser lo permette: senza `readText`
  // il bottone «Incolla» non potrebbe fare niente, e sotto le caselle c'è
  // comunque un campo vero su cui funziona l'incolla di sistema.
  const puoIncollare = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

  const baseUrl = isNativo ? `${SCHEMA}://login-callback` : (typeof window !== 'undefined' ? window.location.origin : '')

  /**
   * Verifica un codice contro il database.
   *
   * ⚠️ Tre esiti, non due: «rifiutato» e «offline» hanno due risposte opposte
   * da dare all'utente («chiedi un codice nuovo» contro «riprova fra un
   * momento»). La distinzione la tiene `verificaCodiceInvito`.
   */
  const verificaCodice = useCallback(async (daVerificare) => {
    setVerificando(true)
    setAvviso(null)
    // Dall'11/11/2026 la verifica chiede solo «sì o no» al database, senza
    // leggere la tabella (src/lib/codiceInvitoDb.js).
    const esito = await verificaCodiceInvito(supabase, daVerificare)
    setVerificando(false)

    // L'esito si SENTE: la verifica parte da sola all'ottavo carattere, quindi
    // non c'è un bottone premuto che dica «ora sta rispondendo».
    if (esito === 'offline') { vibraErrore(); erroreAccesso('rete'); return setAvviso(AVVISO_CODICE_OFFLINE) }
    let centro = null
    if (esito === 'rifiutato') {
      // Il link del centro è lo stesso `/invito/<codice>` dei coach (piano 4
      // del Centro): non trovato fra i codici dei coach, si chiede al centro.
      // Import pigro: il login è nel primo caricamento dell'app.
      let info = null
      try {
        info = await import('../lib/centroDb').then(m => m.infoInvito(daVerificare))
      } catch (e) {
        console.warn('Invito del centro non verificato:', e)
        // Senza rete non è «codice sbagliato»: il codice può andare benissimo.
        // Solo la funzione assente (database vecchio) vale «non è del centro».
        if (!FUNZIONE_ASSENTE.includes(e?.code)) { vibraErrore(); erroreAccesso('rete'); return setAvviso(AVVISO_CODICE_OFFLINE) }
      }
      if (info && !info.valido) {
        vibraErrore()
        erroreAccesso('codice_non_valido')
        return setAvviso({
          titolo: 'Questo invito è già stato usato.',
          corpo: `Ogni link vale per una persona sola. Chiedi a ${info.centro} un link nuovo.`,
        })
      }
      if (!info) { vibraErrore(); erroreAccesso('codice_non_valido'); return setAvviso(AVVISO_CODICE_RIFIUTATO) }
      centro = info.centro
    }
    setCentroInvito(centro)
    setSenzaCodice(false)

    // Da qui in poi il codice vive in localStorage: è `ProtectedRoute` a
    // riscattarlo (UPDATE con `used_by`), perché quella scrittura richiede una
    // sessione e a questo punto la sessione non c'è ancora.
    localStorage.setItem('pushfit_invite_code', daVerificare)
    setInvito(daVerificare)
    traccia('accesso', { passo: 'codice_inserito' })
    vibraSuccesso()
  }, [])

  // Un link della mail tornato senza sessione: lo si dice, invece di restare
  // muti sulla schermata di prima (src/lib/esitoLink.js).
  useEffect(() => ascoltaErroreLink((errore) => {
    vibraErrore()
    setAlertInfo(messaggioErroreLink(errore))
  }), [])

  useEffect(() => {
    // 🔴 Il recupero si legge da `recuperoInCorso()` e non dall'hash: sul web
    // Supabase cancella `#…type=recovery` prima che questa pagina monti, e
    // sull'app il link arriva da DeeplinkHandler (src/lib/recuperoPassword.js).
    // Si rilegge a ogni evento perché può accendersi DOPO il montaggio.
    if (recuperoInCorso()) setVista('recupero')

    // Il link d'invito aperto con l'app già dentro (universal link,
    // `fleofit://invito/`, pagina ponte dal PC): con una sessione non si va
    // alla Home perdendo il codice, ma a «Vuoi entrare in …?» (piano 4 del
    // Centro). Se non è un invito del centro, quella pagina porta alla Home.
    // ⚠️ Dal ref, non da `searchParams`: il ramo sotto toglie `?invite=` dalla
    // barra e l'effetto riparte senza (il secondo giro andava alla Home).
    // ⚠️ Una volta sola e con `replace`: `onAuthStateChange` (INITIAL_SESSION)
    // e `getSession()` annunciano la stessa sessione, e due push lasciavano la
    // domanda nella cronologia — «indietro» la riproponeva dopo «Non ora».
    const conInvito = invitoAllApertura.current
    const dentro = () => {
      if (giaDentro.current) return
      giaDentro.current = true
      // Tornato da Google con la sessione: l'unico punto in cui si vede l'ingresso.
      // Senza l'attesa (chi era già dentro) non si manda niente.
      if (consumaRitornoGoogle()) entrato('google')
      navigate(conInvito ? `/entra-centro/${conInvito}` : '/', { replace: true })
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') avviaRecupero()
      if (recuperoInCorso()) setVista('recupero')
      else if (session) dentro()
    })

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (recuperoInCorso()) setVista('recupero')
      else if (session) dentro()
    })

    const isRecovery = recuperoInCorso()

    // 🔴 Il link del coach salta le caselle. Chi apre `?invite=CODICE` non deve
    // vederle mai: arriva direttamente sulla card verde con il codice dentro.
    // Prima finiva sul form del codice con uno spinner, cioè sulla schermata
    // che il link esiste per evitare.
    const dallUrl = searchParams.get('invite')
    if (dallUrl && !isRecovery) {
      const pulito = normalizzaCodice(dallUrl)
      setCodice(pulito)
      setVista('codice')
      navigate('/login', { replace: true })
      // 🔴 Solo SENZA sessione: verificato, il codice finisce in
      // `pushfit_invite_code` e il cancello lo riscatterebbe di nascosto —
      // anche dopo «Non ora» su /entra-centro (revisione del piano 4).
      if (codiceCompleto(pulito)) {
        supabase.auth.getSession().then(({ data: { session } }) => { if (!session) verificaCodice(pulito) })
      } else setAvviso(AVVISO_CODICE_RIFIUTATO)
    }

    // Arriva da `ProtectedRoute`: autenticato, ma senza un profilo. Il codice
    // è l'unica cosa che manca, e adesso sappiamo per chi.
    if (searchParams.get('serve') === 'invito') {
      const atteso = leggiJson('pushfit_invito_atteso', null)
      if (atteso?.email) setEmailNota(atteso.email)
      if (atteso?.provider) setRipresa(atteso.provider === 'email' ? 'email' : atteso.provider)
      // ⚠️ Si consuma subito: è un passaggio di consegne fra due caricamenti
      // della pagina, non una preferenza. Lasciandolo lì, il prossimo che apre
      // il passo 2 su questo telefono si vedrebbe in testa l'indirizzo di
      // qualcun altro — e la schermata dell'invito è l'ultima in cui si può
      // scrivere il nome sbagliato.
      localStorage.removeItem('pushfit_invito_atteso')
      setVista('codice')
      navigate('/login', { replace: true })
    }

    // La vecchia uscita di sicurezza: non la produce più nessuno, ma un deep
    // link salvato o una vecchia copia dell'app possono ancora portarla.
    if (searchParams.get('error') === 'unauthorized') {
      setVista('codice')
      navigate('/login', { replace: true })
    }

    return () => subscription.unsubscribe()
  }, [navigate, searchParams, verificaCodice])

  // ── Le caselle ────────────────────────────────────────────────────────────

  /**
   * ⚠️ La verifica parte **da sola** all'ottavo carattere: niente bottone
   * «Prosegui» da cercare. Il codice ha una lunghezza fissa e la si vede, e
   * chiedere un tocco in più su un campo che è manifestamente completo è il
   * genere di attrito che fa credere che qualcosa non abbia funzionato.
   */
  const scriviCodice = (grezzo) => {
    const pulito = normalizzaCodice(grezzo)
    setCodice(pulito)
    setAvviso(null)
    if (codiceCompleto(pulito)) verificaCodice(pulito)
  }

  const incollaCodice = async () => {
    try {
      scriviCodice(await navigator.clipboard.readText())
    } catch {
      setAvviso({
        titolo: 'Non riusciamo a leggere gli appunti.',
        corpo: 'Tocca le caselle e usa l\'«Incolla» della tastiera: il codice entra lo stesso.',
      })
    }
  }

  const riprovaCodice = () => {
    setCodice('')
    setAvviso(null)
    campoCodice.current?.focus()
  }

  // ── I tre modi di entrare ─────────────────────────────────────────────────

  /**
   * Sign in with Apple. Sta ACCANTO a Google, non al suo posto.
   *
   * La linea guida 4.8 di App Store non vieta i login di terze parti: chiede
   * che accanto ce ne sia uno che permetta di tenere nascosta la propria email
   * a tutti, cosa che né Google né email+password fanno. È il rilievo del
   * 02/09/2026 sulla build 1.1.0 (3).
   *
   * ⚠️ Dal 04/09/2026 **non c'è più il controllo del codice invito qui davanti**.
   * Era il muro che il rework toglie: chi non ha un profilo lo scopre dopo, da
   * `ProtectedRoute`, e torna qui al passo 2 con la propria email in testa. Il
   * codice continua a essere obbligatorio — a farlo rispettare sono la RLS e
   * `ProtectedRoute`, che è dove è sempre stato deciso davvero.
   */
  const entraConApple = async () => {
    togliSegnoGoogle()
    setLoading(true)
    try {
      const nonce = await generaNonce()

      const { response } = await SignInWithApple.authorize({
        // Sul nativo Apple riconosce l'app dal bundle id del binario:
        // ASAuthorization ignora questi due campi, che il plugin però esige.
        clientId: 'it.federicoleo.fleofit',
        redirectURI: `${SCHEMA}://login-callback`,
        scopes: 'email name',
        // Al plugin l'HASH, a Supabase il valore in chiaro: vedi lib/appleLogin.js.
        ...(nonce ? { nonce: nonce.hash } : {}),
      })

      // Supabase controlla il captcha anche qui (grant_type=id_token).
      const { error } = await conCaptcha((captcha) => supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: response.identityToken,
        ...(nonce ? { nonce: nonce.chiaro } : {}),
        options: captcha,
      }))
      if (error) throw error

      // Il nome arriva SOLO adesso, e mai più: va scritto prima di lasciare la
      // pagina. Se fallisce non si blocca l'accesso — al massimo l'onboarding
      // parte con i campi vuoti — ma l'errore si logga invece di sparire
      // (CLAUDE.md §9-quater: i catch muti hanno già nascosto tre guasti).
      const nome = nomeDaApple(response)
      if (nome) {
        const { error: erroreNome } = await supabase.auth.updateUser({ data: nome })
        if (erroreNome) console.error('Nome da Apple non salvato:', erroreNome.message)
      }

      entrato('apple')
      navigate('/')
    } catch (error) {
      if (annullatoDallUtente(error?.message)) return
      erroreAccesso(motivoErrore(error))
      setAlertInfo(eErroreCaptcha(error)
        ? alertAutenticazione(error)
        : { title: 'Errore Sign in with Apple', message: error?.message || 'Accesso non riuscito.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const entraConGoogle = async () => {
    const codiceInvito = aperta && senzaCodice ? null : localStorage.getItem('pushfit_invite_code')
    const redirectUrl = codiceInvito ? `${baseUrl}?inviteCode=${codiceInvito}` : baseUrl

    try {
      // In memoria, e solo se l'imbuto è misurato. Serve all'app (la pagina non si
      // ricarica); sul web il ritorno lo riconosce l'hash (avvioStatistiche.js).
      if (misuraAccesso()) segnaAttesaGoogle()
      if (isNativo) {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: redirectUrl,
            skipBrowserRedirect: true,
            queryParams: { prompt: 'select_account' },
          },
        })
        if (error) throw error
        if (data?.url) await Browser.open({ url: data.url })
      } else {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: redirectUrl, queryParams: { prompt: 'select_account' } },
        })
        if (error) throw error
      }
    } catch (error) {
      togliAttesaGoogle()
      erroreAccesso(motivoErrore(error))
      setAlertInfo({ title: 'Errore Google OAuth', message: error.message, type: 'error' })
    }
  }

  /**
   * Passo 1, percorso email.
   *
   * 🔴 **Supabase non dice se un account esiste, ed è voluto** (impedisce di
   * enumerare gli indirizzi): password sbagliata e profilo inesistente
   * tornano lo stesso `Invalid login credentials`. Quindi qui il ramo non si
   * indovina — si offrono le due uscite, una per ciascuno dei due casi. È il
   * limite di questo percorso rispetto a Apple e Google, dove è il provider a
   * dirci chi sei prima che si arrivi a chiederlo.
   */
  const entraConEmail = async () => {
    togliSegnoGoogle()
    if (!email || (!recuperoPassword && !password)) {
      setAlertInfo({ title: 'Errore', message: 'Compila tutti i campi richiesti.', type: 'error' })
      return
    }
    setLoading(true)
    setNonRiconosciuto(false)

    try {
      if (recuperoPassword) {
        const { error } = await conCaptcha((captcha) => supabase.auth.resetPasswordForEmail(email, { redirectTo: baseUrl, ...captcha }))
        if (error) throw error
        setAlertInfo({ title: 'Email inviata', message: 'Se l\'indirizzo è corretto, riceverai un link per reimpostare la password.', type: 'success' })
        setRecuperoPassword(false)
        return
      }

      const { error } = await conCaptcha((captcha) => supabase.auth.signInWithPassword({ email, password, options: captcha }))
      if (error) {
        if (/invalid login credentials/i.test(error.message || '')) {
          erroreAccesso('altro')
          setNonRiconosciuto(true)
          return
        }
        throw error
      }
      entrato('email')
      navigate('/')
    } catch (error) {
      erroreAccesso(motivoErrore(error))
      setAlertInfo(alertAutenticazione(error))
    } finally {
      setLoading(false)
    }
  }

  /** Passo 2, percorso email: il codice è valido, manca solo la password. */
  const creaProfilo = async () => {
    togliSegnoGoogle()
    // Senza codice solo se l'interruttore è acceso e l'utente l'ha scelto: il
    // codice eventualmente rimasto sul dispositivo non c'entra più.
    const senza = aperta && senzaCodice && !invito
    const codiceInvito = senza ? null : localStorage.getItem('pushfit_invite_code')
    if (!codiceInvito && !senza) {
      setAlertInfo({ title: 'Accesso Negato', message: 'Per registrarti è necessario un codice di invito valido.', type: 'error' })
      return
    }
    if (!password || password.length < 6) {
      setAlertInfo({ title: 'Errore', message: 'La password deve avere almeno 6 caratteri.', type: 'error' })
      return
    }
    setLoading(true)
    try {
      const { data, error } = await conCaptcha((captcha) => supabase.auth.signUp({
        email: emailNota || email,
        password,
        options: { data: { role }, emailRedirectTo: codiceInvito ? `${baseUrl}?inviteCode=${codiceInvito}` : baseUrl, ...captcha },
      }))
      if (error) throw error
      // ⚠️ Per un indirizzo GIÀ registrato Supabase non dà errore (difesa
      // contro l'enumerazione): torna un utente senza identità e non manda
      // nessuna mail. Dire «controlla la mail» lì è un'attesa senza fine.
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setAlertInfo({
          title: 'Questa email ha già un profilo',
          message: 'Torna indietro ed entra con la tua password. Se non la ricordi, usa «Password dimenticata».',
          type: 'error',
        })
        return
      }
      // Con la conferma via mail spenta la sessione arriva subito, e
      // l'ascoltatore di `onAuthStateChange` porta già dentro.
      if (data?.session) { entrato('registrazione'); return }
      setMailInviata(true)
      setAlertInfo({ title: 'Controlla la mail', message: 'Ti abbiamo inviato un link per confermare la registrazione. Aprilo da questo telefono, oppure torna qui e tocca «Ho confermato, entra».', type: 'success' })
    } catch (error) {
      erroreAccesso(motivoErrore(error))
      setAlertInfo(alertAutenticazione(error))
    } finally {
      setLoading(false)
    }
  }

  /** Dopo la mail: chi ha confermato (anche da un altro dispositivo) entra da qui. */
  const entraDopoConferma = async () => {
    togliSegnoGoogle()
    setLoading(true)
    try {
      const { error } = await conCaptcha((captcha) => supabase.auth.signInWithPassword({ email: emailNota || email, password, options: captcha }))
      if (error) {
        if (/not confirmed/i.test(error.message || '')) {
          setAlertInfo({ title: 'Non ancora confermata', message: 'Apri il link della mail che ti abbiamo mandato, poi riprova. Controlla anche nello spam.', type: 'error' })
          return
        }
        throw error
      }
      entrato('registrazione')
      navigate('/')
    } catch (error) {
      erroreAccesso(motivoErrore(error))
      setAlertInfo(alertAutenticazione(error))
    } finally {
      setLoading(false)
    }
  }

  const aggiornaPassword = async () => {
    if (!password || password.length < 6) {
      return setAlertInfo({ title: 'Errore', message: 'La password deve avere almeno 6 caratteri.', type: 'error' })
    }
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) {
      setAlertInfo({ title: 'Errore', message: error.message, type: 'error' })
    } else {
      setAlertInfo({ title: 'Successo', message: 'Password aggiornata con successo! Ora puoi accedere.', type: 'success' })
      window.history.replaceState(null, document.title, window.location.pathname + window.location.search)
      chiudiRecupero()
      navigate('/')
    }
  }

  const tornaIndietro = () => {
    if (vista === 'recupero') {
      window.history.replaceState(null, document.title, window.location.pathname + window.location.search)
      // 🔴 Chi rinuncia alla password nuova ESCE: la sessione del link di
      // recupero non deve restare aperta come un accesso qualunque.
      chiudiRecupero()
      supabase.auth.signOut().catch(() => {})
      return setVista('benvenuto')
    }
    if (recuperoPassword) return setRecuperoPassword(false)
    if (vista === 'codice' && senzaCodice) {
      setSenzaCodice(false)
      setMailInviata(false)
      return
    }
    if (vista === 'codice' && invito) {
      // Tornare dalla card verde vuol dire rimettere in discussione il codice,
      // non uscire dal passo: le caselle tornano, il codice resta scritto.
      setInvito(null)
      setMailInviata(false)
      return
    }
    setNonRiconosciuto(false)
    setVista('benvenuto')
  }

  // ── Le tre schermate ──────────────────────────────────────────────────────

  // «Non ho un codice»: un codice rimasto sul dispositivo non deve più valere,
  // o il cancello potrebbe riscattarlo di nascosto (email, Google e Apple).
  const scegliSenzaCodice = () => {
    localStorage.removeItem('pushfit_invite_code')
    setSenzaCodice(true)
  }

  const modiPerEntrare = (dentroIlPasso2 = false) => (
    <div className="flex flex-col gap-2.5">
      {isIOS && (
        <BottoneIdentita
          icona={<IconaApple />} etichetta="Continua con Apple"
          onClick={entraConApple} disabled={loading}
        />
      )}
      <BottoneIdentita
        icona={<IconaGoogle />} etichetta="Continua con Google"
        onClick={entraConGoogle} disabled={loading}
      />
      {!dentroIlPasso2 && (
        <BottoneIdentita
          variante="scuro" icona={<Mail size={19} className="text-gray-400" />}
          etichetta="Continua con email" onClick={() => setVista('email')} disabled={loading}
        />
      )}
    </div>
  )

  const benvenuto = (
    <>
      <div className="flex-1 flex items-center justify-center"><Marchio /></div>
      <div className="flex flex-col gap-2.5">
        {modiPerEntrare()}
        <div className="mt-4"><NotaInvito aperta={aperta} /></div>
        {/* Dal 27/10/2026 un link vero: l'informativa sta in
            `public/privacy-policy.html`, servita da Vercel anche a `/privacy`.
            «Termini» è uscito: non esistono, e promettere un documento che
            non c'è è peggio che non nominarlo (BACKLOG #47). «Accetti» pure:
            il consenso si chiede DOPO l'accesso, con le sue caselle
            (src/components/Consenso.jsx), non con una riga in fondo. */}
        <p className="mt-3 text-center text-[11px] leading-[1.5] font-medium text-muted">
          Come usiamo i tuoi dati:{' '}
          <button type="button" onClick={apriInformativa}
            className="text-gray-300 font-semibold underline underline-offset-2 hover:text-white">
            informativa privacy
          </button>
        </p>
      </div>
    </>
  )

  const passoEmail = (
    <>
      <TestataPasso passo={1} onIndietro={tornaIndietro} />
      <h1 className="text-[28px] font-black tracking-[-.03em] leading-[1.1] text-white mb-2">
        {recuperoPassword ? <>Reimposta la<br />tua password</> : <>Entra con la<br />tua email</>}
      </h1>
      <p className="text-sm leading-[1.5] font-medium text-muted mb-6">
        {recuperoPassword
          ? 'Ti mandiamo un link per sceglierne una nuova.'
          : aperta
            ? 'Se non hai ancora un profilo te ne accorgi qui: al passo 2 puoi usare il codice del tuo coach, oppure entrare senza.'
            : 'Se non hai ancora un profilo te ne accorgi qui: al passo 2 ti chiediamo il codice del tuo coach.'}
      </p>

      <div className="flex flex-col gap-2.5" onKeyDown={(e) => { if (e.key === 'Enter') entraConEmail() }}>
        <CampoTesto
          icona={<Mail size={18} />} type="email" inputMode="email" autoCapitalize="none" autoCorrect="off"
          aria-label="Email" placeholder="La tua email" value={email} onChange={(e) => setEmail(e.target.value)}
        />
        {!recuperoPassword && (
          <CampoTesto
            icona={<Lock size={18} />} type="password" autoComplete="current-password"
            aria-label="Password" placeholder="La tua password" value={password} onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </div>

      {nonRiconosciuto && (
        <div className="mt-3">
          <AvvisoCodice
            titolo="Non riusciamo a farti entrare."
            corpo={aperta
              ? "O la password non è quella giusta, oppure non hai ancora un profilo: in quel caso puoi crearlo adesso, con o senza il codice del tuo coach."
              : "O la password non è quella giusta, oppure non hai ancora un profilo: in quel caso serve il codice invito del tuo coach."}
          />
          <div className="flex gap-2.5 mt-2.5">
            <button type="button" onClick={() => { setNonRiconosciuto(false); setRecuperoPassword(true) }}
              className="flex-1 bg-surface2 border border-[#383838] rounded-2xl p-3.5 text-[15px] font-bold text-white hover:bg-[#333] transition">
              Password dimenticata
            </button>
            <button type="button" onClick={() => { setEmailNota(email); setRipresa('email'); setNonRiconosciuto(false); setVista('codice') }}
              className="flex-1 bg-surface2 border border-[#383838] rounded-2xl p-3.5 text-[15px] font-bold text-white hover:bg-[#333] transition">
              Ho un codice invito
            </button>
          </div>
        </div>
      )}

      {!recuperoPassword && !nonRiconosciuto && (
        <button type="button" onClick={() => setRecuperoPassword(true)}
          className="self-end mt-3 text-xs font-semibold text-brand hover:underline">
          Password dimenticata?
        </button>
      )}

      <div className="flex-1 min-h-5" />
      <CtaGialla
        etichetta={loading ? 'Attendere...' : (recuperoPassword ? 'Invia il link' : 'Continua')}
        onClick={entraConEmail} disabled={loading}
      />
    </>
  )

  /**
   * Il corpo del passo 2 quando l'email è nota (o no): la password per chi
   * entra con l'email, «rientra con lo stesso accesso» per chi viene da
   * Apple/Google, i modi per entrare se non si sa chi è. Lo stesso per chi ha
   * un codice e per chi entra senza.
   */
  const corpoProfilo = (testoRientro, testoScelta) => (emailNota
    ? (
      <>
        <CardProfilo
          email={emailNota} password={password} onPassword={setPassword}
          chiediPassword={ripresa === 'email'} onInvio={creaProfilo}
        />
        <div className="flex-1 min-h-5" />
        {ripresa === 'email'
          ? (mailInviata
            ? (
              <>
                <p className="text-sm font-medium text-muted mb-3 text-center">Ti abbiamo mandato un link a <b className="text-gray-300 font-bold">{emailNota}</b>. Aprilo, poi entra da qui.</p>
                <CtaGialla etichetta={loading ? 'Attendere...' : 'Ho confermato, entra'} onClick={entraDopoConferma} disabled={loading} />
              </>
            )
            : <CtaGialla etichetta={loading ? 'Attendere...' : 'Crea il profilo'} onClick={creaProfilo} disabled={loading} />)
          : (
            <>
              <p className="text-sm font-medium text-muted mb-3 text-center">{testoRientro}</p>
              {modiPerEntrare(true)}
            </>
          )}
      </>
    )
    : (
      // Nessuna email nota: è chi arriva dal link del coach senza aver
      // ancora detto chi è. Non si inventa un indirizzo — si torna a
      // chiedere come vuole entrare, con il codice ormai al sicuro.
      <>
        <div className="flex-1 min-h-6" />
        <p className="text-sm font-medium text-muted mb-3 text-center">{testoScelta}</p>
        {modiPerEntrare()}
      </>
    ))

  const passoCodice = (
    <>
      <TestataPasso passo={2} onIndietro={tornaIndietro} />

      {invito ? (
        <>
          <CardInvitoValido codice={invito} centro={centroInvito} />
          {corpoProfilo(
            'Rientra con lo stesso accesso di prima: il codice è già collegato.',
            'Scegli come entrare: il codice resta collegato al profilo che stai creando.',
          )}
        </>
      ) : aperta && senzaCodice ? (
        <>
          <h1 className="text-[28px] font-black tracking-[-.03em] leading-[1.1] text-white mb-2">
            Crea il<br />tuo profilo
          </h1>
          <p className="text-sm leading-[1.5] font-medium text-muted mb-2">
            Entri senza codice. Potrai collegarti a un coach più avanti, quando vuoi.
          </p>
          {corpoProfilo(
            'Rientra con lo stesso accesso di prima.',
            'Scegli come entrare.',
          )}
        </>
      ) : (
        <>
          <h1 className="text-[28px] font-black tracking-[-.03em] leading-[1.1] text-white mb-2">
            Il codice del<br />tuo coach
          </h1>
          <p className="text-sm leading-[1.5] font-medium text-muted mb-6">
            {emailNota
              ? <>Non c'è ancora un profilo per <b className="text-gray-300 font-bold">{emailNota}</b>. Il tuo coach ti ha mandato un codice di {LUNGHEZZA_CODICE} caratteri: incollalo qui e sei dentro.</>
              : <>Il tuo coach ti manda un codice di {LUNGHEZZA_CODICE} caratteri su WhatsApp, oppure come link. Incollalo qui e sei dentro.</>}
          </p>

          <CaselleCodice
            valore={codice} onChange={scriviCodice} errore={!!avviso}
            disabled={verificando} campoRef={campoCodice} descrittoDa={avviso ? 'avviso-codice' : undefined}
          />

          <div className="mt-3.5">
            {avviso
              ? (
                <>
                  <AvvisoCodice id="avviso-codice" titolo={avviso.titolo} corpo={avviso.corpo} />
                  <div className="flex gap-2.5 mt-3.5">
                    <button type="button" onClick={riprovaCodice}
                      className="flex-1 bg-surface2 border border-[#383838] rounded-2xl p-3.5 text-[15px] font-bold text-white hover:bg-[#333] transition">
                      Riprova
                    </button>
                    <button type="button" onClick={() => setAiutoAperto(true)}
                      className="flex-1 bg-surface2 border border-[#383838] rounded-2xl p-3.5 text-[15px] font-bold text-white hover:bg-[#333] transition">
                      Aiuto
                    </button>
                  </div>
                </>
              )
              : puoIncollare && <BottoneIncolla onClick={incollaCodice} disabled={verificando} />}
          </div>

          {/* ⚠️ La riga d'aiuto segue le caselle, non è ancorata in fondo. Sul
              telefono questa schermata si guarda con la tastiera aperta — è lo
              stato che l'artboard disegna — e una riga ancorata al fondo ci
              finisce sotto, mentre a tastiera chiusa lascia mezzo schermo di
              vuoto in mezzo. Vista a 393px, non leggendo il codice. */}
          <div className="mt-6">
            {(aperta || !avviso) && <RigaAiuto onClick={() => (aperta ? scegliSenzaCodice() : setAiutoAperto(true))} />}
          </div>
        </>
      )}
    </>
  )

  const passoRecupero = (
    <>
      <TestataPasso passo={1} onIndietro={tornaIndietro} />
      <h1 className="text-[28px] font-black tracking-[-.03em] leading-[1.1] text-white mb-2">
        Scegli la tua<br />nuova password
      </h1>
      <p className="text-sm leading-[1.5] font-medium text-muted mb-6">Almeno 6 caratteri. Poi si entra subito.</p>
      <div onKeyDown={(e) => { if (e.key === 'Enter') aggiornaPassword() }}>
        <CampoTesto
          icona={<Lock size={18} />} type="password" autoComplete="new-password"
          aria-label="Nuova password" placeholder="La tua nuova password"
          value={password} onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="flex-1 min-h-5" />
      <CtaGialla etichetta={loading ? 'Attendere...' : 'Aggiorna la password'} onClick={aggiornaPassword} disabled={loading || !password} />
    </>
  )

  return (
    <Guscio tinta={vista === 'codice' && invito ? 'verde' : 'ambra'}>
      {vista === 'benvenuto' && benvenuto}
      {vista === 'email' && passoEmail}
      {vista === 'codice' && passoCodice}
      {vista === 'recupero' && passoRecupero}

      {aiutoAperto && (
        <FoglioAiuto
          aperta={aperta}
          onSenzaCodice={() => { setAiutoAperto(false); scegliSenzaCodice() }}
          onChiudi={() => setAiutoAperto(false)}
          onScrivi={() => {
            // Non c'è nessun canale di assistenza nel prodotto: l'unico
            // indirizzo che l'app conosce è quello del coach, ed è anche
            // l'unica risposta sensata a «non ho un codice».
            window.location.href = 'mailto:coaching@federicoleo.it?subject=' + encodeURIComponent(`${NOME_APP} — non ho un codice invito`)
          }}
        />
      )}

      <Verifica />
      {/* Solo nell'app: il sito è pubblicato prima della prova sul telefono. */}
      {PROVA_CAPTCHA && isNativo && <RigaProvaCaptcha />}

      {createPortal(
        <CustomAlert info={alertInfo} onClose={() => setAlertInfo(null)} />,
        document.body
      )}
    </Guscio>
  )
}
