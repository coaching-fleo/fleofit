// richiesta-staff — l'email a noi quando un coach o un centro nuovo si iscrive
// (registrazione aperta, 09/12/2026).
//
// Funzione nuova, come `segnalazione`: pubblicarla non tocca la web app.
// Legge TUTTO dal server (riga `staff`, `athletes`, `centri`): il corpo della
// richiesta non si guarda. Una volta sola per email: il segno è la notifica
// agli admin (`notifications`), che serve anche da avviso nell'app.
// Una mail che non parte non blocca niente: il client ignora l'esito.
//
// Secret: RESEND_API_KEY · facoltativi SEGNALAZIONI_MITTENTE, SEGNALAZIONI_DESTINATARIO
// (gli stessi di `segnalazione`).

import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3"
import { idStaff, nomeDi } from "../_shared/staff.ts"
import {
  type Richiesta, ROUTE_RICHIESTA, daNotificare, giaRichiesta, messaggioRichiesta, messaggioResend, titoloRichiesta,
} from "./regole.ts"
import { fetchEntro } from "../_shared/rete.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const MITTENTE = Deno.env.get('SEGNALAZIONI_MITTENTE') || 'PUSHFIT <onboarding@resend.dev>';
const DESTINATARIO = Deno.env.get('SEGNALAZIONI_DESTINATARIO') || 'coaching@federicoleo.it';

const risposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return risposta({ error: 'Metodo non ammesso' }, 405);

  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return risposta({ error: 'Non autenticato' }, 401);
  const anonimo = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
  const { data: auth, error: authErr } = await anonimo.auth.getUser(token);
  const utente = auth?.user;
  const email = utente?.email?.trim().toLowerCase();
  if (authErr || !utente || !email) return risposta({ error: 'Non autenticato' }, 401);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    // Solo chi è in staff e non ancora abilitato; colonna assente o errore = niente mail.
    const { data: riga, error: staffErr } = await db.from('staff')
      .select('ruolo, abilitato_il').eq('email', email).maybeSingle();
    if (staffErr || !daNotificare(email, riga)) return risposta({ inviata: false });

    const chiave = Deno.env.get('RESEND_API_KEY');
    if (!chiave) {
      console.error('richiesta-staff: RESEND_API_KEY non impostata');
      return risposta({ inviata: false });
    }

    const { data: centri } = await db.from('centri').select('nome').eq('titolare_id', utente.id).limit(1);
    const centro: string | null = centri?.[0]?.nome ?? null;
    const richiesta: Richiesta = {
      tipo: centro ? 'centro' : 'coach',
      nome: (await nomeDi(db, utente.id)) || email,
      email,
      centro,
      data: new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' }),
    };

    // Una volta sola: la notifica agli admin è il segno. Si scrive PRIMA di
    // mandare (due chiamate insieme non mandano due mail) e si toglie se la
    // mail non parte, così si può riprovare.
    // Se non si può segnare, non si manda: meglio nessuna mail che una a ogni chiamata.
    const admin = (await idStaff(db)).admin;
    if (admin.length === 0) return risposta({ inviata: false });
    const { data: esistenti, error: selErr } = await db.from('notifications')
      .select('title, message').in('user_id', admin)
      .in('title', [titoloRichiesta('coach'), titoloRichiesta('centro')]);
    if (selErr) { console.error('richiesta-staff: lettura segni non riuscita:', selErr); return risposta({ inviata: false }); }
    if (giaRichiesta(esistenti, email)) return risposta({ inviata: false });
    const { data: nuove, error: insErr } = await db.from('notifications').insert(admin.map(id => ({
      user_id: id, title: titoloRichiesta(richiesta.tipo), message: messaggioRichiesta(richiesta), route: ROUTE_RICHIESTA,
    }))).select('id');
    if (insErr || !nuove?.length) { console.error('richiesta-staff: segno non scritto:', insErr); return risposta({ inviata: false }); }
    const inseriti: string[] = nuove.map((n: any) => n.id);

    const invio = await fetchEntro('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chiave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(messaggioResend(richiesta, { mittente: MITTENTE, destinatario: DESTINATARIO })),
    });
    if (!invio.ok) {
      console.error(`richiesta-staff: Resend ha risposto ${invio.status}:`, await invio.text().catch(() => ''));
      await db.from('notifications').delete().in('id', inseriti);
      return risposta({ inviata: false });
    }
    return risposta({ inviata: true });
  } catch (e) {
    console.error('richiesta-staff:', e);
    return risposta({ inviata: false });
  }
});
