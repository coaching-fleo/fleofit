// Il ruolo di chi accede (admin / coach / nessuno) viene dalla tabella `staff`.
// ADMIN_EMAILS è solo la riserva per quando la tabella non risponde (non è
// ancora creata, o la rete cade): vive qui e App.jsx la ri-esporta.

// Dal 10/12/2026 `demo@fleofit.it` (il revisore Apple) NON è admin: è un coach.
// L'admin nuovo è `admin@pushfit.it` (tools/admin-pushfit.sql).
export const ADMIN_EMAILS = ['coaching@federicoleo.it', 'alessandro.patrone@hotmail.it', 'federico_leo@hotmail.it', 'federico.leo88@gmail.com', 'admin@pushfit.it']

// Riserva dei coach, per la stessa ragione: se `staff` non risponde il revisore
// Apple deve vedere comunque l'interfaccia del coach, non quella dell'atleta
// (funzioni nascoste al revisore = rifiuto 2.3.1(a); ri-revisione finale, M-b).
export const COACH_RISERVA = ['demo@fleofit.it']

const normalizza = (email) => (email || '').trim().toLowerCase()

const riserva = (e) => (ADMIN_EMAILS.includes(e) ? 'admin' : COACH_RISERVA.includes(e) ? 'coach' : null)

/** `'admin'`, `'coach'` o `null` (= atleta). Mai un'eccezione. */
export async function leggiRuolo(supabase, email) {
  const e = normalizza(email)
  try {
    const { data, error } = await supabase.from('staff').select('ruolo').eq('email', e).maybeSingle()
    if (error) return riserva(e)
    return data?.ruolo === 'admin' || data?.ruolo === 'coach' ? data.ruolo : null
  } catch {
    return riserva(e)
  }
}

export const eStaff = (role) => role === 'admin' || role === 'coach'
export const eAdmin = (role) => role === 'admin'

/** Il profilo creato con l'iscrizione libera (serve solo all'interfaccia). */
export const iscrizioneLibera = (user) => user?.user_metadata?.iscrizione === 'libera'
