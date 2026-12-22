import "@supabase/functions-js/edge-runtime.d.ts"
import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "npm:@supabase/supabase-js@2.39.3"
import webpush from "npm:web-push@3.6.7"
import { atletaNotificaCoach, atletiDi, coachPuoSuAtleta, coachDi, destinatariNotificaCoach, idStaff, nienteRipiegoAdmin, nomeCompleto, nomeDi, primoCoachDi, puoModoCron, ruoloStaff, senzaRipiegoAdmin } from "../_shared/staff.ts"
import { fonteAmmessa, TITOLO_REGISTRATO, TITOLO_REGISTRATO_VECCHIO, TITOLO_COLLEGATO, testoNotificaCoach, testoGarminRegistrato, testoSpostatoDalCoach, testoProgrammaAggiornato, perAtleta, daAvvisareSpostamento, idsSpostamento, testoNuovoSingolo, testoNuoviAllenamenti } from "./testi.ts"
import { TITOLO_INVITO, routeInvito, testoInvito, destinatariInvito, invitiAccesi } from "./team.ts"
import { ATTESA_TEST_MS, TITOLO_TEST, TESTO_TEST, ROUTE_TEST, TITOLO_TEST_FALLITA, puoProvareNotifica, dispositivoDi } from "./notificaTest.ts"
import { TITOLO_AVVISO, TITOLO_AVVISO_PROVA, puoInviareAvviso, routeAvviso, destinatariAvviso } from "./avviso.ts"
import { TITOLO_BROADCAST, TITOLO_PROVA, ROUTE_BACHECA, puoInviareBroadcast, puoInviareQuestoMessaggio, anteprima, routeMessaggio, destinatariBroadcast, testoAccettabile, motivoFcm, routeProva } from "./broadcast.ts"
import { memoriaToken, aGruppi } from "./invio.ts"
import { fetchEntro } from "../_shared/rete.ts"
import { notificaSospetto } from "./challenge.ts"
import { compieOggi, giornoDopo, testoAuguri, testoAnno, chiRiceveAnno, avvisiCoachDomani } from './compleanno.ts';
import { saltaPromemoria, avvisiScadenza, oggiRoma, avvisiAnnullate, MODELLO_ROTTA_ANNULLATE } from './centro.ts';
import { promemoriaMattina, promemoriaSera, oraGiusta, type RigaPromemoria } from './promemoria.ts';
import { preferenzeDi, vuolePush, type Categoria } from './preferenze.ts';
import { riepiloghiCoach, AZIONI_NEL_RIEPILOGO, TITOLI_NEL_RIEPILOGO, PREFISSI_NOTA } from './riepilogoCoach.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);


// Identifica chi sta chiamando LEGGENDO I CLAIM DEL JWT, non con auth.getUser().
//
// Con verify_jwt = true la piattaforma Supabase ha GIÀ verificato la firma del
// token prima di eseguire questo codice: a questo punto il payload è autentico e
// si può leggere direttamente. La versione precedente chiamava getUser() e, se
// quella chiamata falliva per qualsiasi motivo, il chiamante risultava "anonimo"
// e un coach legittimo veniva bloccato. È successo in produzione.
//
// Il token della anon key ha role='anon' e nessuna email; quello di un utente
// loggato ha role='authenticated' e l'email. Nei log si vede la differenza.
function leggiClaim(token: string): Record<string, any> | null {
  try {
    const parte = token.split('.')[1];
    if (!parte) return null;
    const b64 = parte.replace(/-/g, '+').replace(/_/g, '/');
    const pieno = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const byte = Uint8Array.from(atob(pieno), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(byte));
  } catch {
    return null;
  }
}

