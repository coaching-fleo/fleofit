// Statistiche d'uso anonime: l'avvio PIGRO di PostHog, la coda e il verbo `traccia`.
// Spec: docs/superpowers/specs/2026-12-09-posthog-design.md (§5, §5.4, §6).
//
// ⚠️ Gemello di `src/lib/sentry.js`: `posthog-js` si importa SOLO qui, con
// `import()`, in un chunk suo. `index` ha un limite di 620 KB (CLAUDE.md §2), e
// questo file ci sta dentro: per questo qui c'è solo il cancello (chi, se,
// quando). Opzioni di PostHog, elenco degli eventi e filtro stanno nel «motore»
// (`motoreStatistiche.js` → `statisticheUso.js`), caricato pigro con posthog-js.
// Si importa la build «slim, senza esterni»: niente autocapture, registrazione,
// sondaggi né heatmap dentro il pacchetto, e nessuno script scaricato a runtime.
//
// 🔴 PostHog si scarica solo quando c'è qualcosa da mandare: interruttore
// `analisi_uso` acceso per chi sta usando l'app, oppure l'imbuto d'accesso
// (`ACCESSO_MISURATO`). Interruttore spento = nessun contatto con PostHog.

import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { statoFunzione, funzioneVisibile } from './funzioniApp'
import { sentryAcceso } from './sentry'
import { MEDIA_DESKTOP } from '../useDesktop'
import { fuoriMisura } from './fuoriMisura'
import { leggiJson, scriviJson } from './offlineQueue'

// La chiave di progetto (`phc_…`) non è un segreto: dice solo DOVE mandare.
// Progetto EU 391650 (09/12/2026). Da sola non accende niente: serve anche
// l'interruttore `analisi_uso` di `funzioni_app` (docs/memoria/statistiche-uso.md).
export const CHIAVE_PROGETTO = 'phc_mdfs76Sorj8sk6KeoUED4sZLwZdHh2G9QMbSsxcXnkLw'

// Spec §5.4: l'imbuto `accesso` parte prima del login, senza interruttore. Si mette
// a `true` SOLO nella versione che esce dopo la pubblicazione della policy (§7).
export const ACCESSO_MISURATO = false

const INTERRUTTORE = 'analisi_uso'
const EMAIL_DEMO = 'demo@fleofit.it'
const MASSIMO_CODA = 50

// Ruoli dell'app → ruoli delle statistiche.
// 🔒 L'admin esce come «coach» (10/12/2026): gli admin sono due o tre persone,
// e un ruolo così piccolo renderebbe riconoscibile chi sta usando l'app.
const RUOLI = { athlete: 'atleta', atleta: 'atleta', coach: 'coach', admin: 'coach' }
export const ruoloPerStatistiche = (ruolo) => RUOLI[ruolo] ?? 'ospite'
const eStaff = (ruolo) => ruolo === 'coach' || ruolo === 'admin'

// 🔒 Opporsi (art. 21 GDPR, 10/12/2026): la scelta «Statistiche d'uso: no» in
// Impostazioni, su questo dispositivo. Vale anche il segnale del browser
// (Global Privacy Control, Do Not Track): è l'unico modo di opporsi per chi non
// ha ancora un account. Con il no, niente parte e PostHog non si scarica.
const CHIAVE_RIFIUTO = 'pushfit_statistiche_no'

/** Il browser chiede di non essere tracciato (GPC o DNT). */
export function rifiutoDalBrowser(nav = globalThis.navigator) {
  try { return nav?.globalPrivacyControl === true || nav?.doNotTrack === '1' } catch { return false }
}

/** La persona ha detto no su questo dispositivo (Impostazioni). */
export const rifiutoScelto = () => leggiJson(CHIAVE_RIFIUTO, false) === true

export const statisticheRifiutate = () => rifiutoScelto() || rifiutoDalBrowser()

/** Da Impostazioni. Con il no si svuota la coda e PostHog dimentica l'id di questa apertura. */
export function impostaRifiutoStatistiche(no) {
  scriviJson(CHIAVE_RIFIUTO, Boolean(no))
  if (no) {
    coda = []
    if (posthog) { try { posthog.reset() } catch { /* niente */ } }
  } else if (avviata && serve()) {
    avviaStatistiche()
  }
}

