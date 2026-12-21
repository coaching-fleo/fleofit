// Ri-registrazione silenziosa del token push a ogni avvio.
//
// Prima il token veniva salvato SOLO quando l'utente entrava in Impostazioni e
// attivava le notifiche. Ma i token cambiano da soli: reinstallazione, cambio di
// bundle id, aggiornamento dell'app, rotazione decisa da FCM. Quando cambiavano,
// in push_subscriptions restava quello vecchio e l'utente smetteva di ricevere
// le push PER SEMPRE, senza che nessuno se ne accorgesse — la notifica in-app
// continuava ad arrivare, quindi il difetto era invisibile.
//
// Qui non si chiede mai il permesso: se non è già concesso non si fa nulla.
// L'utente decide in Impostazioni, questo si limita a tenere il token fresco.
import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { FCM } from '@capacitor-community/fcm'
import { supabase } from '../supabaseClient'
import { leggiJson, scriviJson } from './offlineQueue'

// «Disattiva notifiche» su questo dispositivo (21/12/2026). Senza questo segno lo
// spegnimento durava fino al prossimo avvio: `rinfrescaTokenPush` vedeva il
// permesso del sistema ancora concesso e rimetteva il token, e le notifiche
// tornavano da sole. Il segno è del dispositivo e dell'utente.
export const chiaveNotificheSpente = (uid) => `pushfit_notifiche_spente_${uid}`
export const notificheSpente = (uid, storage = globalThis.localStorage) =>
  !!uid && leggiJson(chiaveNotificheSpente(uid), false, storage) === true
export function segnaNotificheSpente(uid, spente, storage = globalThis.localStorage) {
  if (!uid || !storage) return
  if (spente) scriviJson(chiaveNotificheSpente(uid), true, storage)
  else { try { storage.removeItem(chiaveNotificheSpente(uid)) } catch { /* niente */ } }
}

/**
 * Spegne le push di QUESTO telefono: cancella solo la sua riga, non quelle degli
 * altri dispositivi della persona (fino al 21/12/2026 le cancellava tutte, pur
 * dicendo «su questo telefono»). Non tocca gli ascolti delle notifiche: quello
 * che apre la pagina giusta al tocco vive in App.jsx e deve restare.
 * Se il token di questo telefono non si legge, si ripiega su tutti i telefoni
 * della persona e lo si dice: `{ tutti: true }`.
 */
export async function spegniNotificheTelefono(client, userId, leggiToken = () => FCM.getToken()) {
  segnaNotificheSpente(userId, true)
  let token
  try { token = (await leggiToken())?.token || null } catch { token = null }
  let q = client.from('push_subscriptions').delete().eq('user_id', userId)
  q = token ? q.eq('endpoint', token) : q.eq('auth', 'capacitor_ios')
  const { error } = await q
  return { error: error ?? null, tutti: !token }
}

// PostgREST: «funzione non trovata». 42883: lo stesso, detto da Postgres.
const FUNZIONE_ASSENTE = ['PGRST202', '42883']

/**
 * Registra il token di questo dispositivo per l'utente.
 *
 * Dal 20/12/2026 passa da `push_registra` (supabase/schema/push_privato_2026-12-20.sql):
 * la tabella non è più aperta a tutti, e la funzione è l'unico modo di passare a
 * chi è entrato un token che sullo stesso telefono era di un altro account.
 * Finché la migrazione non è applicata la funzione non c'è: si torna all'upsert
 * di prima (anche quando la risposta non è un booleano, come nei test e nella demo).
 * @returns {Promise<{ error: object|null }>}
 */
export async function registraTokenPush(client, { userId, endpoint, auth, p256dh }) {
  let r
  try { r = typeof client?.rpc === 'function' ? await client.rpc('push_registra', { p_endpoint: endpoint, p_auth: auth, p_p256dh: p256dh }) : null } catch { r = null }
  const assente = !r || (r.error ? FUNZIONE_ASSENTE.includes(r.error.code) : typeof r.data !== 'boolean')
  if (!assente) return { error: r.error ?? null }
  const { error } = await client.from('push_subscriptions').upsert(
    { user_id: userId, endpoint, auth, p256dh }, { onConflict: 'endpoint' })
  return { error: error ?? null }
}

/**
 * `daUtente`: la persona ha appena acceso le notifiche (foglio, permesso del
 * sistema): il segno «spente» si toglie. Senza, all'avvio, un telefono spento
 * dall'utente resta spento.
 */
export async function rinfrescaTokenPush(userId, { daUtente = false } = {}) {
  if (!Capacitor.isNativePlatform() || !userId) return
  if (daUtente) segnaNotificheSpente(userId, false)
  else if (notificheSpente(userId)) return

  try {
    const permesso = await PushNotifications.checkPermissions()
    if (permesso.receive !== 'granted') return

    const token = await new Promise((resolve) => {
      let risolto = false
      const chiudi = (v) => { if (!risolto) { risolto = true; resolve(v) } }
      PushNotifications.addListener('registration', async (t) => {
        let valore = t.value
        try {
          const fcm = await FCM.getToken()
          if (fcm?.token) valore = fcm.token
        } catch { /* su web o senza FCM si tiene il token APNs */ }
        chiudi(valore)
      }).catch(() => chiudi(null))
      PushNotifications.addListener('registrationError', () => chiudi(null)).catch(() => chiudi(null))
      PushNotifications.register().catch(() => chiudi(null))
      setTimeout(() => chiudi(null), 10000)
    })

    if (!token) return

    await registraTokenPush(supabase, {
      userId,
      endpoint: token,
      auth: 'capacitor_ios',
      p256dh: 'capacitor_ios',
    })

    // Le righe iOS precedenti dello stesso utente puntano a installazioni che
    // non esistono più: lasciarle significa che ogni notifica tenta un invio
    // destinato a fallire, e che i log si riempiono di errori inutili.
    await supabase.from('push_subscriptions')
      .delete()
      .eq('user_id', userId)
      .eq('auth', 'capacitor_ios')
      .neq('endpoint', token)
  } catch {
    // Il token push non è mai un motivo per far fallire l'avvio dell'app.
  }
}
