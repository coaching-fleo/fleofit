/**
 * «Anteprima come atleta» dello staff, admin E coach (dal 09/12/2026; prima
 * solo admin) (Impostazioni): una spunta del
 * DISPOSITIVO, `adminRoleOverride` = 'athlete' (CLAUDE.md §1.2).
 *
 * 🔴 Segnalazione del 18/11/2026: la spunta sopravviveva all'uscita. Sullo
 * stesso telefono, un atleta vero entrato dopo un admin in anteprima veniva
 * trattato dalle Impostazioni come admin (righe admin visibili, niente Garmin
 * né consenso), perché lì `role === 'athlete'` più la spunta vuol dire
 * «staff in anteprima». Ora la spunta si spegne uscendo, e all'accesso di
 * chiunque non sia staff.
 */
export const CHIAVE_ANTEPRIMA = 'adminRoleOverride'

const togli = () => {
  try { localStorage.removeItem(CHIAVE_ANTEPRIMA) } catch { /* storage non disponibile */ }
}

/** All'accesso: la spunta vale solo per lo staff vero (admin o coach). */
export function chiudiAnteprimaSeNonStaff(ruoloVero) {
  if (ruoloVero !== 'admin' && ruoloVero !== 'coach') togli()
}

/** All'uscita dall'account. */
export function chiudiAnteprima() {
  togli()
}

/** Un admin o un coach che guarda l'app come atleta: `role` dice 'athlete', ma non lo è. */
export function inAnteprimaAtleta() {
  try { return localStorage.getItem(CHIAVE_ANTEPRIMA) === 'athlete' } catch { return false }
}
