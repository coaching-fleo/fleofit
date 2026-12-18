// La registrazione guidata (10/12/2026, approvata dal committente): la porta
// d'ingresso quando `registrazione_aperta` è accesa. Ci arrivano il bottone
// principale della landing («Entra in PUSHFIT», `ETICHETTA_ENTRA`) e, nell'app,
// «Iniziamo» del benvenuto della prima apertura (`?passo=account`).
//   1. il benvenuto (sul telefono è la schermata dell'app; sul computer è il
//      pannello di sinistra, sempre in vista)
//   2. «Crea il tuo account» / «Bentornato»: Apple (solo iPhone), Google, email
//      e password, con il selettore «Nuovo account» · «Ho già un account»
//   3. poi, già dentro, il consenso e l'iscrizione guidata (`ProtectedRoute`)
//
// 🔴 L'autenticazione è quella del login, non una copia: le chiamate stanno in
// `src/lib/accessoAzioni.js` e le usano tutte e due le pagine (captcha, email
// già registrata, codice d'invito nel ritorno, reset della password).
// Con l'interruttore spento questa pagina non esiste: rimanda a /login, dove
// serve il codice di un coach.
//
// Sul computer (≥1024px) la pagina è DIVISA: a sinistra il benvenuto, a destra
// i passi in una colonna larga come il telefono — gli stessi componenti, nessuna
// seconda versione da tenere allineata. Docs: docs/memoria/accesso.md.

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Timer } from 'lucide-react'
import { supabase } from '../supabaseClient'
import Benvenuto, { PannelloBenvenuto } from '../components/onboarding/Benvenuto'
import { TastoIndietro, Errore, ETICHETTA } from '../components/onboarding/pezzi'
import { IconaApple, IconaGoogle } from '../components/LoginUI'
import { Puntini } from '../components/Puntini'
import Verifica from '../components/Verifica'
import { useSchermoLargo } from '../useDesktop'
import { useFunzione } from '../useFunzione'
import { segnaBenvenutoVisto } from '../lib/benvenuto'
import { codiceDiQuestaSessione } from '../lib/codiceInvito'
import { mostraAlert } from '../lib/alert'
import { eErroreCaptcha, MESSAGGIO_CAPTCHA } from '../lib/captcha'
import { traccia } from '../lib/avvioStatistiche'
import { useSopraLaTastiera, chiudiTastiera, tieniIlFuoco } from '../useTastiera'
import {
  accediConApple, accediConGoogle, accediConEmail, creaAccount, mandaRecuperoPassword, nonConfermata,
} from '../lib/accessoAzioni'

// ── I testi, in un posto solo ───────────────────────────────────────────────
const TESTI = {
  giaAccount: 'Hai già un account?',
  accedi: 'Accedi',
  account: {
    sopra: 'Il tuo account',
    titolo: 'Crea il tuo account',
    titoloAccedi: 'Bentornato',
    sotto: 'Ti servirà per entrare dall\'app e dal sito.',
    sottoAccedi: 'Entra con l\'account che usi nell\'app.',
    modi: [['crea', 'Nuovo account'], ['accedi', 'Ho già un account']],
    apple: 'Continua con Apple',
    google: 'Continua con Google',
    oppure: 'oppure con l\'email',
    email: 'Email',
    password: 'Password',
    aiutoPassword: 'Almeno 6 caratteri.',
    dimenticata: 'Password dimenticata?',
    crea: 'Crea account',
    entra: 'Accedi',
    mostra: 'Mostra la password',
    nascondi: 'Nascondi la password',
    confermato: 'Ho confermato, entra',
  },
  errori: {
    email: 'Controlla l\'indirizzo email.',
    password: 'La password deve avere almeno 6 caratteri.',
    nonRiconosciuto: 'Email o password non corrette. Se non hai ancora un account, scegli «Nuovo account».',
    giaRegistrata: 'Questa email ha già un account: entra con la tua password. Se non la ricordi, tocca «Password dimenticata?».',
    nonConfermata: 'Non ancora confermata: apri il link della mail che ti abbiamo mandato, poi riprova. Controlla anche nello spam.',
    perRecupero: 'Scrivi qui sopra la tua email, poi tocca «Password dimenticata?».',
    generico: 'Qualcosa non ha funzionato. Controlla la connessione e riprova.',
  },
  mail: 'Ti abbiamo mandato un link per confermare l\'account. Aprilo da questo dispositivo, oppure torna qui e tocca «Ho confermato, entra».',
}

