// simulazioneHyrox.js — la simulazione di gara Hyrox scritta da «Genera con IA» (07/12/2026).
//
// L'IA scrive la gara intera (supabase/functions/ai-workout/regole.ts,
// SIMULAZIONE HYROX). Se il coach non ha detto la categoria, l'IA mette i pesi
// Open uomo e il builder CHIEDE quale categoria (regola del committente): la
// scelta riscrive qui i pesi, senza una seconda chiamata all'IA.
//
// 🔴 La tabella è COPIATA da `PESI_SIMULAZIONE` di regole.ts (la Edge Function
// non può importare da src/): simulazioneHyrox.test.js fallisce se divergono.

export const STAZIONI_GARA = [
  'SkiErg', 'Sled Push', 'Sled Pull', 'Burpees Broad Jumps',
  'Rowing', 'Farmers Carry', 'Sandbag Lunges', 'Wall Balls',
]

/** I pesi in kg (slitta compresa; Farmers Carry = un kettlebell). */
export const PESI_GARA = {
  'Open uomo': { 'Sled Push': '152', 'Sled Pull': '103', 'Farmers Carry': '24', 'Sandbag Lunges': '20', 'Wall Balls': '6' },
  'Open donna': { 'Sled Push': '102', 'Sled Pull': '78', 'Farmers Carry': '16', 'Sandbag Lunges': '10', 'Wall Balls': '4' },
  'Pro uomo': { 'Sled Push': '202', 'Sled Pull': '153', 'Farmers Carry': '32', 'Sandbag Lunges': '30', 'Wall Balls': '9' },
  'Pro donna': { 'Sled Push': '152', 'Sled Pull': '103', 'Farmers Carry': '24', 'Sandbag Lunges': '20', 'Wall Balls': '6' },
}

export const CATEGORIE_GARA = Object.keys(PESI_GARA)

const PAROLE_SIMULAZIONE = /simulaz|race\s*sim|gara\s+complet|hyrox\s+complet|gara\s+hyrox|hyrox\s+intero|gara\s+intera/i

/** Il testo del coach chiede una simulazione? */
export const chiedeSimulazione = (testo) => PAROLE_SIMULAZIONE.test(String(testo ?? ''))

/**
 * La categoria detta nel testo, o null. Servono il livello E il sesso:
 * «pro» da solo non dice quali pesi.
 */
export function categoriaDalTesto(testo) {
  const t = String(testo ?? '').toLowerCase()
  const livello = /\bpro\b/.test(t) ? 'Pro' : /\bopen\b/.test(t) ? 'Open' : null
  const sesso = /\b(donn[ae]|femmin\w*|ragazz[ae]|women|woman)\b/.test(t) ? 'donna'
    : /\b(uom(o|ini)|maschi\w*|ragazz[oi]|men|man)\b/.test(t) ? 'uomo' : null
  return livello && sesso ? `${livello} ${sesso}` : null
}

/** I blocchi contengono una gara (le otto stazioni nello stesso blocco)? */
export function contieneSimulazione(blocchi) {
  if (!Array.isArray(blocchi)) return false
  return blocchi.some(b => {
    const nomi = new Set((b?.exercises ?? []).map(e => e?.name))
    return STAZIONI_GARA.every(n => nomi.has(n))
  })
}

/**
 * I blocchi con i pesi della categoria. Tocca SOLO il "kg" delle stazioni
 * con un peso, nei blocchi che sono una gara; tutto il resto resta com'è.
 */
export function conPesiCategoria(blocchi, categoria) {
  const pesi = PESI_GARA[categoria]
  if (!pesi || !Array.isArray(blocchi)) return blocchi
  return blocchi.map(b => {
    if (!contieneSimulazione([b])) return b
    return {
      ...b,
      exercises: b.exercises.map(e => (pesi[e?.name] ? { ...e, kg: pesi[e.name] } : e)),
    }
  })
}

/** Serve la domanda della categoria? Solo per una gara nuova e un testo che non la dice. */
export const serveCategoria = (blocchi, testo) => contieneSimulazione(blocchi) && !categoriaDalTesto(testo)