async function identificaChiamante(req: Request): Promise<{ admin: boolean; email: string | null; ruolo: string | null; servizio: boolean; id?: string | null; ruoloStaff?: "admin" | "coach" | null }> {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return { admin: false, email: null, ruolo: null, servizio: false };
  if (token === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) return { admin: true, email: null, ruolo: 'service_role', servizio: true };

  const claim = leggiClaim(token);
  const ruolo = claim?.role ?? null;
  if (ruolo === 'service_role') return { admin: true, email: null, ruolo, servizio: true };
  const email = typeof claim?.email === 'string' ? claim.email.trim().toLowerCase() : null;
  // `sub` è l'id dell'utente: serve a «Prova su di me» per sapere a chi mandarla.
  // La firma del token l'ha già verificata la piattaforma (verify_jwt).
  const id = typeof claim?.sub === 'string' ? claim.sub : null;
  // `admin` vale per tutto lo staff (admin E coach): è il cancello delle modalità
  // riservate. Il ruolo vero viaggia a parte in `ruoloStaff`.
  const ruoloDelloStaff = await ruoloStaff(supabase, email);
  return { admin: ruoloDelloStaff !== null, email, ruolo, servizio: false, id, ruoloStaff: ruoloDelloStaff };
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

webpush.setVapidDetails(
  'mailto:coaching@federicoleo.it', // Inserisci la tua email qui
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!
);

// --- FUNZIONE DI SUPPORTO PER GENERARE TOKEN GOOGLE OAUTH2 ---
// Usa le Web Crypto API native di Deno, aggirando completamente
// i bug di incompatibilità tra Deno e i pacchetti NPM come google-auth-library.
async function getGoogleAccessToken(clientEmail: string, privateKey: string): Promise<{ token: string; durataS: number }> {
  const arrayBufferToBase64Url = (buffer: ArrayBuffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  };

  const header = { alg: 'RS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: clientEmail,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now,
  };

  const unsignedToken = `${arrayBufferToBase64Url(new TextEncoder().encode(JSON.stringify(header)).buffer)}.${arrayBufferToBase64Url(new TextEncoder().encode(JSON.stringify(payload)).buffer)}`;

  const pemContents = privateKey.replace(/-----BEGIN PRIVATE KEY-----/, '').replace(/-----END PRIVATE KEY-----/, '').replace(/\s/g, '');
  const binaryDerString = atob(pemContents);
  const binaryDer = new Uint8Array(binaryDerString.length);
  for (let i = 0; i < binaryDerString.length; i++) {
    binaryDer[i] = binaryDerString.charCodeAt(i);
  }

  const cryptoKey = await crypto.subtle.importKey('pkcs8', binaryDer.buffer, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, new TextEncoder().encode(unsignedToken));
  const signedJwt = `${unsignedToken}.${arrayBufferToBase64Url(signature)}`;

  // Utilizza URLSearchParams per assicurare la corretta formattazione URL-encoded (i "due punti" in urn:ietf vanno convertiti)
  const bodyParams = new URLSearchParams();
  bodyParams.append('grant_type', 'urn:ietf:params:oauth:grant-type:jwt-bearer');
  bodyParams.append('assertion', signedJwt);

  const response = await fetchEntro('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: bodyParams.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`FCM Token Generation Failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  if (!data.access_token) {
    throw new Error(`Google Auth response missing access_token: ${JSON.stringify(data)}`);
  }
  return { token: data.access_token, durataS: Number(data.expires_in) || 3600 };
}

// Inizializzazione Firebase Admin per le notifiche native iOS/Android
const firebaseServiceAccountStr = Deno.env.get('FIREBASE_SERVICE_ACCOUNT') || '{}';
const firebaseServiceAccount = JSON.parse(firebaseServiceAccountStr);

if (firebaseServiceAccount.private_key) {
  // Corregge le andate a capo della chiave privata che spesso si corrompono nei Secret
  firebaseServiceAccount.private_key = firebaseServiceAccount.private_key.replace(/\\n/g, '\n');
}

// Un token per tutte le push, finché è valido (invio.ts).
const tokenGoogle = memoriaToken(() => getGoogleAccessToken(firebaseServiceAccount.client_email, firebaseServiceAccount.private_key));

serve(async (req) => {
  // Gestione della richiesta preflight CORS (inviata dal browser prima della vera richiesta)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Decodifica il body della richiesta per capire se è mattina o sera
    let mode = 'morning'; // 'morning' o 'evening'
    let body: any = {};

    if (req.method === 'POST') {
      body = await req.json().catch(() => ({}));
      if (body.mode) mode = body.mode;
    }

    // ── Controllo di autorizzazione, per modalità ────────────────────────────
    // Prima bastava un JWT valido qualsiasi: un atleta poteva far partire una
    // push a TUTTI gli iscritti, o falsificare una notifica con un record_id
    // altrui.
    //
    // 'coach_notification' resta aperta agli autenticati: è il client
    // DELL'ATLETA a invocarla quando completa un workout o lascia una nota.
    //
    // 'morning' e 'evening' sono in OSSERVAZIONE, non bloccate: il cron è
    // configurato dentro Supabase e non sappiamo con quale identità invochi.
    // Bloccarle alla cieca spegnerebbe i promemoria di tutti gli atleti.
    // Controllare i log della funzione: se le esecuzioni pianificate risultano
    // 'servizio' o admin, mettere APPLICA_CONTROLLO_CRON = true.
    // ⚠️ 25/08/2026 — TUTTO IN OSSERVAZIONE, NIENTE VIENE BLOCCATO.
    // Subito dopo il primo deploy con il controllo attivo è stato segnalato che
    // l'assegnazione di un workout non faceva più arrivare la push. Non sappiamo
    // ancora se la causa sia questo controllo o altro: fino a prova contraria il
    // servizio viene prima. La funzione logga l'esito che AVREBBE avuto, così i
    // log dicono se era lei senza che nessun atleta resti senza notifiche.
    const APPLICA_CONTROLLO_CRON = true;
    const APPLICA_CONTROLLO_ADMIN = true;
    const chiamante = await identificaChiamante(req);
    const soloAdmin = ['immediate', 'athlete_moved', 'voice_note', 'broadcast', 'broadcast_prova', 'notifica_test', 'avviso'];
    const modiCron = ['morning', 'evening'];

    console.log(`send-reminders: mode='${mode}' ruolo=${chiamante.ruolo ?? 'nessuno'} email=${chiamante.email ?? 'nessuna'} admin=${chiamante.admin}`);

    // 'broadcast' è più stretto: l'account demo è admin ma non deve notificare tutti.
    // 'broadcast_prova' segue la stessa regola: il demo non manda niente, nemmeno a sé.
    // 'team_invito' (Team, 06/11/2026) segue la stessa regola: staff, mai il demo.
    // 'athlete_moved' come la bacheca: il demo (App Review) non notifica nessuno.
    if ((mode === 'broadcast' || mode === 'broadcast_prova' || mode === 'team_invito' || mode === 'athlete_moved') && !puoInviareBroadcast(chiamante.email, chiamante.ruoloStaff ?? null)) {
      console.warn(`send-reminders: '${mode}' NON autorizzata per ${chiamante.email ?? 'anonimo'}`);
      return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (soloAdmin.includes(mode) && !chiamante.admin) {
      console.warn(`send-reminders: '${mode}' NON autorizzata per ${chiamante.email ?? 'anonimo'} (blocco attivo: ${APPLICA_CONTROLLO_ADMIN})`);
      if (APPLICA_CONTROLLO_ADMIN) {
        return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    if (modiCron.includes(mode)) {
      // Terza via oltre all'admin e al token di servizio: un segreto condiviso.
      // Serve quando il cron invoca con la anon key — in quel caso l'identità nel
      // JWT non basta, perché quella chiave ce l'ha chiunque abbia il bundle JS.
      // Si imposta con: supabase secrets set CRON_SECRET=<valore lungo e casuale>
      // e si aggiunge alla chiamata del cron l'header x-cron-secret.
      // Se CRON_SECRET non è impostato, questa via è semplicemente disattivata.
      const segretoAtteso = Deno.env.get('CRON_SECRET');
      const segretoRicevuto = req.headers.get('x-cron-secret');
      const daCron = !!segretoAtteso && segretoRicevuto === segretoAtteso;

      const origine = daCron ? 'segreto cron'
        : chiamante.servizio ? 'token di servizio'
        : (chiamante.email ?? 'anonimo');
      console.log(`send-reminders: '${mode}' invocata da ${origine} (admin=${chiamante.admin}, segreto=${daCron})`);

      // Solo admin vero, servizio o segreto: un coach (oggi chiunque, con la
      // registrazione aperta) non manda i promemoria a tutti (C1, 09/12/2026).
      if (APPLICA_CONTROLLO_CRON && !puoModoCron(chiamante, daCron)) {
        return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // L'ora italiana (21/12/2026, `promemoria.ts`): il cron chiama due volte
      // con `ora` e passa solo la chiamata giusta, d'inverno e d'estate. Qui,
      // PRIMA di tutto il giro: compleanni e scadenze del centro partirebbero
      // due volte. Senza `ora` (le prove da Impostazioni) si va avanti.
      if (!oraGiusta(body.ora)) {
        console.log(`send-reminders: '${mode}' saltato, non sono le ${body.ora} in Italia`);
        return new Response(JSON.stringify({ success: true, saltato: 'ora' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
    }


// Helper per inviare la notifica in base al tipo di token (con ID notifica nascosto)
    // Torna l'esito della consegna a FCM / Web Push: { ok, motivo }. Gli altri modi
    // lo ignorano; «Prova su di me» lo usa per dire la verità («mandata» solo se
    // FCM l'ha accettata, altrimenti il perché — es. THIRD_PARTY_AUTH_ERROR delle
    // build Debug `.dev`, docs/memoria/database.md).
    // Le notifiche per categoria (21/12/2026, preferenze.ts): dei dispositivi si
    // tengono quelli di chi non ha spento la categoria. La riga nella campanella
    // si scrive comunque: qui si decide solo il suono sul telefono.
    const conPreferenza = async (subs: any[] | null | undefined, categoria: Categoria): Promise<any[]> => {
      const lista = subs ?? [];
      if (lista.length === 0) return lista;
      const pref = await preferenzeDi(supabase, lista.map((s: any) => s.user_id));
      return lista.filter((s: any) => vuolePush(pref.get(s.user_id), categoria));
    };

    const sendPush = async (sub: any, title: string, bodyMsg: string, route: string = '/', notifId?: string): Promise<{ ok: boolean; motivo?: string }> => {
      try {
        if (sub.auth === 'capacitor_ios') {
          if (firebaseServiceAccount.client_email && firebaseServiceAccount.private_key) {
            const accessToken = await tokenGoogle.prendi();

            // Calcola il nuovo contatore per il badge e aggiorna il DB in background
            const newBadgeCount = (sub.badge_count || 0) + 1;
            supabase.from('push_subscriptions').update({ badge_count: newBadgeCount }).eq('id', sub.id).then();

            const res = await fetchEntro(
              `https://fcm.googleapis.com/v1/projects/${firebaseServiceAccount.project_id.trim()}/messages:send`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${accessToken.trim()}`
                },
                body: JSON.stringify({
                  message: {
                    token: sub.endpoint,
                    notification: { title: title, body: bodyMsg },
                    data: { route: route, notif_id: notifId || '' },
                    apns: {
                      payload: {
                        aps: {
                          badge: newBadgeCount,
                          sound: "default"
                        }
                      }
                    }
                  },
                }),
              }
            );
            if (!res.ok) {
              const errorText = await res.text();
              if (res.status === 401) tokenGoogle.dimentica();
              // Si cancella il token SOLO quando FCM dice che è morto.
              // Prima si cancellava anche su INVALID_ARGUMENT, che invece
              // significa quasi sempre richiesta malformata o token registrato
              // in un ambiente APNs diverso da quello configurato su Firebase
              // (tipico delle build lanciate da Xcode, che usano il sandbox).
              // Così un problema di CONFIGURAZIONE disiscriveva l'utente dalle
              // push per sempre, in silenzio.
              const tokenMorto = res.status === 404
                || errorText.includes('UNREGISTERED')
                || errorText.includes('NOT_FOUND');
              if (tokenMorto) {
                console.warn(`FCM: token morto, rimosso (sub ${sub.id}): ${errorText}`);
                await supabase.from('push_subscriptions').delete().eq('id', sub.id);
              } else {
                console.error(`FCM ${res.status} per sub ${sub.id} — token CONSERVATO: ${errorText}`);
              }
              return { ok: false, motivo: motivoFcm(res.status, errorText) };
            }
            return { ok: true };
          }
          console.error("Firebase Service Account mancante o non valido.");
          return { ok: false, motivo: 'FIREBASE_NON_CONFIGURATO' };
        }
        const pushSubscription = { endpoint: sub.endpoint, keys: { auth: sub.auth, p256dh: sub.p256dh } };
        const payload = JSON.stringify({ title, body: bodyMsg, url: route });
        await webpush.sendNotification(pushSubscription, payload);
        return { ok: true };
      } catch (error: any) {
        console.error('Errore invio notifica a', sub.endpoint, error);
        if (error.statusCode === 404 || error.statusCode === 410) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id);
        }
        return { ok: false, motivo: String(error?.statusCode ?? error?.message ?? 'ERRORE') };
      }
    };

    // ==========================================
    // MODALITÀ VOICE NOTE (Nuova nota vocale)
    // ==========================================
    if (mode === 'voice_note' && body.record_id) {
      console.log(`Notifica per nuova voice note (AW ID: ${body.record_id})`);
      
      const { data: assignment, error: awError } = await supabase
        .from('athlete_workouts')
        .select(`athlete_id, workout_id, workouts(title, sections)`)
        .eq('id', body.record_id)
        .maybeSingle();

      // maybeSingle e non single: con single() una riga sparita (assegnazione
      // eliminata fra la creazione e la notifica) fa lanciare la funzione e
      // restituire 500. Qui non c'è niente da notificare, non c'è un errore.
      if (awError) throw awError;
      if (!assignment) {
        console.warn(`Assegnazione ${body.record_id} non trovata: niente da notificare.`);
        return new Response(JSON.stringify({ skipped: 'assegnazione non trovata' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Un coach notifica solo i SUOI atleti (registrazione aperta): non un
      // record_id qualsiasi. Admin e servizio restano liberi.
      if (chiamante.ruoloStaff === 'coach' && !chiamante.servizio) {
        let suoi: string[] = [];
        try { suoi = chiamante.id ? await atletiDi(supabase, chiamante.id) : []; }
        catch (e) { console.error('voice_note: atleti del coach non leggibili, rifiutato', e); }
        if (!coachPuoSuAtleta(chiamante.id, assignment.athlete_id, suoi)) {
          console.warn(`voice_note: coach ${chiamante.email} su un atleta non suo, rifiutato`);
          return new Response(JSON.stringify({ error: 'Atleta non tuo' }), {
            status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      const { data: subscriptions, error: subError } = await supabase
        .from('push_subscriptions')
        .select('*')
        .eq('user_id', assignment.athlete_id);

      if (subError) throw subError;

      // Testi riscritti il 21/12/2026 (review delle notifiche, punto 5).
      const title = "Nuova nota vocale";
      const bodyMsg = `Il coach ti ha lasciato una nota vocale su ${(assignment.workouts as any).title}.`;
      const route = `/workout/${assignment.workout_id}?athlete_id=${assignment.athlete_id}`;

      const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert({
        user_id: assignment.athlete_id,
        title,
        message: bodyMsg,
        route
            }).select();

      if (dbErr) console.error("Errore DB (voice_note):", dbErr);
            const notifId = dbNotifs && dbNotifs.length > 0 ? dbNotifs[0].id : undefined;


      const notifications = [];
      for (const sub of await conPreferenza(subscriptions, 'dal_coach')) {
        notifications.push(sendPush(sub, title, bodyMsg, route, notifId));
      }
      await Promise.all(notifications);
      return new Response(JSON.stringify({ success: true, sent: notifications.length }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // MODALITÀ BROADCAST_PROVA («Prova su di me»)
    // ==========================================
    // La push del «Messaggio a tutti» mandata SOLO ai dispositivi del coach che la
    // chiede. Il messaggio non viene salvato in `messaggi_coach`: nessun atleta lo
    // vede, né in bacheca né in Home. Una riga in `notifications` per il coach, così
    // si prova anche il centro notifiche e il badge che torna a zero aprendo la bacheca.
    if (mode === 'broadcast_prova') {
      const testo = testoAccettabile(body.testo);
      if (!testo || !chiamante.id) {
        return new Response(JSON.stringify({ error: 'Testo o utente mancante' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const route = routeProva(body.prova_id);
      const { data: notif, error: dbErr } = await supabase.from('notifications')
        .insert({ user_id: chiamante.id, title: TITOLO_PROVA, message: testo, route })
        .select().maybeSingle();
      if (dbErr) throw dbErr;
      const { data: subscriptions, error: subError } = await supabase
        .from('push_subscriptions').select('*').eq('user_id', chiamante.id);
      if (subError) throw subError;
      const esiti = await Promise.all((subscriptions || []).map((sub: any) =>
        sendPush(sub, TITOLO_PROVA, anteprima(testo), route, notif?.id)));
      // sent = dispositivi iscritti (0 = nessuno); consegnate = accettate da FCM / Web Push;
      // motivi = i rifiuti, senza doppioni, per dire al coach PERCHÉ non è arrivata.
      const consegnate = esiti.filter((e) => e.ok).length;
      const motivi = [...new Set(esiti.filter((e) => !e.ok).map((e) => e.motivo || 'ERRORE'))];
      return new Response(JSON.stringify({ success: true, sent: (subscriptions || []).length, consegnate, motivi }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // NOTIFICA DI PROVA (solo admin, solo questo telefono, dopo 5 secondi)
    // ==========================================
    // L'app manda il token del telefono da cui parte la richiesta; si risponde
    // subito e la push parte dopo, in sottofondo (EdgeRuntime.waitUntil), così
    // chi prova può chiudere l'app. notificaTest.ts spiega il resto.
    if (mode === 'notifica_test') {
      if (!puoProvareNotifica(chiamante)) {
        return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: iscrizioni, error: subError } = await supabase
        .from('push_subscriptions').select('*').eq('user_id', chiamante.id);
      if (subError) throw subError;
      const sub = dispositivoDi(iscrizioni, chiamante.id!, body.endpoint);
      if (!sub) {
        console.warn(`notifica_test: dispositivo non iscritto per ${chiamante.email}`);
        return new Response(JSON.stringify({ error: 'dispositivo_sconosciuto' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const lavoro = (async () => {
        await new Promise((r) => setTimeout(r, ATTESA_TEST_MS));
        const esito = await sendPush(sub, TITOLO_TEST, TESTO_TEST, ROUTE_TEST);
        console.log(`notifica_test: ${chiamante.email} sub ${sub.id} → ${esito.ok ? 'consegnata' : esito.motivo}`);
        if (!esito.ok) {
          await supabase.from('notifications').insert({
            user_id: chiamante.id, title: TITOLO_TEST_FALLITA,
            message: `Firebase l'ha rifiutata: ${esito.motivo ?? 'motivo sconosciuto'}`, route: '/settings',
          });
        }
      })().catch((e) => console.error('notifica_test:', e));
      // deno-lint-ignore no-explicit-any
      const runtime = (globalThis as any).EdgeRuntime;
      if (typeof runtime?.waitUntil === 'function') runtime.waitUntil(lavoro);
      else await lavoro;
      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // AVVISO DELL'APP (10/12/2026): firmato PUSHFIT, a tutti (atleti e staff).
    // Solo admin. Con `prova: true` va solo ai dispositivi di chi lo manda.
    // Il dedup è sulla route (`/?avviso=<id>`): un «Riprova» con lo stesso id
    // non rimanda la push a chi l'ha già.
    // ==========================================
    if (mode === 'avviso') {
      if (!puoInviareAvviso(chiamante.email, chiamante.ruoloStaff ?? null) || !chiamante.id) {
        return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const testo = testoAccettabile(body.testo);
      const route = routeAvviso(body.avviso_id);
      if (!testo || !route) {
        return new Response(JSON.stringify({ error: 'Testo o id mancante' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const prova = body.prova === true;
      const titolo = prova ? TITOLO_AVVISO_PROVA : TITOLO_AVVISO;
      let destinatari: string[];
      if (prova) {
        destinatari = [chiamante.id];
      } else {
        const { data: atleti, error: atlErr } = await supabase.from('athletes').select('id, deleted_at');
        if (atlErr) throw atlErr;
        const { data: gia, error: giaErr } = await supabase.from('notifications').select('user_id').eq('route', route);
        if (giaErr) throw giaErr;
        // Senza la lista dello staff i coach resterebbero fuori: meglio fermarsi e far riprovare.
        const staff = (await idStaff(supabase)).tutti;
        destinatari = destinatariAvviso(atleti || [], {
          staff,
          coachingId: '0118e43f-8791-4fd6-8032-bee028334c99',
          giaNotificati: (gia || []).map((r: any) => r.user_id),
        });
      }
      if (destinatari.length === 0) {
        return new Response(JSON.stringify({ success: true, sent: 0, dispositivi: 0 }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert(
        destinatari.map((user_id) => ({ user_id, title: titolo, message: testo, route })),
      ).select();
      if (dbErr) throw dbErr;
      const idPerUtente = new Map<string, string>((dbNotifs || []).map((n: any) => [n.user_id, n.id]));
      // `.in` con migliaia di id allungherebbe troppo l'URL: a pezzi da 200.
      const subscriptions: any[] = [];
      for (let i = 0; i < destinatari.length; i += 200) {
        const { data, error } = await supabase.from('push_subscriptions').select('*').in('user_id', destinatari.slice(i, i + 200));
        if (error) throw error;
        subscriptions.push(...(data || []));
      }
      const testoPush = anteprima(testo);
      const esiti = await Promise.all(subscriptions.map((sub: any) =>
        sendPush(sub, titolo, testoPush, route, idPerUtente.get(sub.user_id))));
      const consegnate = esiti.filter((e) => e.ok).length;
      const motivi = [...new Set(esiti.filter((e) => !e.ok).map((e) => e.motivo || 'ERRORE'))];
      console.log(`send-reminders: avviso${prova ? ' (prova)' : ''} di ${chiamante.email}: ${destinatari.length} persone, ${subscriptions.length} dispositivi, ${consegnate} consegnate`);
      return new Response(JSON.stringify({ success: true, sent: destinatari.length, dispositivi: subscriptions.length, consegnate, motivi }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // LEZIONI ANNULLATE (orario guidato del Centro): una push per persona ai
    // prenotati. Non è in `soloAdmin`: la chiama anche il titolare o il coach del
    // centro, che non sono admin. Siccome qui si usa il client di servizio, l'
    // autorizzazione è fatta a mano: admin, oppure titolare/coach di QUEL centro.
    // ==========================================
    if (mode === 'lezioni_annullate') {
      const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      const centroId = typeof body.centro_id === 'string' ? body.centro_id : '';
      const ids: string[] = Array.isArray(body.lezione_ids) ? body.lezione_ids.filter((x: unknown) => typeof x === 'string').slice(0, 500) : [];
      if (!centroId || ids.length === 0) return json({ error: 'Centro o lezioni mancanti' }, 400);
      let autorizzato = chiamante.servizio || chiamante.ruoloStaff === 'admin';
      if (!autorizzato && chiamante.id) {
        const { data: membro, error: memErr } = await supabase.from('centro_membri').select('ruolo')
          .eq('centro_id', centroId).eq('utente_id', chiamante.id).in('ruolo', ['titolare', 'coach']).limit(1);
        if (memErr) throw memErr;
        autorizzato = (membro || []).length > 0;
      }
      if (!autorizzato) {
        console.warn(`send-reminders: 'lezioni_annullate' NON autorizzata per ${chiamante.email ?? 'anonimo'}`);
        return json({ error: 'Non autorizzato' }, 403);
      }
      // Solo le lezioni di quel centro davvero annullate: un id altrui non conta.
      const { data: lezioni, error: lezErr } = await supabase.from('centro_lezioni')
        .select('id, classe_id, data, ora').eq('centro_id', centroId).eq('annullata', true).in('id', ids);
      if (lezErr) throw lezErr;
      if (!lezioni || lezioni.length === 0) return json({ success: true, sent: 0, dispositivi: 0 });
      const classiIds = [...new Set(lezioni.map((l: any) => l.classe_id))];
      const { data: classi, error: claErr } = await supabase.from('centro_classi').select('id, nome').in('id', classiIds);
      if (claErr) throw claErr;
      const nomiClasse = new Map<string, string>((classi || []).map((c: any) => [c.id, c.nome]));
      const { data: pren, error: prenErr } = await supabase.from('centro_prenotazioni')
        .select('lezione_id, atleta_id').in('lezione_id', lezioni.map((l: any) => l.id));
      if (prenErr) throw prenErr;
      const utenti = [...new Set((pren || []).map((p: any) => p.atleta_id))];
      const gia: any[] = [];
      for (let i = 0; i < utenti.length; i += 200) {
        const { data, error } = await supabase.from('notifications').select('user_id, route')
          .like('route', MODELLO_ROTTA_ANNULLATE).in('user_id', utenti.slice(i, i + 200));
        if (error) throw error;
        gia.push(...(data || []));
      }
      const avvisi = avvisiAnnullate(
        centroId,
        lezioni.map((l: any) => ({ id: l.id, data: l.data, ora: l.ora, nome: nomiClasse.get(l.classe_id) || 'La lezione' })),
        pren || [], gia,
      );
      if (avvisi.length === 0) return json({ success: true, sent: 0, dispositivi: 0 });
      const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert(
        avvisi.map((a) => ({ user_id: a.utente, title: a.titolo, message: a.corpo, route: a.route })),
      ).select();
      if (dbErr) throw dbErr;
      const idPerUtente = new Map<string, string>((dbNotifs || []).map((n: any) => [n.user_id, n.id]));
      const perUtente = new Map(avvisi.map((a) => [a.utente, a]));
      const subscriptions: any[] = [];
      for (let i = 0; i < avvisi.length; i += 200) {
        const { data, error } = await supabase.from('push_subscriptions').select('*').in('user_id', avvisi.slice(i, i + 200).map((a) => a.utente));
        if (error) throw error;
        subscriptions.push(...(data || []));
      }
      const esiti = await Promise.all(subscriptions.map((sub: any) => {
        const a = perUtente.get(sub.user_id)!;
        return sendPush(sub, a.titolo, a.corpo, a.route, idPerUtente.get(sub.user_id));
      }));
      const consegnate = esiti.filter((e) => e.ok).length;
      console.log(`send-reminders: lezioni_annullate centro ${centroId}: ${avvisi.length} persone, ${subscriptions.length} dispositivi, ${consegnate} consegnate`);
      return json({ success: true, sent: avvisi.length, dispositivi: subscriptions.length, consegnate });
    }

    // ==========================================
    // MODALITÀ BROADCAST (Messaggio a tutti)
    // ==========================================
    if (mode === 'broadcast' && body.record_id) {
      const { data: messaggio, error: msgErr } = await supabase
        .from('messaggi_coach')
        .select('*') // `*`: la colonna `destinatari` può non esistere ancora (= 'miei')
        .eq('id', body.record_id)
        .maybeSingle();
      if (msgErr) throw msgErr;
      if (!messaggio) {
        return new Response(JSON.stringify({ error: 'Messaggio non trovato' }), {
          status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      // Solo l'autore (o un admin) fa partire le push di un messaggio: il
      // record_id viaggia nel corpo, e un coach non rilancia quello di un altro.
      if (!puoInviareQuestoMessaggio(messaggio.autore ?? null, chiamante)) {
        console.warn(`send-reminders: broadcast di un messaggio altrui rifiutato per ${chiamante.email ?? 'anonimo'}`);
        return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const route = routeMessaggio(messaggio.id);
      const { data: atleti, error: atlErr } = await supabase.from('athletes').select('id, deleted_at');
      if (atlErr) throw atlErr;
      // Chi ha già la notifica di questo messaggio (rinvio dopo un errore): non la riceve due volte.
      const { data: gia, error: giaErr } = await supabase.from('notifications').select('user_id').eq('route', route);
      if (giaErr) throw giaErr;

      // Gli altri coach non sono destinatari, anche se hanno una riga athletes.
      // Se listUsers fallisce si prosegue SENZA questo filtro (come i promemoria):
      // meglio una notifica di troppo a un coach che nessuna agli atleti.
      let idAdmin: string[] = [];
      try {
        idAdmin = (await idStaff(supabase)).tutti;
      } catch (e) {
        console.error('Broadcast: lista admin non leggibile, invio SENZA escludere i coach.', e);
      }

      // Solo un admin può scrivere a tutti; il coach (e un admin che sceglie «i miei
      // atleti») raggiunge solo i suoi. Una riga senza `destinatari` (colonna non
      // ancora creata) vale 'miei': nel dubbio non si manda a tutti.
      // Se coach_atleti non si legge, NON si risponde «nessun destinatario» come se
      // fosse andata bene: errore, e il client offre «Riprova» (il dedup sulle
      // notifiche già scritte rende il nuovo tentativo sicuro).
      let ammessi: string[] | 'tutti';
      try {
        ammessi = (messaggio.destinatari === 'tutti' && chiamante.ruoloStaff === 'admin')
          ? 'tutti'
          : await atletiDi(supabase, messaggio.autore);
      } catch (e) {
        console.error('Broadcast: atleti del coach non leggibili', e);
        return new Response(JSON.stringify({ success: false, error: 'Atleti del coach non leggibili' }), {
          status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (Array.isArray(ammessi) && ammessi.length === 0) {
        return new Response(JSON.stringify({ success: true, sent: 0, inviati: 0, motivo: 'nessun destinatario' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      // Un messaggio «tutti» di un admin raggiunge anche gli atleti liberi (iscritti da
      // soli, senza coach): l'admin vede tutto (decisione del committente, 10/12/2026).
      const destinatari = destinatariBroadcast(atleti || [], {
        ammessi,
        mittenteId: messaggio.autore,
        escludi: idAdmin,
        // Account nascosto del coach: stesso id di COACHING_ID in src/lib/constants.js
        // (index.ts non può importare da src).
        coachingId: '0118e43f-8791-4fd6-8032-bee028334c99',
        giaNotificati: (gia || []).map((r: any) => r.user_id),
      });
      const saltati = (atleti || []).length - destinatari.length;
      if (destinatari.length === 0) {
        return new Response(JSON.stringify({ success: true, sent: 0, saltati }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      // Una riga per atleta, anche senza dispositivo iscritto: la bacheca la legge da qui.
      const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert(
        destinatari.map((user_id) => ({ user_id, title: TITOLO_BROADCAST, message: messaggio.testo, route })),
      ).select();
      // Senza le righe il dedup non funziona: se l'insert fallisce ci si ferma (500) PRIMA di pushare,
      // così un nuovo tentativo non rimanda la push a tutti.
      if (dbErr) throw dbErr;
      const idPerUtente = new Map<string, string>((dbNotifs || []).map((n: any) => [n.user_id, n.id]));

      const { data: subscriptions, error: subError } = await supabase
        .from('push_subscriptions')
        .select('*')
        .in('user_id', destinatari);
      if (subError) throw subError;

      const testoPush = anteprima(messaggio.testo);
      await Promise.all((await conPreferenza(subscriptions, 'dal_coach')).map((sub: any) =>
        sendPush(sub, TITOLO_BROADCAST, testoPush, route, idPerUtente.get(sub.user_id))));
      // sent = notifiche scritte (righe); saltati = righe athletes non destinatarie.
      return new Response(JSON.stringify({ success: true, sent: destinatari.length, saltati }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // MODALITÀ TEAM_INVITO (Team, 06/11/2026)
    // ==========================================
    // L'invito in un team: una riga in `notifications` più la push, solo agli
    // atleti ANCORA invitati (docs/superpowers/specs/2026-11-06-team-design.md §5).
    // Lo può chiedere solo il coach del team, o un admin.
    if (mode === 'team_invito' && body.team_id) {
      const { data: team, error: teamErr } = await supabase
        .from('team').select('id, nome, coach_id').eq('id', body.team_id).maybeSingle();
      if (teamErr) throw teamErr;
      if (!team) {
        return new Response(JSON.stringify({ error: 'Team non trovato' }), {
          status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (chiamante.ruoloStaff !== 'admin' && team.coach_id !== chiamante.id) {
        console.warn(`send-reminders: team_invito di un team altrui rifiutato per ${chiamante.email ?? 'anonimo'}`);
        return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      // Con l'interruttore non su «tutti» l'atleta non vedrebbe l'invito: niente push.
      const { data: funzione } = await supabase.from('funzioni_app').select('stato').eq('nome', 'team').maybeSingle();
      if (!invitiAccesi(funzione?.stato)) {
        return new Response(JSON.stringify({ success: true, sent: 0, motivo: 'funzione non accesa per tutti' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const route = routeInvito(team.id);
      const { data: righe, error: rErr } = await supabase
        .from('team_membri').select('atleta_id, stato, invitato_il').eq('team_id', team.id);
      if (rErr) throw rErr;
      const { data: gia, error: giaErr } = await supabase.from('notifications').select('user_id, created_at').eq('route', route);
      if (giaErr) throw giaErr;
      const richiesti: string[] = Array.isArray(body.atleta_ids) ? body.atleta_ids : [];
      const destinatari = destinatariInvito(righe || [], richiesti, gia || []);
      if (destinatari.length === 0) {
        return new Response(JSON.stringify({ success: true, sent: 0 }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const { data: coachRiga } = await supabase.from('athletes').select('name, surname').eq('id', team.coach_id).maybeSingle();
      const nomeCoach = `${coachRiga?.name ?? ''} ${coachRiga?.surname ?? ''}`.trim() || 'Il tuo coach';
      const testo = testoInvito(nomeCoach, team.nome);
      const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert(
        destinatari.map((user_id) => ({ user_id, title: TITOLO_INVITO, message: testo, route })),
      ).select();
      // Senza le righe il dedup non funziona: ci si ferma PRIMA di pushare.
      if (dbErr) throw dbErr;
      const idPerUtente = new Map<string, string>((dbNotifs || []).map((n: any) => [n.user_id, n.id]));
      const { data: subscriptions, error: subError } = await supabase
        .from('push_subscriptions').select('*').in('user_id', destinatari);
      if (subError) throw subError;
      await Promise.all((subscriptions || []).map((sub: any) =>
        sendPush(sub, TITOLO_INVITO, testo, route, idPerUtente.get(sub.user_id))));
      return new Response(JSON.stringify({ success: true, sent: destinatari.length }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // MODALITÀ CHALLENGE_SOSPETTO (PUSHFIT CHALLENGE, 14/12/2026)
    // ==========================================
    // La chiede l'atleta stesso dopo aver salvato un tempo sotto soglia: NON è
    // fra le modalità solo-staff. La verifica è dentro `notificaSospetto`: rilegge
    // il risultato e manda solo se è sospetto e di chi chiama. Agli admin, mai al coach.
    if (mode === 'challenge_sospetto') {
      const risultatoId = typeof body.risultato_id === 'string' ? body.risultato_id : '';
      if (!risultatoId || !chiamante.id) {
        return new Response(JSON.stringify({ skipped: 'richiesta incompleta' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const esito = await notificaSospetto(supabase, risultatoId, chiamante.id,
        async (destinatari, titolo, corpo, route, idPerUtente) => {
          const { data: iscrizioni, error: subError } = await supabase
            .from('push_subscriptions').select('*').in('user_id', destinatari);
          if (subError) throw subError;
          await Promise.all((iscrizioni || []).map((sub: any) =>
            sendPush(sub, titolo, corpo, route, idPerUtente.get(sub.user_id))));
        });
      return new Response(JSON.stringify({ success: true, esito }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // MODALITÀ IMMEDIATA (Nuovo workout assegnato)
    // ==========================================
    // Più assegnazioni in un giro (21/12/2026): `record_ids` porta tutte le righe
    // nuove, e parte UNA notifica per atleta, col conto e il periodo
    // (`testoNuoviAllenamenti`) e il calendario come destinazione. Un atleta con
    // una riga sola riceve il testo di sempre. `record_id` resta nel corpo: le app
    // di prima mandano solo quello, e questo ramo lo lasciano al codice di sempre.
    const idsNuovi = mode === 'immediate' ? [...new Set(idsSpostamento(body.record_ids))] : [];
    if (mode === 'immediate' && idsNuovi.length > 1) {
      const { data: righe, error: awError } = await supabase
        .from('athlete_workouts')
        .select('id, athlete_id, workout_id, completed_date, workouts(title, sections)')
        .in('id', idsNuovi);
      if (awError) throw awError;

      // Un coach solo i SUOI atleti, come una riga per volta. Admin e servizio liberi.
      let ammesse = (righe ?? []) as any[];
      if (chiamante.ruoloStaff === 'coach' && !chiamante.servizio) {
        let suoi: string[] = [];
        try { suoi = chiamante.id ? await atletiDi(supabase, chiamante.id) : []; }
        catch (e) { console.error('immediate: atleti del coach non leggibili, rifiutato', e); }
        ammesse = ammesse.filter(r => coachPuoSuAtleta(chiamante.id, r.athlete_id, suoi));
        if (ammesse.length === 0 && (righe ?? []).length > 0) {
          console.warn(`immediate: coach ${chiamante.email} su atleti non suoi, rifiutato`);
          return new Response(JSON.stringify({ error: 'Atleta non tuo' }), {
            status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      let inviate = 0;
      await aGruppi(perAtleta(ammesse), async (gruppo) => {
        const ordinate = [...gruppo].sort((a, b) => String(a.completed_date).localeCompare(String(b.completed_date)));
        const prima = ordinate[0];
        const { title, bodyMsg } = ordinate.length === 1 ? testoNuovoSingolo(prima.workouts) : testoNuoviAllenamenti(ordinate);
        const route = ordinate.length === 1 ? `/workout/${prima.workout_id}?athlete_id=${prima.athlete_id}` : '/calendar';
        const { data: dbNotifs, error: dbErr } = await supabase.from('notifications')
          .insert({ user_id: prima.athlete_id, title, message: bodyMsg, route }).select();
        if (dbErr) console.error('Errore DB (immediate, più righe):', dbErr);
        const notifId = dbNotifs && dbNotifs.length > 0 ? dbNotifs[0].id : undefined;
        const { data: subs } = await supabase.from('push_subscriptions').select('*').eq('user_id', prima.athlete_id);
        await Promise.all((await conPreferenza(subs, 'dal_coach')).map((sub: any) => sendPush(sub, title, bodyMsg, route, notifId)));
        inviate += (subs ?? []).length;
      });
      console.log(`immediate: ${idsNuovi.length} assegnazioni, ${perAtleta(ammesse).length} atleti avvisati, ${inviate} push`);
      return new Response(JSON.stringify({ success: true, sent: inviate }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (mode === 'immediate' && body.record_id) {
      console.log(`Controllo per nuovo workout assegnato (ID: ${body.record_id})`);
      
      const { data: assignment, error: awError } = await supabase
        .from('athlete_workouts')
        // `sections` serve a `testoNuovoSingolo` qui sotto: senza, una gara diceva «Nuovo Allenamento» (07/12/2026).
        .select(`athlete_id, workout_id, workouts(title, sections)`)
        .eq('id', body.record_id)
        .maybeSingle();

      if (awError) throw awError;
      if (!assignment) {
        console.warn(`Nota vocale: assegnazione ${body.record_id} non trovata, niente da notificare.`);
        return new Response(JSON.stringify({ skipped: 'assegnazione non trovata' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Un coach notifica solo i SUOI atleti (registrazione aperta): non un
      // record_id qualsiasi. Admin e servizio restano liberi.
      if (chiamante.ruoloStaff === 'coach' && !chiamante.servizio) {
        let suoi: string[] = [];
        try { suoi = chiamante.id ? await atletiDi(supabase, chiamante.id) : []; }
        catch (e) { console.error('immediate: atleti del coach non leggibili, rifiutato', e); }
        if (!coachPuoSuAtleta(chiamante.id, assignment.athlete_id, suoi)) {
          console.warn(`immediate: coach ${chiamante.email} su un atleta non suo, rifiutato`);
          return new Response(JSON.stringify({ error: 'Atleta non tuo' }), {
            status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      const { data: subscriptions, error: subError } = await supabase
        .from('push_subscriptions')
        .select('*')
        .eq('user_id', assignment.athlete_id);

      if (subError) throw subError;

      // Una gara in calendario non è un allenamento assegnato: il testo lo dice.
      const w = assignment.workouts as any;
      // Testo in `testoNuovoSingolo` (testi.ts, 21/12/2026), identico a prima.
      const { title, bodyMsg } = testoNuovoSingolo(w);
      const route = `/workout/${assignment.workout_id}?athlete_id=${assignment.athlete_id}`;

            const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert({

        user_id: assignment.athlete_id,
        title,
        message: bodyMsg,
        route
      }).select();
      if (dbErr) console.error("Errore DB (immediate):", dbErr);
      const notifId = dbNotifs && dbNotifs.length > 0 ? dbNotifs[0].id : undefined;


      const notifications = [];
      for (const sub of await conPreferenza(subscriptions, 'dal_coach')) {
        notifications.push(sendPush(sub, title, bodyMsg, route, notifId));
      }
      await Promise.all(notifications);
      return new Response(JSON.stringify({ success: true, sent: notifications.length }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // MODALITÀ ATHLETE_MOVED (all'atleta: il coach gli ha spostato un allenamento)
    // 26/11/2026, docs/memoria/calendario.md §9-sposta-coach. Staff soltanto
    // (`soloAdmin`); un coach avvisa solo i suoi atleti (`daAvvisareSpostamento`).
    // ==========================================
    const idsSpostati = mode === 'athlete_moved' ? idsSpostamento(body.record_ids) : [];
    if (mode === 'athlete_moved' && idsSpostati.length > 0) {
      const { data: righe, error: awError } = await supabase
        .from('athlete_workouts')
        .select('id, athlete_id, workout_id, status, completed_date, workouts(title)')
        .in('id', idsSpostati);
      if (awError) throw awError;

      const mieiAtleti = chiamante.ruoloStaff === 'coach' && chiamante.id
        ? await atletiDi(supabase, chiamante.id)
        : [];
      const daAvvisare = daAvvisareSpostamento(righe ?? [], {
        ruoloStaff: chiamante.ruoloStaff ?? null, servizio: chiamante.servizio, mieiAtleti,
      });

      // `riepilogo` (modalità programmazione, 18/12/2026): una notifica per ATLETA,
      // non per allenamento. Con un allenamento solo resta il testo di sempre.
      // Atleti diversi in parallelo, le notifiche dello STESSO atleta in fila: il
      // numero sull'icona si legge e si riscrive a ogni push.
      const invii = perAtleta(daAvvisare).map(g => body.riepilogo === true
        ? [{ r: g[0], quanti: g.length }]
        : g.map(r => ({ r, quanti: 1 })));

      let inviate = 0;
      await aGruppi(invii, async (suoi) => { for (const { r, quanti } of suoi) {
        const { title, bodyMsg } = quanti > 1
          ? testoProgrammaAggiornato({ quanti })
          : testoSpostatoDalCoach({
            workoutTitle: (r.workouts as any)?.title || 'Il tuo allenamento',
            completedDate: String((r as any).completed_date || ''),
          });
        const route = quanti > 1 ? '/calendar' : `/workout/${r.workout_id}?athlete_id=${r.athlete_id}`;
        const { data: dbNotifs, error: dbErr } = await supabase.from('notifications')
          .insert({ user_id: r.athlete_id, title, message: bodyMsg, route }).select();
        if (dbErr) console.error('Errore DB (athlete_moved):', dbErr);
        const notifId = dbNotifs && dbNotifs.length > 0 ? dbNotifs[0].id : undefined;
        const { data: subs } = await supabase.from('push_subscriptions').select('*').eq('user_id', r.athlete_id);
        await Promise.all((await conPreferenza(subs, 'dal_coach')).map((sub: any) => sendPush(sub, title, bodyMsg, route, notifId)));
        inviate += (subs ?? []).length;
      } });
      return new Response(JSON.stringify({ success: true, atleti: daAvvisare.length, sent: inviate }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // MODALITÀ GARMIN REGISTRATO (all'atleta: «com'è andata?»)
    // Solo il chiamante di servizio: la manda il webhook Garmin.
    // ==========================================
    if (mode === 'garmin_registrato') {
      if (!chiamante.servizio) {
        console.warn(`send-reminders: 'garmin_registrato' NON autorizzata per ${chiamante.email ?? 'anonimo'}`);
        return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: assegnazione, error: awError } = await supabase
        .from('athlete_workouts')
        .select(`athlete_id, workout_id, workouts(title)`)
        .eq('id', body.athlete_workout_id)
        .maybeSingle();
      if (awError) throw awError;
      if (!assegnazione) {
        console.warn(`garmin_registrato: assegnazione ${body.athlete_workout_id} non trovata.`);
        return new Response(JSON.stringify({ skipped: 'assegnazione non trovata' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: iscrizioni, error: subError } = await supabase
        .from('push_subscriptions').select('*').eq('user_id', assegnazione.athlete_id);
      if (subError) throw subError;

      const titolo = (assegnazione.workouts as any)?.title || 'Allenamento';
      const { title, bodyMsg, route } = testoGarminRegistrato(titolo, assegnazione.workout_id, assegnazione.athlete_id, fonteAmmessa(body.fonte) ?? 'Garmin');
      const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert({
        user_id: assegnazione.athlete_id, title, message: bodyMsg, route,
      }).select();
      if (dbErr) console.error("Errore DB (garmin_registrato):", dbErr);
      const notifId = dbNotifs && dbNotifs.length > 0 ? dbNotifs[0].id : undefined;

      const invii = (iscrizioni || []).map((sub: any) => sendPush(sub, title, bodyMsg, route, notifId));
      await Promise.all(invii);
      return new Response(JSON.stringify({ success: true, sent: invii.length }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ==========================================
    // MODALITÀ COACH NOTIFICATION
    // ==========================================
    if (mode === 'coach_notification') {
      console.log(`Notifica al coach da ${body.athleteName} per ${body.action}`);
      
      // Va ai coach DELL'ATLETA; se non ne ha, agli admin (D7).
      // 'demo@fleofit.it' (App Review) dal 10/12/2026 è un coach, non un admin:
      // riceve solo le notifiche dei suoi atleti.
      // L'atleta: se chiama un atleta è SEMPRE lui (athleteId e rotta del corpo
      // si ignorano); per staff e servizio dal corpo o dalla rotta (`?athlete_id=`).
      const athleteId = atletaNotificaCoach(body, chiamante);
      // Un coach notifica solo per i SUOI atleti (o per sé): con un id a caso
      // o senza id la push andrebbe a tutti gli admin con un testo suo.
      if (chiamante.ruoloStaff === 'coach' && !chiamante.servizio) {
        let suoi: string[] = [];
        try { suoi = chiamante.id ? await atletiDi(supabase, chiamante.id) : []; }
        catch (e) { console.error('coach_notification: atleti del coach non leggibili, rifiutato', e); }
        if (!coachPuoSuAtleta(chiamante.id, athleteId, suoi)) {
          console.warn(`coach_notification: coach ${chiamante.email} su un atleta non suo, rifiutato`);
          return new Response(JSON.stringify({ error: 'Atleta non tuo' }), {
            status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }
      const staffIds = await idStaff(supabase);
      // coach_atleti non leggibile: la notifica va agli admin (come per un atleta
      // senza coach), invece di perdersi.
      let suoiCoach: string[] = [];
      if (athleteId) {
        try {
          suoiCoach = await coachDi(supabase, athleteId);
        } catch (e) {
          console.error('coach_notification: coach dell\'atleta non leggibili, vado agli admin', e);
        }
      }
      // Il ripiego sugli admin lo decide CHI è l'atleta, non chi chiama (I-a,
      // 10/12/2026): niente per un atleta libero, per lo staff non admin (anche
      // l'allenamento di un coach completato da Garmin o Apple Watch, col token di
      // servizio) e per i membri di un centro il cui titolare non è admin. Una
      // RPC sola; errore = il ripiego di prima della migrazione.
      const nienteAdmin = await nienteRipiegoAdmin(supabase, athleteId);
      // E comunque: un coach che notifica di sé stesso, solo i suoi coach (I2).
      let adminUserIds = destinatariNotificaCoach(suoiCoach, staffIds.admin, athleteId, senzaRipiegoAdmin(nienteAdmin, chiamante, athleteId));
      if (body.action === 'collegato') adminUserIds = [];  // lo decide il blocco sotto, dalla coppia verificata

      // 'collegato': la manda l'atleta per sé; il coach è `body.coach_id`, ma solo se
      // la coppia esiste davvero in coach_atleti. Una volta sola per coppia, solo a lui.
      if (body.action === 'collegato') {
        if (chiamante.ruoloStaff || chiamante.servizio || !athleteId
            || typeof body.coach_id !== 'string' || !body.coach_id) {
          return new Response(JSON.stringify({ skipped: 'solo l\'atleta, per sé' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        if (!suoiCoach.includes(body.coach_id)) {
          console.warn('coach_notification collegato: coppia non trovata, ignorata');
          return new Response(JSON.stringify({ skipped: 'coppia non trovata' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        adminUserIds = [body.coach_id];
      }

      console.log('Trovati ID Admin:', adminUserIds);
      
      if (adminUserIds.length === 0) {
         return new Response(JSON.stringify({ success: true, message: 'Nessun admin trovato o iscritto alle notifiche' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      // Un'action non riconosciuta produceva una notifica con titolo generico e
      // corpo VUOTO, spedita a tutti gli admin. Meglio rifiutare: una push senza
      // testo non serve a nessuno e non deve poter nascere da un typo.
      const azioniValide = ['note', 'completed', 'custom_workout', 'moved', 'registered', 'collegato'];
      if (!azioniValide.includes(body.action)) {
        console.warn(`coach_notification: action '${body.action}' non riconosciuta, ignorata.`);
        return new Response(JSON.stringify({ error: `action non valida: ${body.action}` }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // 'registered' (11/11/2026): l'atleta nuovo, finito il profilo, avvisa il
      // coach del codice che ha usato. La manda solo l'atleta per sé: nome e
      // rotta li decide il server (dalla sua riga `athletes`), non il corpo.
      // E una volta sola: se la notifica c'è già (profilo salvato due volte,
      // o un client che la richiama) non se ne crea un'altra.
      let corpo = body;
      let route = body.route || "/";
      if (body.action === 'registered' || body.action === 'collegato') {
        if (chiamante.ruoloStaff || chiamante.servizio || !athleteId) {
          return new Response(JSON.stringify({ skipped: 'solo l\'atleta, per sé' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        route = `/athletes/${athleteId}`;
        const { data: giaMandate } = await supabase.from('notifications')
          .select('id').in('user_id', adminUserIds).eq('route', route).in('title', [body.action === 'collegato' ? TITOLO_COLLEGATO : TITOLO_REGISTRATO, TITOLO_REGISTRATO_VECCHIO]).limit(1);
        if (giaMandate && giaMandate.length > 0) {
          return new Response(JSON.stringify({ skipped: 'già notificato' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        corpo = { ...body, athleteName: (await nomeDi(supabase, athleteId)) || 'Un atleta' };
      }

      // «· da Garmin» lo dice solo il webhook (chiamante di servizio): da un atleta o da
      // un coach il flag si ignora, il testo direbbe un dato verificato che non lo è.
      const { title, bodyMsg } = testoNotificaCoach({ ...corpo, daGarmin: body.daGarmin === true && chiamante.servizio,
        // Come daGarmin: la fonte la dichiara solo il chiamante di servizio.
        fonte: chiamante.servizio ? fonteAmmessa(body.fonte) : null });

      // 🔴 Prima la campanella, POI le push (11/11/2026). Fino a qui, un coach
      // senza dispositivi iscritti alle push non riceveva nemmeno la notifica
      // nell'app: la funzione usciva prima di scriverla.
      const notifInserts = adminUserIds.map(adminId => ({
        user_id: adminId,
        title,
        message: bodyMsg,
        route
      }));
      let insertedNotifs: any[] = [];
      const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert(notifInserts).select();
      if (dbErr) console.error("Errore DB (coach_notification):", dbErr);
      if (dbNotifs) insertedNotifs = dbNotifs;

      // Allenamenti fatti e liberi (21/12/2026): la campanella sì, la push no.
      // Li conta il riepilogo della sera (riepilogoCoach.ts). Vale anche per le
      // app già sugli Store e per Garmin e Apple Watch, che chiamano tutti qui.
      // Chi ha scelto «Subito» (preferenze.ts) li riceve uno per uno, come prima.
      if (AZIONI_NEL_RIEPILOGO.includes(body.action)) {
        const pref = await preferenzeDi(supabase, adminUserIds);
        const subito = adminUserIds.filter(id => pref.get(id)?.allenamenti === 'subito');
        if (subito.length === 0) {
          return new Response(JSON.stringify({ success: true, sent: 0, riepilogo: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        adminUserIds = subito;
      }

      // Recupera direttamente dal database solo le iscrizioni push degli admin
      const { data: adminSubscriptions, error: subError } = await supabase
        .from('push_subscriptions')
        .select('*')
        .in('user_id', adminUserIds);

      if (subError) throw subError;

      console.log(`Trovate ${adminSubscriptions?.length || 0} iscrizioni push per gli Admin.`);

      if (!adminSubscriptions || adminSubscriptions.length === 0) {
         console.log('Attenzione: Nessun dispositivo admin ha le notifiche attive nel database.');
         return new Response(JSON.stringify({ success: true, message: 'Nessun dispositivo admin iscritto' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      const notifications = [];
      for (const sub of adminSubscriptions) {
        const adminNotif = insertedNotifs.find(n => n.user_id === sub.user_id);
        notifications.push(sendPush(sub, title, bodyMsg, route, adminNotif?.id));
      }
      console.log(`Sto per inviare ${notifications.length} notifiche ai coach...`);
      await Promise.all(notifications);
      console.log('Notifiche inviate con successo ai coach.');
      return new Response(JSON.stringify({ success: true, sent: notifications.length }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Se arriviamo fin qui e la modalità non è morning o evening, fermiamo tutto per sicurezza
    if (mode !== 'morning' && mode !== 'evening') {
      return new Response(JSON.stringify({ success: false, message: 'Modalità ignorata' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // 0. La push di scadenza al titolare del centro (piano 4 del Centro): nel
    // giro del mattino, PRIMA del filtro che toglie i dispositivi dello staff
    // (il titolare è staff). Un guasto qui finisce nei log e basta: i
    // promemoria degli atleti partono comunque.
    if (mode === 'morning') {
      try {
        const oggiIt = oggiRoma();
        const { data: righe, error: errM } = await supabase.from('centro_membri')
          .select('centro_id, utente_id, scadenza').eq('ruolo', 'atleta').eq('scadenza', oggiIt);
        if (errM) throw errM;
        if (righe && righe.length > 0) {
          const [{ data: centriDb }, { data: nomiDb }] = await Promise.all([
            supabase.from('centri').select('id, nome, titolare_id').in('id', [...new Set(righe.map((r: any) => r.centro_id))]),
            supabase.from('athletes').select('id, name, surname').in('id', righe.map((r: any) => r.utente_id)),
          ]);
          const centriMap = new Map((centriDb ?? []).map((c: any) => [c.id, { nome: c.nome, titolare: c.titolare_id }]));
          const nomiMap = new Map((nomiDb ?? []).map((a: any) => [a.id, `${a.name ?? ''} ${a.surname ?? ''}`.trim()]));
          const avvisi = avvisiScadenza(righe as any, centriMap as any, nomiMap as any, oggiIt);
          if (avvisi.length > 0) {
            const { data: inserite, error: errNotifiche } = await supabase.from('notifications')
              .insert(avvisi.map(a => ({ user_id: a.utente, title: a.titolo, message: a.corpo, route: a.route }))).select();
            if (errNotifiche) console.error('Scadenze del centro: notifiche non salvate (le push partono lo stesso):', errNotifiche);
            const { data: dispositivi } = await supabase.from('push_subscriptions')
              .select('*').in('user_id', avvisi.map(a => a.utente));
            await Promise.all(avvisi.flatMap(a => (dispositivi ?? []).filter((d: any) => d.user_id === a.utente)
              .map((d: any) => sendPush(d, a.titolo, a.corpo, a.route, (inserite ?? []).find((n: any) => n.user_id === a.utente && n.route === a.route)?.id))));
            console.log(`Scadenze del centro: ${avvisi.length} avvisi ai titolari.`);
          }
        }
      } catch (e) {
        console.error('Scadenze del centro non inviate (i promemoria proseguono):', e);
      }
    }

    // 0-bis. Compleanni e resoconto dell'anno (14/12/2026, docs/superpowers/specs/
    // 2026-12-14-compleanno-e-anno-design.md). Mattina: gli auguri all'atleta,
    // firmati dal primo coach, e il 31/12 la push del resoconto. Sera: l'avviso
    // ai coach per chi compie gli anni domani. Ogni guasto resta qui dentro:
    // i promemoria partono comunque.
    try {
      const oggiIt = oggiRoma();
      // Una notifica (riga + push su ogni dispositivo) a ciascun utente.
      const manda = async (avvisi: { utente: string; title: string; bodyMsg: string; route: string }[]) => {
        if (avvisi.length === 0) return;
        const utenti = [...new Set(avvisi.map(a => a.utente))];
        const { data: inserite, error: errIns } = await supabase.from('notifications')
          .insert(avvisi.map(a => ({ user_id: a.utente, title: a.title, message: a.bodyMsg, route: a.route }))).select();
        if (errIns) console.error('Compleanni: notifiche non salvate (le push partono lo stesso):', errIns);
        const { data: dispositivi } = await supabase.from('push_subscriptions').select('*').in('user_id', utenti);
        await Promise.all(avvisi.flatMap(a => (dispositivi ?? []).filter((d: any) => d.user_id === a.utente)
          .map((d: any) => sendPush(d, a.title, a.bodyMsg, a.route, (inserite ?? []).find((n: any) => n.user_id === a.utente && n.route === a.route && n.title === a.title)?.id))));
      };
      // 🔴 PostgREST torna al massimo 1000 righe (`max_rows`): si legge a pagine,
      // se no oltre la millesima riga gli atleti spariscono in silenzio.
      const tutte = async (leggi: (da: number, a: number) => any): Promise<any[]> => {
        const righe: any[] = [];
        for (let da = 0; ; da += 1000) {
          const { data, error } = await leggi(da, da + 999);
          if (error) throw error;
          righe.push(...(data ?? []));
          if (!data || data.length < 1000) return righe;
        }
      };
      const giornoCompleanno = mode === 'morning' ? oggiIt : giornoDopo(oggiIt);
      const vivi = await tutte((da, a) => supabase.from('athletes')
        .select('id, name, surname, birth_date').is('deleted_at', null).order('id').range(da, a));
      const staffIds = (await idStaff(supabase)).tutti;
      const festeggiati = vivi.filter((a: any) => !staffIds.includes(a.id) && compieOggi(a.birth_date, giornoCompleanno));

      if (mode === 'morning' && festeggiati.length > 0) {
        const avvisi = await Promise.all(festeggiati.map(async (a: any) => {
          const coach = await primoCoachDi(supabase, a.id).catch(() => null);
          const firma = coach ? await nomeDi(supabase, coach) : null;
          return { utente: a.id, ...testoAuguri(a.name, firma), route: '/' };
        }));
        await manda(avvisi);
        console.log(`Compleanni: ${avvisi.length} auguri.`);
      }

      if (mode === 'evening' && festeggiati.length > 0) {
        const { data: legami, error: errLegami } = await supabase.from('coach_atleti')
          .select('coach_id, athlete_id').in('athlete_id', festeggiati.map((a: any) => a.id));
        if (errLegami) throw errLegami;
        const avvisi = avvisiCoachDomani(legami ?? [], festeggiati, staffIds, giornoCompleanno);
        await manda(avvisi);
        console.log(`Compleanni di domani: ${avvisi.length} avvisi ai coach.`);
      }

      if (mode === 'morning' && oggiIt.endsWith('-12-31')) {
        const anno = Number(oggiIt.slice(0, 4));
        const fatti = await tutte((da, a) => supabase.from('athlete_workouts')
          .select('id, athlete_id, workouts(sections)').eq('status', 'completed').is('lezione_id', null)
          .gte('completed_date', `${anno}-01-01`).lte('completed_date', `${anno}-12-31`)
          .order('id').range(da, a));
        const testo = testoAnno(anno);
        const avvisi = chiRiceveAnno(fatti, new Set(vivi.map((a: any) => a.id)), staffIds)
          .map(id => ({ utente: id, title: testo.title, bodyMsg: testo.bodyMsg, route: testo.route }));
        await manda(avvisi);
        console.log(`Resoconto ${anno}: ${avvisi.length} push.`);
      }
    } catch (e) {
      console.error('Compleanni/resoconto non inviati (i promemoria proseguono):', e);
    }

    // 0-ter. Il riepilogo della sera per il coach (21/12/2026, riepilogoCoach.ts):
    // gli allenamenti fatti e liberi delle ultime 24 ore che il coach non ha
    // ancora letto nella campanella, in UNA notifica. Un guasto resta qui.
    if (mode === 'evening') {
      try {
        const da = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const nonLette = () => supabase.from('notifications')
          .select('user_id, title, message, route').eq('is_read', false).gte('created_at', da).limit(5000);
        const [{ data: fatti, error: errF }, ...perNote] = await Promise.all([
          nonLette().in('title', TITOLI_NEL_RIEPILOGO),
          ...PREFISSI_NOTA.map(p => nonLette().like('title', `${p}%`)),
        ]);
        if (errF) throw errF;
        const note = perNote.flatMap((r: any) => {
          if (r.error) console.error('Riepilogo del coach: note non lette (il riepilogo parte senza):', r.error);
          return r.data ?? [];
        });
        // «Nota da » trova anche «📝 Nota da »? No: `like` parte dall'inizio. Nessun doppione.
        // Chi ha scelto «Subito» li ha già avuti uno per uno: niente riepilogo.
        const tutti = riepiloghiCoach([...(fatti ?? []), ...note]);
        const prefCoach = await preferenzeDi(supabase, tutti.map(r => r.utente));
        const riepiloghi = tutti.filter(r => prefCoach.get(r.utente)?.allenamenti !== 'subito');
        if (riepiloghi.length > 0) {
          const { data: inserite, error: errIns } = await supabase.from('notifications')
            .insert(riepiloghi.map(r => ({ user_id: r.utente, title: r.title, message: r.bodyMsg, route: r.route }))).select();
          if (errIns) console.error('Riepilogo del coach: notifiche non salvate (le push partono lo stesso):', errIns);
          const { data: dispositivi } = await supabase.from('push_subscriptions')
            .select('*').in('user_id', riepiloghi.map(r => r.utente));
          // Il badge conta anche le righe del giorno che non hanno suonato: così
          // il numero sull'icona è quello della campanella, non 1.
          await Promise.all(riepiloghi.flatMap(r => (dispositivi ?? []).filter((d: any) => d.user_id === r.utente)
            .map((d: any) => sendPush({ ...d, badge_count: (d.badge_count || 0) + r.righe }, r.title, r.bodyMsg, r.route,
              (inserite ?? []).find((n: any) => n.user_id === r.utente)?.id))));
        }
        console.log(`Riepilogo del coach: ${riepiloghi.length} coach.`);
      } catch (e) {
        console.error('Riepilogo del coach non inviato (i promemoria proseguono):', e);
      }
    }

    // Le date, in Italia (21/12/2026): il mattino guarda oggi; la sera oggi
    // (da segnare) e domani. `dateStr` resta il giorno di cui si parla per il
    // centro: oggi la mattina, domani la sera, come prima.
    const oggiStr = oggiRoma();
    const domaniStr = giornoDopo(oggiStr);
    const dateStr = mode === 'evening' ? domaniStr : oggiStr;
    const giorniLetti = mode === 'evening' ? [oggiStr, domaniStr] : [oggiStr];

    console.log(`Controllo per i giorni: ${giorniLetti.join(', ')} (Modalità: ${mode})`);

    // 1. Recupera TUTTI i dispositivi iscritti alle notifiche
    const { data: subscriptions, error: subError } = await supabase
      .from('push_subscriptions')
      .select('*');

    if (subError) throw subError;

    console.log(`Trovati ${subscriptions?.length || 0} dispositivi registrati.`);

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(JSON.stringify({ message: 'Nessun dispositivo a cui inviare notifiche.' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // 1-bis. Il coach non è un atleta: fuori dai promemoria.
    //
    // Questa modalità parla al singolare a chi si allena — «Oggi ti aspetta: …»,
    // «Giorno di Rest» — e la spediva a TUTTI i dispositivi iscritti, coach
    // compresi. Il coach riceveva così due push al giorno su allenamenti suoi
    // che non esistono. Le notifiche che lo riguardano davvero (un atleta che
    // completa, che lascia una nota, che aggiunge un allenamento libero) sono
    // mode = 'coach_notification' e non passano di qui: restano intatte.
    //
    // ⚠️ Se listUsers fallisce si prosegue SENZA filtro invece di fermarsi: il
    // guasto peggiore qui è lasciare tutti gli atleti senza promemoria, non una
    // push di troppo al coach. L'errore finisce nei log, non è silenzioso.
    let idAdmin: string[] = [];
    try {
      idAdmin = (await idStaff(supabase)).tutti;
    } catch (e) {
      console.error('Promemoria: lista admin non leggibile, invio SENZA escludere i coach.', e);
    }
    const destinatari = subscriptions.filter(s => !idAdmin.includes(s.user_id));
    console.log(`Promemoria: ${destinatari.length} dispositivi destinatari, ${subscriptions.length - destinatari.length} esclusi perché coach.`);

    if (destinatari.length === 0) {
      return new Response(JSON.stringify({ message: 'Nessun destinatario: solo dispositivi coach.' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // 2. Trova tutti i workout assegnati per la data target non ancora completati
    // (la sera: oggi, da segnare, e domani; `promemoria.ts` sceglie il testo).
    const userIds = [...new Set(destinatari.map(s => s.user_id))];
    const { data: assignments, error: awError } = await supabase
      .from('athlete_workouts')
      .select(`id, athlete_id, workout_id, status, completed_date, workouts(title, sections)`)
      .in('completed_date', giorniLetti)
      .neq('status', 'completed')
      // Le lezioni del centro non hanno promemoria: si prenotano, con la loro ora.
      .is('lezione_id', null)
      .in('athlete_id', userIds);

    if (awError) throw awError;

    // 2-bis. Il centro (piano 3): chi quel giorno ha solo una lezione, e chi ha
    // solo il centro, non riceve il promemoria del personal (`saltaPromemoria`).
    // Una lettura che fallisce (tabella del centro assente) vale «nessuno»:
    // il promemoria parte come prima.
    const [lezioniRes, centroRes, coachRes] = await Promise.all([
      supabase.from('athlete_workouts').select('athlete_id')
        .eq('completed_date', dateStr).not('lezione_id', 'is', null).in('athlete_id', userIds),
      supabase.from('centro_membri').select('utente_id').eq('ruolo', 'atleta').in('utente_id', userIds),
      supabase.from('coach_atleti').select('athlete_id').in('athlete_id', userIds),
    ]);
    const contestoCentro = {
      conLezione: new Set<string>(lezioniRes.error ? [] : (lezioniRes.data ?? []).map((r: any) => r.athlete_id)),
      delCentro: new Set<string>(centroRes.error ? [] : (centroRes.data ?? []).map((r: any) => r.utente_id)),
      conCoach: new Set<string>(coachRes.error ? [] : (coachRes.data ?? []).map((r: any) => r.athlete_id)),
    };
    // Senza coach_atleti leggibile non si sa chi ha il personal: nessuno si salta per il centro.
    if (coachRes.error) contestoCentro.delCentro.clear();

    // 2.5 Recupera i nomi degli atleti per personalizzare il messaggio
    const { data: athletes } = await supabase
      .from('athletes')
      .select('id, name')
      .in('id', userIds);

    // 3. Prepara e invia le notifiche
    const notifications = [];
    const notifInserts = [];
    const seenUsers = new Set();
        const pushTasksData = [];


    // Dal 21/12/2026 niente più «Giorno di Rest»: chi non ha niente da fare o da
    // segnare non riceve niente (`promemoria.ts`, null).
    const righe = (assignments ?? []) as RigaPromemoria[];
    // Chi ha spento i promemoria (preferenze.ts) non riceve niente, nemmeno la riga.
    const prefPromemoria = await preferenzeDi(supabase, destinatari.map((s: any) => s.user_id));
    for (const sub of destinatari) {
      if (!vuolePush(prefPromemoria.get(sub.user_id), 'promemoria')) continue;
      const mie = righe.filter(a => a.athlete_id === sub.user_id);
      const oggiMie = mie.filter(a => a.completed_date === oggiStr);
      const athleteName = athletes?.find(a => a.id === sub.user_id)?.name || 'Campione';
      const push = mode === 'morning'
        ? promemoriaMattina(oggiMie, athleteName, sub.user_id)
        : promemoriaSera(oggiMie, mie.filter(a => a.completed_date === domaniStr),
            { uid: sub.user_id, conCoach: contestoCentro.conCoach.has(sub.user_id) });
      if (saltaPromemoria(sub.user_id, { assegnato: !!push, ...contestoCentro })) continue;
      if (!push) continue;
      const { title, bodyMsg, route } = push;

      pushTasksData.push({ sub, title, bodyMsg, route });

      if (!seenUsers.has(sub.user_id)) {
        seenUsers.add(sub.user_id);
        notifInserts.push({
          user_id: sub.user_id,
          title,
          message: bodyMsg,
          route
        });
      }
      }
          let insertedNotifs: any[] = [];
    if (notifInserts.length > 0) {
      const { data: dbNotifs, error: dbErr } = await supabase.from('notifications').insert(notifInserts).select();
      if (dbErr) console.error("Errore DB (promemoria):", dbErr);
      if (dbNotifs) insertedNotifs = dbNotifs;
    }
    
for (const task of pushTasksData) {
      const userNotif = insertedNotifs.find(n => n.user_id === task.sub.user_id);
      notifications.push(sendPush(task.sub, task.title, task.bodyMsg, task.route, userNotif?.id));
    }
    
    await Promise.all(notifications);
    console.log(`Notifiche inviate: ${notifications.length}`);
    return new Response(JSON.stringify({ success: true, sent: notifications.length }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error: any) {
    console.error('Errore globale:', error.message);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});