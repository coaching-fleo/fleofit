// coros-webhook — VERSIONE MINIMA (14/12/2026), solo per la domanda di accesso
// all'API Partner di COROS. Indirizzi dati nel modulo:
//   dati:      https://riyqtcssllupakjtoehj.supabase.co/functions/v1/coros-webhook
//   controllo: https://riyqtcssllupakjtoehj.supabase.co/functions/v1/coros-webhook/stato
//
// Oggi non legge e non salva NIENTE: risponde 200 a ogni chiamata, così il
// controllo di COROS trova il servizio acceso. Non tocca il database, non ha
// secret. Quando arriveranno le credenziali (COROS manda client_id/secret
// nell'header del push) qui si controlleranno quelle e si salveranno i dati,
// come in garmin-webhook.
//
// `verify_jwt = false` (config.toml): COROS chiama senza JWT Supabase.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts"

const risposta = () =>
  new Response(JSON.stringify({ result: "0000", message: "OK" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

serve(async (req) => {
  // Il corpo di un eventuale push si legge e si butta: niente dati salvati finché
  // non c'è l'integrazione vera (e il consenso dell'atleta).
  if (req.body) await req.body.cancel().catch(() => {});
  return risposta();
});
