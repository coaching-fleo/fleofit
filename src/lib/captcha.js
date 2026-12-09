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
  const pubblico = { interattivo: stato.interattivo, haToken: !!stato.token, errore: stato.errore }
  iscritti.forEach((fn) => fn(pubblico))
  if (stato.token) {
    inAttesa.forEach((risolvi) => risolvi(stato.token))
    inAttesa.clear()
  }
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
  if (m.tipo === 'token' && m.token) stato = { ...stato, token: m.token, errore: false }
  else if (m.tipo === 'scaduto') stato = { ...stato, token: null }
  else if (m.tipo === 'errore') stato = { ...stato, token: null, errore: true }
  else if (m.tipo === 'interattivo') stato = { ...stato, interattivo: true }
  else if (m.tipo === 'fatto') stato = { ...stato, interattivo: false }
  else return
  avvisa()
}

/** Il token attuale, o il prossimo che arriva entro `ms`; altrimenti null. */
export function attendiToken(ms = 4000) {
  if (stato.token) return Promise.resolve(stato.token)
  return new Promise((risolvi) => {
    const fine = (valore) => {
      clearTimeout(timer)
      inAttesa.delete(fine)
      risolvi(valore)
    }
    const timer = setTimeout(() => fine(null), ms)
    inAttesa.add(fine)
  })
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
