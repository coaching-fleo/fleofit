// apple-attivita — riceve dall'app iOS gli allenamenti registrati da un Apple
// Watch (letti da HealthKit in sola lettura), li salva e completa/crea
// l'allenamento. POST { allenamenti: unknown[], attivatoAt: string | null }
// con il JWT dell'atleta → 200 { salvate, completate, create, scartate, corseSenzaDettagli }.
// Tappa 3: anche { giornate: unknown[] } insieme agli allenamenti → 200 { …, giornate }.
// Tappa 2: POST { corsa: {...} } → i dettagli di UNA corsa (corsa.ts) → 200 { corsa }.
//
// `verify_jwt = true` (supabase/config.toml): il gateway controlla il JWT, e qui
// l'identità si verifica comunque a mano con `auth.getUser`. Si usa la service role per scrivere, ma l'atleta è sempre
// quello del JWT.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3"
import { MASSIMO_LOTTO } from "../_shared/appleWatch.ts"
import { LottoNonValido, gestisciLotto } from "./gestisci.ts"
import { gestisciCorsa } from "./corsa.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const MASSIMO_BYTE = 1_000_000
const risposta = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
})

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return risposta(405, { error: 'metodo non ammesso' })

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return risposta(401, { error: 'non autenticato' })
  const anonimo = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!)
  const { data: auth, error: authErr } = await anonimo.auth.getUser(token)
  if (authErr || !auth?.user) return risposta(401, { error: 'non autenticato' })

  // Corpo troppo grande: si rifiuta prima di leggerlo.
  if (Number(req.headers.get('content-length') ?? 0) > MASSIMO_BYTE) return risposta(413, { error: 'corpo troppo grande' })
  let corpo: { allenamenti?: unknown; attivatoAt?: unknown; corsa?: unknown; giornate?: unknown }
  try { corpo = await req.json() } catch { return risposta(400, { error: 'corpo non valido' }) }
  // Forma del corpo controllata prima di toccare il database.
  const conCorsa = !!corpo && typeof corpo.corsa === 'object' && corpo.corsa !== null && corpo.allenamenti === undefined
  if (!corpo || (!conCorsa && (!Array.isArray(corpo.allenamenti) || corpo.allenamenti.length > MASSIMO_LOTTO))) {
    return risposta(400, { error: 'allenamenti non valido' })
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: atleta, error: eAtleta } = await admin.from('athletes')
    .select('name, surname, deleted_at').eq('id', auth.user.id).maybeSingle()
  if (eAtleta) { console.error(`apple-attivita: atleta non letto (${auth.user.id}): ${eAtleta.message}`); return risposta(500, { error: 'errore' }) }
  if (!atleta || atleta.deleted_at != null) return risposta(403, { error: 'non è un atleta' })

  try {
    if (conCorsa) return risposta(200, { corsa: await gestisciCorsa(admin, auth.user.id, corpo.corsa) })
    const esito = await gestisciLotto(admin, auth.user.id, corpo, new Date().toISOString(), atleta)
    return risposta(200, esito)
  } catch (e) {
    if (e instanceof LottoNonValido) return risposta(400, { error: 'allenamenti non valido' })
    console.error(`apple-attivita: ${auth.user.id}: ${(e as Error).message}`)
    return risposta(500, { error: 'errore' })
  }
})
