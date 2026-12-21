/**
 * Le letture e scritture di «Invita un atleta» (pagina Atleti). Stessa tabella
 * e stesse colonne di Impostazioni → Codici invito: nessuna migrazione.
 */
import { supabase } from '../supabaseClient'
import { nuovoCodiceInvito } from './invitiAtleti'

/** Crea un codice di questo coach; torna il codice. */
export async function creaInvito(coach) {
  const code = nuovoCodiceInvito()
  const { error } = await supabase.from('invitation_codes').insert({ code, created_by: coach, is_active: true })
  if (error) throw error
  return code
}

/**
 * Gli inviti di questo coach non ancora usati, dal più recente.
 * 🔴 Solo i SUOI, anche per un admin: la pagina Atleti dice «chi sta arrivando
 * da me», e la policy lascerebbe leggere i codici liberi di tutti (vedi
 * `caricaCodici` di Settings.jsx).
 */
export async function elencoInviti(coach) {
  if (!coach) return []
  const { data, error } = await supabase.from('invitation_codes').select('id, code, created_at')
    .eq('created_by', coach).eq('is_active', true).is('used_by', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data || []
}

export async function eliminaInvito(id) {
  const { error } = await supabase.from('invitation_codes').delete().eq('id', id)
  if (error) throw error
}
