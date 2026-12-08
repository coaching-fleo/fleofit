// Il punto unico per chiedere all'IA una risposta in JSON (08/12/2026).
//
// Gemini 2.5 Flash, e se Gemini è senza quota o sovraccarico la riserva Groq.
// ⚠️ È l'unico punto per i modi NUOVI (oggi `piu`): chi chiama non sa quale
// modello risponde. Il modo `mosse`, il ramo per categoria e la trascrizione
// hanno ancora la propria catena in `ai-workout/index.ts`: portarle qui è un
// lavoro a parte, per passare davvero a Claude vanno cambiate anche quelle.
// ⚠️ Usa Deno.env: lo importa solo `index.ts`, mai `regole.ts` (vitest).
// `fetchRetry` arriva da chi chiama (è la `fetchWithRetry` di ai-workout).

import { chatGroq } from './groq.ts'
import { daRipiegare, messaggioErrore } from '../ai-workout/regole.ts'

type Opzioni = {
  prompt: string
  /** Il corpo della richiesta a Groq per questo prompt (es. `richiestaPiuGroq`). */
  richiestaGroq: unknown
  fetchRetry: (url: string, options: unknown) => Promise<Response>
}

/** Torna il testo JSON della risposta; lancia `Error(messaggio per l'app)` se nessuna IA risponde. */
export async function chiediJson({ prompt, richiestaGroq, fetchRetry }: Opzioni): Promise<{ testo: string }> {
  const chiaveGemini = Deno.env.get('GEMINI_API_KEY')
  if (!chiaveGemini) throw new Error('Chiave API GEMINI_API_KEY non trovata per generare l\'allenamento.')
  const r = await fetchRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${chiaveGemini}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  })
  const d = await r.json().catch(() => ({}))
  if (d.candidates) return { testo: String(d.candidates[0]?.content?.parts?.[0]?.text ?? '') }
  console.error('ai-workout: Gemini (json)', r.status, JSON.stringify(d).slice(0, 500))
  const chiaveGroq = Deno.env.get('GROQ_API_KEY')
  if (!chiaveGroq || !daRipiegare(r.status)) throw new Error(messaggioErrore(r.status))
  const g = await chatGroq(richiestaGroq, chiaveGroq)
  if (!g.ok) {
    console.error('ai-workout: Groq (json)', g.stato, JSON.stringify(g.dati).slice(0, 500))
    throw new Error(messaggioErrore(g.stato))
  }
  return { testo: String(g.dati?.choices?.[0]?.message?.content ?? '') }
}
