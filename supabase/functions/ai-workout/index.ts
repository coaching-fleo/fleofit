import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "npm:@supabase/supabase-js@2.39.3"
import { ruoloStaff, staffAbilitato } from "../_shared/staff.ts"
import { MODELLO_GROQ_PREDEFINITO, chatGroq, trascriviConWhisper } from "../_shared/groq.ts"
import { fetchIA } from "../_shared/rete.ts"
import { chiediJson } from "../_shared/iaJson.ts"
import { CATEGORIE_IA, LUNGHEZZA_MASSIMA_FRASE, LUNGHEZZA_MASSIMA_SETTIMANA, categoriaIA, daRipiegare, istruzioniModifica, messaggioErrore, mosseDaTesto, piuDaTesto, promptCategoria, promptMosse, promptPiu, richiestaGroq, richiestaMosseGroq, richiestaPiuGroq, risultatoDaTesto } from "./regole.ts"

// Riserva su Groq quando Gemini è senza quota (09/10/2026): il piano gratuito
// di Gemini 2.5 Flash dà 20 richieste al giorno, e finite quelle il builder
// restava senza «Genera con IA» fino al giorno dopo. Senza GROQ_API_KEY la
// funzione si comporta come prima.
const MODELLO_GROQ = Deno.env.get('GROQ_MODELLO') || MODELLO_GROQ_PREDEFINITO

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};


// Senza questo controllo l'endpoint è un proxy Gemini aperto a Internet: l'URL
// del progetto è in chiaro nel bundle JS pubblico, quindi chiunque potrebbe
// bruciare GEMINI_API_KEY e usare la trascrizione audio gratis.
async function chiamanteAdmin(req: Request): Promise<boolean | "non_abilitato"> {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return false;
  if (token === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) return true;
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
    );
    const { data, error } = await supabase.auth.getUser(token);
    const email = data?.user?.email?.trim().toLowerCase();
    if (error || !email) return false;
    // Staff = admin o coach (tabella `staff`, riserva ADMIN_EMAILS).
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    if ((await ruoloStaff(db, email)) === null) return false;
    // Registrazione aperta: un coach non ancora abilitato dall'admin non usa l'IA.
    return (await staffAbilitato(db, email)) ? true : "non_abilitato";
  } catch {
    return false;
  }
}

