// Chi segue l'atleta: il nome del SUO coach, per «Mario Rossi ti segue da oggi».
//
// Fino all'11/11/2026 qui c'era una costante, 'Federico Leo': uno studio con un
// coach solo. Col multi-coach era sbagliata per chiunque entrasse col codice di
// un altro coach.
//
// 🔴 Il nome non si legge dal database dal lato atleta: la riga `athletes` del
// coach è protetta (policy «athletes proprio, del coach, admin»), e una
// funzione SQL sarebbe una migrazione (schema congelato, CLAUDE.md §0). Lo dà
// la Edge Function `mio-coach`, che risponde solo per chi chiama.
//
// La risposta si tiene sul dispositivo (`pushfit_coach_<uid>`): senza rete, o
// prima che la funzione sia pubblicata, `BenvenutoCoach` usa l'ultima, e senza
// nemmeno quella scrive «Il tuo coach ti segue da oggi». Mai un nome inventato.
import { leggiJson, scriviJson } from './offlineQueue'

/**
 * Evento di window: l'atleta si è collegato a un coach adesso. Chi mostra il
 * coach (la Home) rilegge `leggiMioCoach`. Sta qui e non in iscrizione.js
 * perché la Home già importa questo file, e iscrizione.js no (pigro).
 */
export const EVENTO_COACH_COLLEGATO = 'pushfit:coach-collegato'

const chiave = (uid) => `pushfit_coach_${uid}`

// Dal 09/12/2026 `mio-coach` risponde `{haCoach, nome}`; la versione vecchia
// solo `{nome}`. `haCoach: null` = non si sa (rete, errore, risposta vecchia
// senza nome). Sul dispositivo si salva `{haCoach, nome}` (la stringa di prima
// si legge ancora, come «ha un coach di nome …»).
function salvato(uid) {
  if (!uid) return null
  const v = leggiJson(chiave(uid), null)
  if (typeof v === 'string') return v.trim() ? { haCoach: true, nome: v.trim() } : null
  if (v && typeof v === 'object' && typeof v.haCoach === 'boolean') {
    return { haCoach: v.haCoach, nome: typeof v.nome === 'string' && v.nome.trim() ? v.nome.trim() : null }
  }
  return null
}

/** L'ultimo `haCoach` salvato su questo dispositivo, o `null` (non si sa). */
export function haCoachSalvato(uid) {
  return salvato(uid)?.haCoach ?? null
}

/**
 * La Home «senza coach» (spec registrazione aperta §7): solo con l'interruttore
 * acceso, per chi si è iscritto libero, con la certezza che non ha coach
 * (`haCoach === false`: `null` = non si sa, MAI il caso «senza coach») e senza
 * un centro (`tipoCentro` 'personal' o 'nessuno', da `useCentroAtleta`: senza coach
 * né centro dice 'nessuno'; `null` = non ancora letto).
 */
export function eSenzaCoach({ acceso, libera, haCoach, tipoCentro }) {
  return acceso === true && libera === true && haCoach === false
    && (tipoCentro === 'personal' || tipoCentro === 'nessuno')
}

/** L'ultimo nome salvato su questo dispositivo, o `null`. */
export function coachSalvato(uid) {
  return salvato(uid)?.nome ?? null
}

/**
 * Quanto la Home dell'iscritto libero aspetta `mio-coach` prima di smettere di
 * mostrare lo scheletro: poi vale «non so» (la Home di oggi), e la risposta, se
 * arriva dopo, conta lo stesso (revisione finale, M9).
 */
export const ATTESA_MIO_COACH_MS = 6000

/**
 * Chiede alla funzione chi segue l'atleta e salva la risposta certa.
 * @returns {Promise<{haCoach: boolean|null, nome: string|null}>} se la risposta
 * non serve torna l'ultima salvata, o `{haCoach: null, nome: null}`.
 */
export async function leggiMioCoach(supabase, uid) {
  const incerto = () => salvato(uid) ?? { haCoach: null, nome: null }
  try {
    const { data, error } = await supabase.functions.invoke('mio-coach', { body: {} })
    if (error || !data || typeof data !== 'object') return incerto()
    const nome = typeof data.nome === 'string' && data.nome.trim() ? data.nome.trim() : null
    let haCoach
    if (typeof data.haCoach === 'boolean') haCoach = data.haCoach
    else haCoach = nome ? true : null // funzione vecchia: senza nome non si sa
    if (haCoach === null) return incerto()
    const risposta = { haCoach, nome: haCoach ? nome : null }
    scriviJson(chiave(uid), risposta)
    return risposta
  } catch {
    return incerto()
  }
}
