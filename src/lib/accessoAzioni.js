// Le chiamate di autenticazione, in UN posto (10/12/2026): le usano il login
// (`src/pages/Login.jsx`) e il passo «Crea il tuo account» della registrazione
// guidata (`src/pages/Registrati.jsx`). Erano dentro `Login`: spostate parola per
// parola, così le due schermate non possono andare ognuna per conto suo
// (captcha, controllo dell'email già registrata, ritorno di Google con il codice).
//
// Qui solo le chiamate e i loro esiti; cosa dire all'utente e dove portarlo lo
// decide chi le chiama. Ognuna lancia l'errore di Supabase così com'è.

import { Browser } from '@capacitor/browser'
import { SignInWithApple } from '@capacitor-community/apple-sign-in'
import { generaNonce, nomeDaApple, annullatoDallUtente } from './appleLogin'
import { conCaptcha } from './captcha'
import { SCHEMA } from './schema'
import { misuraAccesso, segnaAttesaGoogle, togliAttesaGoogle } from './avvioStatistiche'

const nativo = () => typeof window !== 'undefined' && !!window?.Capacitor?.isNativePlatform?.()

/** Dove torna un link di Supabase (conferma, Google, reset): lo schema dell'app o il sito. */
export const indirizzoRitorno = () => (nativo() ? `${SCHEMA}://login-callback` : (typeof window !== 'undefined' ? window.location.origin : ''))

/** Il ritorno con il codice d'invito attaccato, se c'è (il cancello lo riscatta). */
const conCodice = (base, codiceInvito) => (codiceInvito ? `${base}?inviteCode=${codiceInvito}` : base)

/**
 * Sign in with Apple (solo iOS nativo). Torna `{ annullato: true }` se l'utente
 * chiude il foglio di Apple: non è un errore.
 *
 * Il nome arriva SOLO adesso, e mai più: va scritto prima di lasciare la
 * pagina. Se fallisce non si blocca l'accesso — al massimo l'iscrizione parte
 * con i campi vuoti — ma l'errore si logga invece di sparire.
 */
export async function accediConApple(supabase) {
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

    const nome = nomeDaApple(response)
    if (nome) {
      const { error: erroreNome } = await supabase.auth.updateUser({ data: nome })
      if (erroreNome) console.error('Nome da Apple non salvato:', erroreNome.message)
    }
    return { annullato: false }
  } catch (error) {
    if (annullatoDallUtente(error?.message)) return { annullato: true }
    throw error
  }
}

/**
 * Google: nell'app apre il browser di sistema e il ritorno arriva dal deep link
 * (`DeeplinkHandler`), sul sito la pagina se ne va e torna col token nell'hash.
 * `codiceInvito` (o null) viaggia nel ritorno.
 */
export async function accediConGoogle(supabase, { codiceInvito = null } = {}) {
  const redirectTo = conCodice(indirizzoRitorno(), codiceInvito)
  try {
    // In memoria, e solo se l'imbuto è misurato. Serve all'app (la pagina non si
    // ricarica); sul web il ritorno lo riconosce l'hash (avvioStatistiche.js).
    if (misuraAccesso()) segnaAttesaGoogle()
    if (nativo()) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
      })
      if (error) throw error
      if (data?.url) await Browser.open({ url: data.url })
    } else {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, queryParams: { prompt: 'select_account' } },
      })
      if (error) throw error
    }
  } catch (error) {
    togliAttesaGoogle()
    throw error
  }
}

/**
 * Email e password. 🔴 Supabase non dice se un account esiste, ed è voluto
 * (impedisce di enumerare gli indirizzi): password sbagliata e profilo
 * inesistente tornano lo stesso `Invalid login credentials` → `'non_riconosciuto'`.
 * Ogni altro errore si lancia (la mail non ancora confermata: `nonConfermata`).
 * @returns {Promise<'entrato' | 'non_riconosciuto'>}
 */
export async function accediConEmail(supabase, email, password) {
  const { error } = await conCaptcha((captcha) => supabase.auth.signInWithPassword({ email, password, options: captcha }))
  if (!error) return 'entrato'
  if (/invalid login credentials/i.test(error.message || '')) return 'non_riconosciuto'
  throw error
}

/** L'errore di chi entra prima di aver aperto il link della mail di conferma. */
export const nonConfermata = (error) => /not confirmed/i.test(error?.message || '')

/**
 * Crea l'account con email e password.
 * @returns {Promise<'gia_registrata' | 'dentro' | 'mail'>}
 *   `gia_registrata`: per un indirizzo GIÀ registrato Supabase non dà errore
 *   (difesa contro l'enumerazione): torna un utente senza identità e non manda
 *   nessuna mail. Dire «controlla la mail» lì è un'attesa senza fine.
 *   `dentro`: con la conferma via mail spenta la sessione arriva subito.
 *   `mail`: è partita la mail di conferma.
 */
export async function creaAccount(supabase, { email, password, codiceInvito = null, role = 'athlete' }) {
  const { data, error } = await conCaptcha((captcha) => supabase.auth.signUp({
    email,
    password,
    options: { data: { role }, emailRedirectTo: conCodice(indirizzoRitorno(), codiceInvito), ...captcha },
  }))
  if (error) throw error
  if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return 'gia_registrata'
  return data?.session ? 'dentro' : 'mail'
}

/** «Password dimenticata»: la mail col link di reset, che riapre il login sulla password nuova. */
export async function mandaRecuperoPassword(supabase, email) {
  const { error } = await conCaptcha((captcha) => supabase.auth.resetPasswordForEmail(email, { redirectTo: indirizzoRitorno(), ...captcha }))
  if (error) throw error
}