const CTA = 'w-full py-3.5 bg-brand text-black font-bold text-[15px] rounded-xl hover:brightness-110 active:scale-[.98] transition disabled:opacity-40 shadow-lg shadow-[#f1c517]/20 flex justify-center items-center gap-2'
const IDENTITA = 'w-full py-3.5 rounded-xl flex items-center justify-center gap-2.5 font-bold text-[15px] transition active:scale-[.98] disabled:opacity-50'
const CAMPO = 'block w-full min-w-0 h-12 appearance-none bg-[#111] border border-[#333] text-white text-base px-4 rounded-xl focus:outline-none focus:border-brand placeholder:text-gray-600 transition-colors'

const emailValida = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
const messaggioErrore = (error) => (eErroreCaptcha(error) ? MESSAGGIO_CAPTCHA : (error?.message || TESTI.errori.generico))
// Sign in with Apple solo su iPhone, come nel login: sul sito servirebbero un
// Services ID e una chiave che il progetto non ha, su Android il plugin non c'è.
const suIPhone = () => typeof window !== 'undefined' && !!window?.Capacitor?.isNativePlatform?.() && window?.Capacitor?.getPlatform?.() === 'ios'

export default function Registrati() {
  const aperta = useFunzione('registrazione_aperta')
  const largo = useSchermoLargo()
  const [cerca] = useSearchParams()
  const [passo, setPasso] = useState(cerca.get('passo') === 'account' ? 'account' : 'benvenuto')
  // Lo stesso passo fa entrare tutti: chi è nuovo crea l'account, chi c'è già accede.
  const [modo, setModo] = useState(cerca.get('modo') === 'accedi' ? 'accedi' : 'crea')
  const [dentro, setDentro] = useState(false)

  // Chi ha già una sessione (o la ottiene qui) va nell'app: consenso e iscrizione li chiede `ProtectedRoute`.
  useEffect(() => {
    let vivo = true
    supabase.auth.getSession().then(({ data }) => { if (vivo && data?.session) setDentro(true) }).catch(() => {})
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => { if (s) setDentro(true) })
    return () => { vivo = false; subscription.unsubscribe() }
  }, [])

  // 🔴 Un codice rimasto sul dispositivo da un'altra volta non deve valere: il
  // cancello lo riscatterebbe di nascosto (anche con Apple, che non lo passa).
  // Si tiene solo quello verificato in questa sessione (src/lib/codiceInvito.js).
  useEffect(() => { codiceDiQuestaSessione() }, [])

  // Il benvenuto si è visto qui: l'app non lo ripete (src/lib/benvenuto.js).
  useEffect(() => { if (largo || passo === 'account') segnaBenvenutoVisto() }, [largo, passo])

  if (dentro) return <Navigate to="/" replace />
  // L'interruttore: finché non si sa, niente; spento, il login di sempre (col codice).
  if (aperta === null) return <div className="min-h-[100dvh] bg-[#0B0B0B]" />
  if (!aperta) return <Navigate to="/login" replace />

  // Sul telefono il benvenuto è la prima schermata, come nell'app.
  if (!largo && passo === 'benvenuto') {
    const giaAccount = (
      <p className="text-center text-muted text-sm mt-4">
        {TESTI.giaAccount}{' '}
        <button type="button" onClick={() => { setModo('accedi'); setPasso('account') }} className="text-brand font-semibold">{TESTI.accedi}</button>
      </p>
    )
    return <Benvenuto onInizia={() => { setModo('crea'); setPasso('account') }} sotto={giaAccount} />
  }

  const account = (
    <PassoAccount modo={modo} setModo={setModo} largo={largo} onEntrato={() => setDentro(true)}
      onIndietro={() => setPasso('benvenuto')} />
  )

  // 🔴 Sul telefono il passo sta in un portale fuori da `#root`: il tasto
  // indietro di Android tocca così la sua freccia «Indietro» e torna al
  // benvenuto (src/lib/indietroAndroid.js), come nell'iscrizione.
  if (!largo) {
    return createPortal(
      <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#0B0B0B]" data-registrati>{account}</div>,
      document.body,
    )
  }

  // Sul computer: il benvenuto a sinistra, i passi a destra. Si torna alla landing.
  return (
    <div className="min-h-[100dvh] bg-[#0B0B0B] grid grid-cols-[minmax(0,1fr)_minmax(480px,1fr)]">
      <aside className="relative overflow-hidden border-r border-[#1e1e1e] flex items-center justify-center px-10 xl:px-16 py-12">
        <Timer size={420} aria-hidden="true" className="absolute -left-24 -bottom-24 -rotate-12 text-white opacity-[.03] pointer-events-none" />
        <PannelloBenvenuto centraLogo={false} className="relative w-full max-w-[440px]" />
      </aside>
      <section className="flex items-stretch justify-center">
        {account}
      </section>
    </div>
  )
}