// 🔒 Il ritorno dall'accesso con Google si ricorda SOLO in memoria (10/12/2026):
// prima c'era un segno in sessionStorage, l'unica scrittura sul dispositivo fatta
// per le statistiche. Sul web la pagina si ricarica e Supabase porta i token
// nell'hash con `provider_token`, che solo un ritorno OAuth ha (non la conferma
// email né il recupero password). Si legge qui, mentre `index` si carica: Supabase
// pulisce l'indirizzo più tardi, dopo il suo lock asincrono. Nell'app la pagina
// non si ricarica: lo segna il bottone (`segnaAttesaGoogle`).
export function ritornoDaOAuth(hash) {
  return typeof hash === 'string' && /(^|[#&])provider_token=/.test(hash)
}
let attesaGoogle = (() => { try { return ritornoDaOAuth(window.location.hash) } catch { return false } })()
export function segnaAttesaGoogle() { attesaGoogle = true }
export function togliAttesaGoogle() { attesaGoogle = false }
/** Vero una volta sola, se si torna da Google e l'imbuto d'accesso è misurato. */
export function consumaRitornoGoogle() {
  const r = attesaGoogle
  attesaGoogle = false
  return r && accessoMisurato
}

// ─── stato del modulo ────────────────────────────────────────────────────────
let caricatore = () => import('posthog-js/dist/module.slim.no-external.js')
const caricaMotore = () => import('./motoreStatistiche')
let ambiente = import.meta.env
let chiave = CHIAVE_PROGETTO
let accessoMisurato = ACCESSO_MISURATO

let utente = null // { ruolo, ruoloReale, email } o null (ospite)
let stato = null // l'interruttore: null finché non è letto
let coda = []
let avviata = false // main.jsx ha chiesto l'avvio (primo fotogramma passato)
let pronto = null
let posthog = null
let motore = null
let versione = null
// L'ultima `schermata_vista` chiesta: su quale indirizzo e, se è stata tenuta, per
// chi (email; null = scartata perché l'utente non era noto). Serve a
// `impostaUtenteStatistiche` per non mandarne una doppia.
let ultimaVista = null

const acceso = () => Boolean(chiave) && sentryAcceso(ambiente)

// 🧪 Modo «a secco» (solo sviluppo): `localStorage.pushfit_statistiche_secco = '1'`
// stampa in console ogni evento GIÀ filtrato, e non scarica né contatta PostHog.
// Funziona anche con la chiave vuota e a prescindere dall'interruttore, per
// vedere gli eventi in `npm run dev`. `import.meta.env.DEV` letto diretto fa sì
// che Vite tolga tutto dal bundle di produzione (si verifica con grep).
function secco() {
  if (!import.meta.env.DEV || ambiente.DEV === false) return false
  try { return localStorage.getItem('pushfit_statistiche_secco') === '1' } catch { return false }
}

function stampaASecco(voce) {
  if (!import.meta.env.DEV) return
  Promise.all([caricaMotore(), leggiVersione()])
    .then(([m, v]) => {
      const ev = m.prepara(voce)
      if (!ev) return
      const uscita = m.filtraInvio({ event: ev.nome, properties: { ...ev.proprieta, versione: v } })
      if (uscita) console.info('[statistiche a secco]', uscita.event, uscita.properties)
    })
    .catch(() => {})
}

// Con l'interruttore a `admin` decide il ruolo VERO, e conta tutto lo staff
// (spec §5): la prova deve coprire anche timer, completamento e «Come stai».
function interruttoreAcceso(u) {
  if (!u || !stato) return false
  return funzioneVisibile(stato, eStaff(u.ruoloReale) ? 'admin' : u.ruoloReale)
}

const serve = () => accessoMisurato || interruttoreAcceso(utente)

/** L'imbuto `accesso` è misurato? (ACCESSO_MISURATO; Login lo chiede prima di mettere il segno di Google.) */
export const misuraAccesso = () => accessoMisurato

// Come `useDesktop`: la versione desktop esiste solo sul web. Un iPad largo
// dentro l'app nativa non è un desktop.
function schermoLargo() {
  try { return !Capacitor.isNativePlatform() && !!window.matchMedia?.(MEDIA_DESKTOP)?.matches } catch { return false }
}

async function leggiVersione() {
  if (!Capacitor.isNativePlatform()) return 'web'
  try { return (await CapacitorApp.getInfo()).version } catch { return null }
}

// Le proprietà comuni (spec §5), fotografate quando l'evento succede. La
// `schermata` la ricava il motore dall'indirizzo (`modelloRotta`).
function comuni(accesso) {
  const ruolo = accesso ? 'ospite' : utente.ruolo
  return {
    ruolo,
    staff: accesso ? false : eStaff(utente.ruoloReale),
    piattaforma: Capacitor.getPlatform(),
    desktop: eStaff(ruolo) && schermoLargo(),
  }
}

// Nome e proprietà passano dall'elenco chiuso nel motore: fuori elenco, non parte.
function cattura(voce) {
  try {
    const ev = motore.prepara(voce)
    if (ev) posthog.capture(ev.nome, { ...ev.proprieta, versione })
  } catch { /* PostHog rotto non rompe l'app */ }
}

// Manda ciò che si può; tiene solo ciò che aspetta ancora l'interruttore.
function invia() {
  const restano = []
  for (const voce of coda) {
    if (voce.accesso || interruttoreAcceso(voce.utente)) {
      if (posthog) cattura(voce)
      else restano.push(voce)
    } else if (!stato) {
      restano.push(voce)
    }
  }
  coda = restano
}

function dopoInterruttore() {
  invia()
  if (avviata && serve()) avviaStatistiche()
}

function leggiInterruttore() {
  statoFunzione(INTERRUTTORE)
    .then((s) => { stato = s; dopoInterruttore() })
    .catch(() => {})
}

/** Chi sta usando l'app. `ruolo` è quello dell'interfaccia, `ruoloReale` quello della tabella staff. */
export function impostaUtenteStatistiche({ ruolo, ruoloReale = null, email = null } = {}) {
  try {
    const prima = utente
    const r = ruoloPerStatistiche(ruolo)
    utente = r === 'ospite' ? null : { ruolo: r, ruoloReale: ruoloReale ?? ruolo, email }
    // Un id anonimo nuovo a ogni cambio di persona: chi entra dopo non si lega a chi è uscito.
    if (prima && (!utente || prima.email !== utente.email) && posthog) {
      try { posthog.reset() } catch { /* niente */ }
    }
    if (utente && utente.email !== EMAIL_DEMO && acceso()) leggiInterruttore()
    // 🔴 La prima `schermata_vista` di ogni apertura (e quella dopo il login) parte
    // quando l'utente non è ancora noto, e `traccia` la scarta. Quando si passa da
    // nessuno, o da un'altra persona, a qualcuno, la si manda qui per la schermata
    // di adesso; non se SchermataVista l'ha già mandata, per questa schermata e
    // questa persona (un passaggio per «ospite» senza cambiare pagina).
    if (utente && (!prima || prima.email !== utente.email)) {
      const qui = window.location.pathname
      const giaMandata = ultimaVista && ultimaVista.percorso === qui && ultimaVista.email === utente.email
      if (!fuoriMisura(qui) && !giaMandata) traccia('schermata_vista')
    }
  } catch { /* le statistiche non rompono mai l'app */ }
}

/**
 * Il verbo unico: sincrono, non lancia mai. Nomi e proprietà passano dall'elenco
 * chiuso (statisticheUso.js) nel motore, prima di uscire: qui si decide solo se.
 * `percorso` (facoltativo): l'indirizzo da cui ricavare la `schermata` quando non è
 * quello di adesso — la schermata appena lasciata (`indietro_subito`) o quella in cui
 * l'imbuto si è aperto. Diventa comunque il modello della rotta, mai l'indirizzo.
 */
export function traccia(nome, proprieta, percorso) {
  try {
    const aSecco = secco()
    if (!aSecco && !acceso()) return
    if (statisticheRifiutate()) return
    if (utente?.email === EMAIL_DEMO) return
    if (typeof nome !== 'string') return
    const accesso = nome === 'accesso'
    const vista = nome === 'schermata_vista'
    const pathname = typeof percorso === 'string' ? percorso : window.location.pathname
    if (vista) ultimaVista = { percorso: pathname, email: null }
    if (aSecco) {
      if (accesso || utente) {
        if (vista && utente) ultimaVista.email = utente.email
        stampaASecco({
          nome,
          proprieta: { ...proprieta },
          comuni: comuni(accesso),
          pathname,
        })
      }
      return
    }
    if (accesso) {
      if (!accessoMisurato) return
    } else {
      if (!utente) return
      if (stato && !interruttoreAcceso(utente)) return
    }
    const voce = {
      nome,
      proprieta: { ...proprieta },
      comuni: comuni(accesso),
      pathname,
      accesso,
      utente,
    }
    if (vista) ultimaVista.email = utente.email
    if (posthog && (accesso || stato)) { cattura(voce); return }
    coda.push(voce)
    if (coda.length > MASSIMO_CODA) coda.shift()
    if (accesso && avviata) avviaStatistiche()
  } catch { /* le statistiche non rompono mai l'app */ }
}

/** Da main.jsx, dopo il primo fotogramma. Scarica PostHog solo se c'è qualcosa da mandare. */
export function avviaStatistiche() {
  if (!acceso()) return Promise.resolve(null)
  avviata = true
  if (pronto) return pronto
  if (statisticheRifiutate() || !serve()) return Promise.resolve(null)
  pronto = Promise.all([caricatore(), caricaMotore(), leggiVersione()])
    .then(([modulo, m, v]) => {
      const ph = m.accendi(modulo, chiave)
      motore = m
      versione = v
      posthog = ph
      invia()
      return ph
    })
    .catch(() => null)
  return pronto
}

// ─── solo per i test ─────────────────────────────────────────────────────────
export function _impostaCaricatore(fn) { caricatore = fn }
export function _impostaPerTest({ env, chiave: k, accessoMisurato: a } = {}) {
  if (env !== undefined) ambiente = env
  if (k !== undefined) chiave = k
  if (a !== undefined) accessoMisurato = a
}
export const _codaStatistiche = () => coda.length
export function azzeraStatistiche() {
  utente = null
  stato = null
  coda = []
  avviata = false
  pronto = null
  posthog = null
  motore = null
  versione = null
  ultimaVista = null
  attesaGoogle = false
}
