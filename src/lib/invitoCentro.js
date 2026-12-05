// L'ingresso nel centro col codice del link d'invito (piano 4 del Centro,
// docs/superpowers/plans/2026-12-05-centro-4-ingresso-scadenze.md).
//
// Il link del centro è lo stesso `/invito/<codice>` dei coach: il codice
// viaggia in `pushfit_invite_code` come gli altri, e il cancello dell'app
// (ProtectedRoute) prova anche questa strada. Per questo qui non si lancia
// mai: un errore vale «non è entrato».

import { riscattaInvito } from './centroDb'

/** Fa entrare chi ha fatto login nel centro dell'invito: l'id del centro, o `null`. */
export async function entraConCodice(codice) {
  try {
    return (await riscattaInvito(codice)) || null
  } catch (e) {
    console.warn('Invito del centro non riscattato:', e)
    return null
  }
}

/** È già atleta di un centro (chi ha chiuso l'app prima di finire il profilo). */
export async function sonoAtletaDiUnCentro(supabase, uid) {
  const { data, error } = await supabase.from('centro_membri')
    .select('centro_id').eq('utente_id', uid).eq('ruolo', 'atleta').limit(1)
  if (error) return false
  return (data || []).length > 0
}

/**
 * È atleta di QUEL centro. Serve a chi riapre il suo vecchio link: il database
 * risponde col centro anche se nel frattempo il titolare l'ha tolto.
 * Con un errore si dice sì: il centro poi lo mostra vuoto, ma non si nega
 * l'ingresso a chi è dentro per un guasto di rete.
 */
export async function sonoAtletaDelCentro(supabase, uid, centroId) {
  const { data, error } = await supabase.from('centro_membri')
    .select('centro_id').eq('utente_id', uid).eq('centro_id', centroId).eq('ruolo', 'atleta').limit(1)
  if (error) return true
  return (data || []).length > 0
}
