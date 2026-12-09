/**
 * Iscrizione libera (staff) e collegamento atleta-coach: il lato client delle
 * funzioni di `supabase/schema/registrazione_aperta_2026-12-09.sql`.
 *
 * Finché la migrazione non è applicata le funzioni non esistono: i
 * chiamanti ricevono `'assente'` e l'app si comporta come prima. Anche una
 * risposta che non è un oggetto (ambiente di prova, test) conta come assente.
 */

import { scriviJson } from './offlineQueue'
import { EVENTO_COACH_COLLEGATO, eSenzaCoach } from './coach'

export { EVENTO_COACH_COLLEGATO, eSenzaCoach }

const FUNZIONE_ASSENTE = ['PGRST202', '42883']

// L'interruttore spento lato server (revisione finale, I1): iscrivimi_staff e
// collega_coach rispondono 42501 «registrazione chiusa». Non è un guasto: si
// dice all'utente che le iscrizioni sono chiuse, e non si riprova da soli.
const registrazioneChiusa = (error) => error?.code === '42501' && /registrazione chiusa/i.test(error?.message || '')

const senzaFunzione = ({ data, error }) =>
  error ? FUNZIONE_ASSENTE.includes(error.code) : (data === null || typeof data !== 'object' || Array.isArray(data))

/** @returns {Promise<{esito:'fatto'|'gia_staff'|'chiusa'|'assente'|'errore', centroId?:string}>} */
export async function iscrivimiStaff(supabase, tipo, nomeCentro) {
  try {
    const r = await supabase.rpc('iscrivimi_staff', { p_tipo: tipo, p_nome_centro: nomeCentro ?? null })
    if (senzaFunzione(r)) return { esito: 'assente' }
    if (r.error) return { esito: registrazioneChiusa(r.error) ? 'chiusa' : 'errore' }
    const { stato, centro_id: centroId } = r.data
    if (stato !== 'fatto' && stato !== 'gia_staff') return { esito: 'errore' }
    return { esito: stato, ...(centroId ? { centroId } : {}) }
  } catch {
    return { esito: 'errore' }
  }
}

/**
 * Parte pura: dalla risposta di `codice_invito_coach` allo stato per la UI.
 * `gia_mio` = il coach del codice segue già chi chiama; `gia_seguito` = il
 * codice è buono ma chi chiama ha già altri coach (si sceglie se tenerli);
 * `libero` = codice buono, nessun coach.
 */
export function statoCollegamento(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { stato: 'assente' }
  if (data.sono_staff) return { stato: 'staff' }
  if (!data.valido) return { stato: 'non_valido' }
  const coach = typeof data.coach === 'string' && data.coach.trim() ? data.coach.trim() : undefined
  const coachId = data.coach_id || undefined
  const attuali = Array.isArray(data.attuali) ? data.attuali : []
  const base = { ...(coach ? { coach } : {}), ...(coachId ? { coachId } : {}), attuali }
  if (data.gia_mio) return { stato: 'gia_mio', ...base }
  return { stato: attuali.length > 0 ? 'gia_seguito' : 'libero', ...base }
}

export async function leggiCodiceCoach(supabase, codice) {
  try {
    const r = await supabase.rpc('codice_invito_coach', { p_codice: codice })
    if (senzaFunzione(r)) return { stato: 'assente' }
    if (r.error) return { stato: 'errore' }
    return statoCollegamento(r.data)
  } catch {
    return { stato: 'errore' }
  }
}

/** @returns {Promise<{esito:'collegato'|'gia_seguito'|'non_valido'|'staff'|'senza_profilo'|'chiusa'|'assente'|'errore', coachId?:string}>} */
export async function collegaCoach(supabase, codice, sostituisci = false) {
  try {
    const r = await supabase.rpc('collega_coach', { p_codice: codice, p_sostituisci: sostituisci })
    if (senzaFunzione(r)) return { esito: 'assente' }
    if (r.error) return { esito: registrazioneChiusa(r.error) ? 'chiusa' : 'errore' }
    const { esito, coach_id: coachId } = r.data
    if (!['collegato', 'gia_seguito', 'non_valido', 'staff', 'senza_profilo'].includes(esito)) return { esito: 'errore' }
    if (esito === 'collegato' && typeof window !== 'undefined') {
      // La Home (e chi mostra il coach) rilegge chi lo segue.
      try { window.dispatchEvent(new Event(EVENTO_COACH_COLLEGATO)) } catch { /* un di più */ }
    }
    if (esito === 'collegato' && coachId) {
      // Avvisa il coach, senza aspettare e senza che un errore si senta.
      try {
        Promise.resolve(supabase.functions.invoke('send-reminders', {
          body: { mode: 'coach_notification', action: 'collegato', coach_id: coachId },
        })).catch(() => {})
      } catch { /* l'avviso è un di più */ }
    }
    return { esito, ...(coachId ? { coachId } : {}) }
  } catch {
    return { esito: 'errore' }
  }
}

/** Vero se la richiesta di accesso allo staff è partita. */
export async function mandaRichiestaStaff(supabase) {
  try {
    const { data, error } = await supabase.functions.invoke('richiesta-staff', { body: {} })
    return !error && data?.inviata === true
  } catch {
    return false
  }
}

export const chiaveMailStaff = (uid) => `pushfit_mail_staff_${uid}`

/**
 * La mail «nuovo coach/centro» a noi, con memoria: se la funzione non risponde
 * (rete, deploy) si ricorda in `pushfit_mail_staff_<uid>` e si riprova al prossimo
 * avvio. `{inviata:false}` con una risposta del server (già mandata, non serve)
 * NON è un errore: il flag si toglie. Mai un'eccezione.
 * @returns {Promise<{risposto:boolean, inviata:boolean}>}
 */
export async function inviaRichiestaStaff(supabase, uid) {
  let r = { risposto: false, inviata: false }
  try {
    const { data, error } = await supabase.functions.invoke('richiesta-staff', { body: {} })
    if (!error && data && typeof data === 'object') r = { risposto: true, inviata: data.inviata === true }
  } catch { /* resta non risposto */ }
  if (r.risposto) localStorage.removeItem(chiaveMailStaff(uid))
  else scriviJson(chiaveMailStaff(uid), true)
  return r
}