// Funzione helper per riprovare le chiamate API in caso di server sovraccarico (503) o rate limit (429)
async function fetchWithRetry(url: string, options: any, maxRetries = 3) {
  let lastResponse: Response | null = null;
  for (let i = 0; i < maxRetries; i++) {
    const { res, scaduta } = await fetchIA(url, options);
    lastResponse = res;
    // Tempo scaduto: niente secondo tentativo, si passa subito alla riserva.
    if (scaduta) return res;
    // Si ritenta SOLO su 5xx (server pieno, passa in pochi secondi). Un 429 sul
    // piano gratuito è la quota del GIORNO: ritentarlo bruciava altre
    // richieste e sette secondi d'attesa prima di dire comunque di no.
    if (res.status < 500) {
      return res;
    }
    // Se siamo all'ultimo tentativo, non aspettare e interrompi
    if (i === maxRetries - 1) break;
    
    // Exponential backoff: aspetta 1s, poi 2s, poi 4s... più un po' di "jitter" (ritardo casuale)
    const delay = Math.pow(2, i) * 1000 + Math.random() * 1000;
    console.log(`Errore API ${res.status}. Ritento tra ${Math.round(delay)}ms... (Tentativo ${i + 1} di ${maxRetries})`);
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  return lastResponse!;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const esito = await chiamanteAdmin(req);
  if (esito === "non_abilitato") {
    console.warn('ai-workout: coach non abilitato rifiutato');
    return new Response(JSON.stringify({ error: 'ia_non_abilitata' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
  if (!esito) {
    console.warn('ai-workout: chiamata non autorizzata rifiutata');
    return new Response(JSON.stringify({ error: 'Non autorizzato' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();

    let prompt = body.prompt || "";

    // ==========================================
    // 1. TRASCRIZIONE AUDIO (Se riceviamo l'audio)
    // ==========================================
    if (body.audioBase64) {
      let transcription = "";
      const geminiKey = Deno.env.get('GEMINI_API_KEY');
      const mimeType = body.mimeType || 'audio/aac'; // Fallback per sicurezza
      // Fallback sicuro per formati nativi iOS diretti a Gemini
      const geminiMimeType = mimeType.includes('m4a') ? 'audio/mp4' : mimeType;

      if (geminiKey) {
        // --- GEMINI 2.5 FLASH ---
        const geminiRes = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: "Trascrivi esattamente questo audio in italiano, parola per parola. Rispondi ESCLUSIVAMENTE con il testo trascritto, senza aggiungere virgolette, formattazioni o introduzioni." },
                {
                  inlineData: {
                    mimeType: geminiMimeType,
                    data: body.audioBase64
                  }
                }
              ]
            }]
          })
        });

        const geminiData = await geminiRes.json().catch(() => ({}));
        const chiaveGroq = Deno.env.get('GROQ_API_KEY');
        if (!geminiData.candidates || geminiData.candidates.length === 0) {
          console.error('ai-workout: trascrizione Gemini', geminiRes.status, JSON.stringify(geminiData).slice(0, 500));
          if (!chiaveGroq || !daRipiegare(geminiRes.status)) throw new Error(messaggioErrore(geminiRes.status));
          const w = await trascriviConWhisper(body.audioBase64, geminiMimeType, chiaveGroq);
          if (w.testo == null) {
            console.error('ai-workout: Whisper', w.stato, JSON.stringify(w.dati).slice(0, 500));
            throw new Error(messaggioErrore(w.stato));
          }
          transcription = w.testo;
        } else {
          transcription = geminiData.candidates[0].content.parts[0].text.trim();
        }
        
      } else {
        throw new Error("Nessuna chiave API configurata in Supabase per la trascrizione (GEMINI).");
      }

      // Uniamo il testo eventualmente scritto a mano con la trascrizione vocale
      prompt = prompt ? `${prompt} ${transcription}` : transcription;
    }

    // ==========================================
    // 2. GENERAZIONE SCHEDA (Se riceviamo il testo)
    // ==========================================
    if (!prompt) throw new Error("Nessun prompt testuale fornito.");

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      throw new Error("Chiave API GEMINI_API_KEY non trovata per generare l'allenamento.");
    }

    // «Duplica settimana con IA» (06/12/2026): con `modo: 'mosse'` l'IA non
    // genera un workout ma un elenco di mosse da applicare alla settimana
    // copiata (regole.ts, promptMosse). Stessa catena di sempre: Gemini, poi
    // la riserva Groq. Senza `modo` si passa oltre e nulla cambia.
    if (body.modo === 'mosse') {
      if (!Array.isArray(body.settimana) || body.settimana.length === 0) throw new Error("Nessuna settimana da modificare.");
      if (JSON.stringify(body.settimana).length > LUNGHEZZA_MASSIMA_SETTIMANA) throw new Error("La settimana è troppo lunga per l'IA.");
      const promptDelleMosse = promptMosse(body.settimana, prompt);
      const rMosse = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptDelleMosse }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      const dMosse = await rMosse.json().catch(() => ({}));
      let esitoMosse: { mosse: unknown[]; troncate: number } | null = null;
      if (dMosse.candidates) {
        esitoMosse = mosseDaTesto(dMosse.candidates[0]?.content?.parts?.[0]?.text);
        if (!esitoMosse) throw new Error("L'IA ha risposto in un formato illeggibile: riprova.");
      } else {
        console.error('ai-workout: Gemini (mosse)', rMosse.status, JSON.stringify(dMosse).slice(0, 500));
        const chiaveGroq = Deno.env.get('GROQ_API_KEY');
        if (!chiaveGroq || !daRipiegare(rMosse.status)) throw new Error(messaggioErrore(rMosse.status));
        const g = await chatGroq(richiestaMosseGroq(promptDelleMosse, MODELLO_GROQ), chiaveGroq);
        if (!g.ok) {
          console.error('ai-workout: Groq (mosse)', g.stato, JSON.stringify(g.dati).slice(0, 500));
          throw new Error(messaggioErrore(g.stato));
        }
        esitoMosse = mosseDaTesto(g.dati?.choices?.[0]?.message?.content);
        if (!esitoMosse) throw new Error("L'IA di riserva ha risposto in un formato illeggibile: riprova.");
      }
      return new Response(JSON.stringify({ modo: 'mosse', mosse: esitoMosse!.mosse, troncate: esitoMosse!.troncate }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // «Prepara più workout con IA» (08/12/2026): con `modo: 'piu'` una sola
    // richiesta diventa fino a 7 workout coi loro giorni (regole.ts,
    // promptPiu). Il `prompt` può arrivare anche dalla trascrizione audio qui
    // sopra. La catena Gemini → Groq sta in _shared/iaJson.ts.
    if (body.modo === 'piu') {
      if (prompt.length > LUNGHEZZA_MASSIMA_FRASE) throw new Error("La richiesta è troppo lunga per l'IA.");
      const oggi = typeof body.oggi === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.oggi) ? body.oggi : new Date().toISOString().slice(0, 10);
      const promptDiPiu = promptPiu(prompt, oggi);
      const { testo } = await chiediJson({ prompt: promptDiPiu, richiestaGroq: richiestaPiuGroq(promptDiPiu, MODELLO_GROQ), fetchRetry: fetchWithRetry });
      const esitoPiu = piuDaTesto(testo);
      if (!esitoPiu) throw new Error("L'IA ha risposto in un formato illeggibile: riprova.");
      return new Response(JSON.stringify({ modo: 'piu', workout: esitoPiu.workout, nonCapito: esitoPiu.nonCapito, troncati: esitoPiu.troncati }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // La categoria del builder (12/10/2026): Hyrox scrive blocchi, Corsa
    // fasi, Custom una descrizione. Senza `categoria` è Hyrox, come chiedeva
    // l'app fino ad allora (regole.ts, CATEGORIE_IA).
    const categoria = categoriaIA(body.categoria);
    if (!categoria) throw new Error("Questa categoria non ha ancora la generazione con IA.");
    const { chiave } = CATEGORIE_IA[categoria];

    // Con l'allenamento già nel builder la richiesta è una MODIFICA: l'IA
    // restituisce l'allenamento intero e il client sostituisce (12/10/2026).
    // Senza, si genera come prima e il client aggiunge in coda.
    // `blocchiAttuali` è il nome che mandava l'app prima delle categorie.
    const attuali = body.attuali ?? body.blocchiAttuali;
    const modifica = istruzioniModifica(attuali, categoria);
    const systemPrompt = promptCategoria(categoria, prompt, attuali);

    // Chiamata gratuita all'API del modello Gemini 2.5 Flash
    const response = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: systemPrompt }] }],
        // Forza l'IA a rispondere con un JSON puro e valido!
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    const data = await response.json().catch(() => ({}));
    let risultato: unknown[] | string | null = null;
    if (data.candidates) {
      risultato = risultatoDaTesto(data.candidates[0].content.parts[0].text, categoria);
      if (!risultato) throw new Error("L'IA ha risposto in un formato illeggibile: riprova.");
    } else {
      console.error('ai-workout: Gemini', response.status, JSON.stringify(data).slice(0, 500));
      const chiaveGroq = Deno.env.get('GROQ_API_KEY');
      if (!chiaveGroq || !daRipiegare(response.status)) throw new Error(messaggioErrore(response.status));
      // La riserva: stesso prompt, a Groq.
      const g = await chatGroq(richiestaGroq(systemPrompt, MODELLO_GROQ, categoria), chiaveGroq);
      if (!g.ok) {
        console.error('ai-workout: Groq', g.stato, JSON.stringify(g.dati).slice(0, 500));
        throw new Error(messaggioErrore(g.stato));
      }
      risultato = risultatoDaTesto(g.dati?.choices?.[0]?.message?.content, categoria);
      if (!risultato) throw new Error("L'IA di riserva ha risposto in un formato illeggibile: riprova.");
    }

    // `modifica` dice al client se SOSTITUIRE o aggiungere: un client vecchio
    // non lo legge e aggiunge, come ha sempre fatto. Il risultato sta sotto la
    // sua chiave (`blocks`, `steps`, `testo`), e `categoria` dice al client che
    // la funzione conosce le categorie: una versione vecchia non la manda.
    return new Response(JSON.stringify({ categoria, [chiave]: risultato, modifica: !!modifica }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });

  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), { 
      status: 200, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
});
