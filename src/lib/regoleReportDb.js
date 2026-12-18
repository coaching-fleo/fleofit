// Le regole del report del coach nel database (`regole_coach`, una riga per
// coach). Il dato e i suoi limiti stanno in `regoleReport.js`.
//
// 🔴 Il report non aspetta mai questa lettura per essere giusto: ogni errore,
// riga assente o tabella non ancora applicata vale «valori iniziali».

import { REGOLE_PREDEFINITE, normalizzaRegole, rigaDaRegole } from './regoleReport'

const tabellaAssente = (error) => !!error && (error.code === '42P01' || error.code === 'PGRST205')
const iniziali = () => ({ ...REGOLE_PREDEFINITE, spente: [] })

/** Le regole del coach `uid`: `{ regole, manca, errore }`. */
export async function leggiRegole(supabase, uid) {
  if (!supabase || !uid) return { regole: iniziali(), manca: false, errore: false }
  try {
    const { data, error } = await supabase.from('regole_coach').select('*').eq('coach', uid).maybeSingle()
    if (error) return { regole: iniziali(), manca: tabellaAssente(error), errore: !tabellaAssente(error) }
    return { regole: normalizzaRegole(data), manca: false, errore: false }
  } catch {
    return { regole: iniziali(), manca: false, errore: true }
  }
}

/** Salva le regole del coach `uid`. Torna `{ errore }`, null se è andata. */
export async function salvaRegole(supabase, uid, regole) {
  try {
    const { error } = await supabase.from('regole_coach').upsert(
      { coach: uid, ...rigaDaRegole(regole), aggiornato_at: new Date().toISOString() },
      { onConflict: 'coach' },
    )
    if (!error) return { errore: null }
    if (tabellaAssente(error)) return { errore: 'Le regole non si possono ancora salvare: manca la tabella nel database.' }
    if (error.code === '42501') return { errore: 'Questo account non può modificare le regole del report.' }
    return { errore: error.message || 'Salvataggio non riuscito.' }
  } catch (e) {
    return { errore: e?.message || 'Salvataggio non riuscito.' }
  }
}
