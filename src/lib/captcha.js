/**
 * Il CAPTCHA dell'accesso (Cloudflare Turnstile), 09/12/2026.
 *
 * Il widget gira in un iframe su https://pushfit.it/verifica (public/verifica.html),
 * perché Turnstile accetta solo domini veri e l'app nativa sta su
 * capacitor://localhost / https://localhost. L'iframe manda i token con
 * postMessage; questo modulo li tiene e li consegna alle chiamate di Supabase
 * Auth (`options.captchaToken`). Lo monta `components/Verifica.jsx`.
 *
 * Regole:
 * - si accettano messaggi SOLO da ORIGINE_VERIFICA;
 * - ogni token si usa UNA volta: dopo la chiamata si chiama `consumaToken`;
 * - senza token entro 4 secondi la chiamata parte senza: finché la protezione
 *   è spenta nel pannello di Supabase non cambia niente.
 *
 * Spec: docs/superpowers/specs/2026-12-09-captcha-turnstile-design.md
 */

export const ORIGINE_VERIFICA = 'https://pushfit.it'
export const URL_VERIFICA = `${ORIGINE_VERIFICA}/verifica`
export const MESSAGGIO_CAPTCHA = 'Non siamo riusciti a verificare che sei una persona. Controlla la connessione e riprova.'

const FONTE = 'pushfit-captcha'

let stato = { token: null, interattivo: false, errore: false }
let rinnovo = null
const iscritti = new Set()
const inAttesa = new Set()

function avvisa() {
  const pubblico = {
    interattivo: stato.interattivo,
    haToken: !!stato.token,
    errore: stato.errore,
    inAttesa: inAttesa.size > 0,
  }
  iscritti.forEach((fn) => fn(pubblico))
}

/** Risolve tutte le chiamate in attesa con `valore` (un token o null). */
function chiudiAttese(valore) {
  ;[...inAttesa].forEach((fine) => fine(valore))
}

/** Il contenuto di un messaggio dell'iframe, o null se non viene da lì. */
export function leggiMessaggio(evento) {
  if (!evento || evento.origin !== ORIGINE_VERIFICA) return null
  const d = evento.data
  if (!d || d.fonte !== FONTE || typeof d.tipo !== 'string') return null
  return d.token ? { tipo: d.tipo, token: d.token } : { tipo: d.tipo }
}

export function riceviMessaggio(evento) {
  const m = leggiMessaggio(evento)
  if (!m) return
  if (m.tipo === 'token' && m.token) {
    stato = { ...stato, token: m.token, errore: false }
    chiudiAttese(m.token)
  } else if (m.tipo === 'scaduto') stato = { ...stato, token: null }
  else if (m.tipo === 'errore') {
    // Una casella che non riesce non deve restare davanti al login.
    stato = { ...stato, token: null, errore: true, interattivo: false }
    chiudiAttese(null)
  } else if (m.tipo === 'interattivo') stato = { ...stato, interattivo: true }
  else if (m.tipo === 'fatto') stato = { ...stato, interattivo: false }
  else return
  avvisa()
}

/**
 * Il token attuale, o il prossimo che arriva entro `ms`; altrimenti null.
 * ⚠️ Mentre Cloudflare chiede la casella l'attesa NON scade: chi sta spuntando
 * non deve vedersi partire la chiamata senza token, e poi il reset del widget
 * sotto il dito. Si esce con il token, con un errore o con `annullaVerifica`.
 */
export function attendiToken(ms = 4000) {
  if (stato.token) return Promise.resolve(stato.token)
  // L'ambiente di prova non monta il widget (Verifica.jsx): niente da aspettare.
  if (import.meta.env.VITE_DEMO === '1') return Promise.resolve(null)
  return new Promise((risolvi) => {
    let timer
    const fine = (valore) => {
      clearTimeout(timer)
      inAttesa.delete(fine)
      risolvi(valore)
    }
    const scadi = () => {
      if (stato.interattivo) { timer = setTimeout(scadi, ms); return }
      fine(null)
      avvisa()
    }
    timer = setTimeout(scadi, ms)
    inAttesa.add(fine)
    avvisa()
  })
}

/** «Annulla» sulla casella: la chiamata parte senza token. */
export function annullaVerifica() {
  chiudiAttese(null)
  avvisa()
}

/** Il widget se ne va (smontato): il suo token non vale più per il prossimo. */
export function dimenticaToken() {
  stato = { ...stato, token: null }
  avvisa()
}

/** Dopo ogni chiamata (riuscita o no): il token è bruciato, se ne chiede un altro. */
export function consumaToken() {
  stato = { ...stato, token: null }
  avvisa()
  if (rinnovo) rinnovo()
}

export function registraRinnovo(fn) {
  rinnovo = fn
  return () => { if (rinnovo === fn) rinnovo = null }
}

export function iscriviti(fn) {
  iscritti.add(fn)
  return () => iscritti.delete(fn)
}

export function opzioniCaptcha(token) {
  return token ? { captchaToken: token } : {}
}

/**
 * Una chiamata di Supabase Auth protetta dal CAPTCHA: aspetta il token (al
 * massimo 4 secondi, poi parte senza), lo passa alla chiamata come
 * `{ captchaToken }` (o `{}`), e dopo — riuscita o no — lo brucia e ne chiede
 * uno nuovo.
 */
export async function conCaptcha(chiamata) {
  const token = await attendiToken()
  try {
    return await chiamata(opzioniCaptcha(token))
  } finally {
    consumaToken()
  }
}

/** Vero per l'errore di Supabase quando il captcha manca o non è valido. */
export function eErroreCaptcha(error) {
  return /captcha/i.test(error?.message || '')
}

/** Solo per i test. */
export function azzeraCaptcha() {
  stato = { token: null, interattivo: false, errore: false }
  rinnovo = null
  iscritti.clear()
  inAttesa.clear()
}
