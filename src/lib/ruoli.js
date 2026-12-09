// Il ruolo di chi accede (admin / coach / nessuno) viene dalla tabella `staff`.
// ADMIN_EMAILS è solo la riserva per quando la tabella non risponde (non è
// ancora creata, o la rete cade): vive qui e App.jsx la ri-esporta.

export const ADMIN_EMAILS = ['coaching@federicoleo.it', 'alessandro.patrone@hotmail.it', 'federico_leo@hotmail.it', 'federico.leo88@gmail.com', 'demo@fleofit.it']

const normalizza = (email) => (email || '').trim().toLowerCase()

/** `'admin'`, `'coach'` o `null` (= atleta). Mai un'eccezione. */
export async function leggiRuolo(supabase, email) {
  const e = normalizza(email)
  try {
    const { data, error } = await supabase.from('staff').select('ruolo').eq('email', e).maybeSingle()
    if (error) return ADMIN_EMAILS.includes(e) ? 'admin' : null
    return data?.ruolo === 'admin' || data?.ruolo === 'coach' ? data.ruolo : null
  } catch {
    return ADMIN_EMAILS.includes(e) ? 'admin' : null
  }
}

export const eStaff = (role) => role === 'admin' || role === 'coach'
export const eAdmin = (role) => role === 'admin'

/**
 * Vero se l'account è abilitato (colonna `abilitato_il` di `staff`: vuota = coach non
 * abilitato; dalla migrazione della registrazione aperta). Query a parte: se la colonna non
 * c'è ancora, o la lettura fallisce, si è abilitati (come prima). Solo una
 * riga assente vale «no».
 */
export async function leggiAbilitato(supabase, email) {
  try {
    const { data, error } = await supabase.from('staff').select('abilitato_il')
      .eq('email', normalizza(email)).maybeSingle()
    if (error) return true
    return !!data && !!data.abilitato_il
  } catch {
    return true
  }
}

/** Il profilo creato con l'iscrizione libera (serve solo all'interfaccia). */
export const iscrizioneLibera = (user) => user?.user_metadata?.iscrizione === 'libera'