/**
 * Due contenuti nella STESSA cella: si vede quello del modo attivo, l'altro
 * resta invisibile ma occupa il suo posto. La cella è alta quanto il più alto
 * dei due, quindi passare da «Nuovo account» a «Ho già un account» non sposta
 * niente, su nessuna larghezza.
 */
function Scambia({ nuovo, a, b }) {
  return (
    <span className="grid">
      <span className={`[grid-area:1/1] ${nuovo ? '' : 'invisible'}`} aria-hidden={!nuovo}>{a}</span>
      <span className={`[grid-area:1/1] ${nuovo ? 'invisible' : ''}`} aria-hidden={nuovo}>{b}</span>
    </span>
  )
}

function PassoAccount({ modo, setModo, largo, onIndietro, onEntrato }) {
  const T = TESTI.account
  const nuovo = modo === 'crea'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [vedi, setVedi] = useState(false)
  const [errore, setErrore] = useState(null)
  const [invio, setInvio] = useState(null) // 'apple' | 'google' | 'email' | 'recupero'
  const [mailInviata, setMailInviata] = useState(false)
  const navigate = useNavigate()
  const campoPassword = useRef(null)
  // I campi e «Accedi» salgono sopra la tastiera (18/12/2026, segnalato dal committente).
  const { ref: sopraTastiera, aperta: tastieraAperta, stile: stileTastiera, fondo: fondoTastiera } = useSopraLaTastiera()
  const apple = suIPhone()
  // Il codice di un coach o di un centro arrivato in QUESTA sessione (link
  // d'invito, verificato dal login): viaggia col ritorno di Google e della mail,
  // e il cancello lo riscatta. Senza, va bene lo stesso: con la registrazione
  // aperta il codice è facoltativo.
  const codiceInvito = () => codiceDiQuestaSessione()

  const entrato = (metodo) => {
    traccia('accesso', { passo: 'entrato', metodo })
    onEntrato() // → <Navigate to="/" />: da lì consenso e iscrizione
  }

  const prova = async (metodo, chiamata) => {
    setErrore(null)
    setInvio(metodo)
    try {
      await chiamata()
    } catch (error) {
      traccia('accesso', { passo: 'errore', motivo: eErroreCaptcha(error) ? 'captcha' : 'altro' })
      setErrore(nonConfermata(error) ? TESTI.errori.nonConfermata : messaggioErrore(error))
    } finally {
      setInvio(null)
    }
  }

  const conApple = () => prova('apple', async () => {
    const { annullato } = await accediConApple(supabase)
    if (!annullato) entrato('apple')
  })

  // Il ritorno arriva dal deep link (app) o col token nell'hash (sito): lì entra `ProtectedRoute`.
  const conGoogle = () => prova('google', () => accediConGoogle(supabase, { codiceInvito: codiceInvito() }))

  const conEmail = () => {
    chiudiTastiera()
    if (!emailValida(email)) return setErrore(TESTI.errori.email)
    if (password.length < 6) return setErrore(TESTI.errori.password)
    return prova('email', async () => {
      if (!nuovo || mailInviata) {
        const esito = await accediConEmail(supabase, email.trim(), password)
        if (esito === 'entrato') return entrato(mailInviata ? 'registrazione' : 'email')
        return setErrore(TESTI.errori.nonRiconosciuto)
      }
      const esito = await creaAccount(supabase, { email: email.trim(), password, codiceInvito: codiceInvito() })
      if (esito === 'gia_registrata') { setModo('accedi'); return setErrore(TESTI.errori.giaRegistrata) }
      if (esito === 'dentro') return entrato('registrazione')
      setMailInviata(true)
      mostraAlert({ title: 'Controlla la mail', message: TESTI.mail, type: 'success' })
    })
  }

  // «Password dimenticata?»: la mail col link di reset, lo stesso del login
  // (il link riapre il login sulla password nuova).
  const recupero = () => {
    if (!emailValida(email)) return setErrore(TESTI.errori.perRecupero)
    return prova('recupero', async () => {
      await mandaRecuperoPassword(supabase, email.trim())
      mostraAlert({ title: 'Email inviata', message: 'Se l\'indirizzo è corretto, riceverai un link per reimpostare la password.', type: 'success' })
    })
  }

  const cambiaModo = (id) => { setModo(id); setErrore(null); setMailInviata(false) }
  const occupato = !!invio

  return (
    <div className={`min-h-[100dvh] w-full max-w-md mx-auto flex flex-col px-4 ${largo ? 'justify-center py-12' : 'pt-[calc(var(--margine-alto)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]'}`}
      style={fondoTastiera ? { paddingBottom: fondoTastiera } : undefined}>
      {/* Il captcha (Turnstile): invisibile, lo chiedono le chiamate di accessoAzioni. */}
      <Verifica />
      <header className={`flex items-center h-11 ${largo ? 'mb-4' : ''}`}>
        <TastoIndietro onClick={() => (largo ? navigate('/benvenuto') : onIndietro())} />
      </header>

      <main className={`passo-entra flex flex-col px-1 ${largo ? '' : 'flex-1 pt-5'}`}>
        {/* Toggle segmentato dell'app (CLAUDE.md §6): indicatore che trasla. */}
        <div role="tablist" aria-label={T.sopra} className="relative grid grid-cols-2 bg-[#111] p-1.5 rounded-2xl border border-[#333]">
          <span aria-hidden="true" className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-6px)] rounded-xl bg-[#2a2a2a] transition-transform duration-300 ease-out ${nuovo ? '' : 'translate-x-full'}`} />
          {T.modi.map(([id, etichetta]) => (
            <button key={id} type="button" role="tab" aria-selected={modo === id} onClick={() => cambiaModo(id)}
              className={`relative h-10 text-[14px] font-bold transition-colors ${modo === id ? 'text-white' : 'text-gray-400 hover:text-white'}`}>
              {etichetta}
            </button>
          ))}
        </div>

        <h1 className="text-2xl leading-tight font-black tracking-[-.02em] text-white mt-6">
          <Scambia nuovo={nuovo} a={T.titolo} b={T.titoloAccedi} />
        </h1>
        <p className="text-muted text-sm leading-relaxed mt-1.5">
          <Scambia nuovo={nuovo} a={T.sotto} b={T.sottoAccedi} />
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {/* Apple in cima e con lo stesso peso di Google: linea guida 4.8 (LoginUI). */}
          {apple && (
            <button type="button" onClick={conApple} disabled={occupato} className={`${IDENTITA} bg-white text-black hover:brightness-95`}>
              {invio === 'apple' ? <Puntini /> : <><IconaApple /> {T.apple}</>}
            </button>
          )}
          <button type="button" onClick={conGoogle} disabled={occupato} className={`${IDENTITA} bg-[#2a2a2a] border border-[#383838] text-white hover:bg-[#333]`}>
            {invio === 'google' ? <Puntini colore="bg-white/70" /> : <><IconaGoogle /> {T.google}</>}
          </button>
        </div>

        <div className="flex items-center gap-3 my-5" aria-hidden="true">
          <span className="h-px flex-1 bg-[#2a2a2a]" />
          <span className="text-muted text-[13px]">{T.oppure}</span>
          <span className="h-px flex-1 bg-[#2a2a2a]" />
        </div>

        <div className="flex flex-col gap-3">
          <label className="block">
            <span className={ETICHETTA}>{T.email}</span>
            <input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" enterKeyHint="next" value={email}
              onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                // Invio sull'email: se la password c'è già si entra, se no si passa a lei.
                if (password) conEmail(); else campoPassword.current?.focus()
              }}
              placeholder="nome@esempio.it" aria-label={T.email} className={CAMPO} />
          </label>
          <label className="block">
            <span className={ETICHETTA}>{T.password}</span>
            <span className="relative block">
              <input ref={campoPassword} type={vedi ? 'text' : 'password'} autoComplete={nuovo ? 'new-password' : 'current-password'} enterKeyHint="done" value={password}
                onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); conEmail() } }}
                aria-label={T.password} className={`${CAMPO} pr-12`} />
              <button type="button" onClick={() => setVedi(v => !v)} aria-label={vedi ? T.nascondi : T.mostra}
                className="absolute right-1 top-1 w-10 h-10 rounded-lg flex items-center justify-center text-gray-400 hover:text-white">
                {vedi ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>
          {/* Lo stesso spazio nei due modi: l'aiuto per chi è nuovo, il recupero per chi c'è già. */}
          <div className="-mt-1.5 pl-1 text-[13px] leading-5">
            <Scambia nuovo={nuovo}
              a={<span className="text-muted">{T.aiutoPassword}</span>}
              b={<button type="button" onClick={recupero} disabled={occupato} tabIndex={nuovo ? -1 : undefined} className="text-brand font-semibold">{T.dimenticata}</button>} />
          </div>
        </div>

        {/* A tastiera aperta il bottone sta subito sotto i campi, non in fondo:
            in fondo finirebbe sotto la tastiera. */}
        <div ref={sopraTastiera} style={stileTastiera}
          className={`${largo || tastieraAperta ? 'mt-6' : 'mt-auto'} pt-6 flex flex-col gap-2`}>
          <Errore>{errore}</Errore>
          <button type="button" onMouseDown={tieniIlFuoco} onClick={conEmail} disabled={occupato} className={CTA}>
            {invio === 'email' ? <Puntini /> : mailInviata ? T.confermato : nuovo ? T.crea : T.entra}
          </button>
        </div>
      </main>
    </div>
  )
}
