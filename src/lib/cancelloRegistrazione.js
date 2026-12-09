/**
 * Il cancello di chi ha GIÀ il profilo, per la registrazione aperta: il codice
 * di un coach arrivato da un link e la scelta Atleta · Coach · Centro dopo un
 * `updateUser` fallito. Sta qui, PIGRO, e non in App.jsx: lo importa solo chi
 * ne ha bisogno (un codice in attesa, uno tenuto per l'utente, un profilo senza
 * ruolo). L'atleta di tutti i giorni non lo scarica e non aspetta
 * l'interruttore prima della Home (revisione finale, M1; il chunk `index` è a
 * zero margine, CLAUDE.md §2).
 *
 * Non scrive stato né localStorage: risponde, e App.jsx decide (e controlla di
 * essere ancora il giro buono di `handleSession`).
 */
import { statoFunzione } from './funzioniApp'
import { entraConCodice, sonoAtletaDiUnCentro } from './invitoCentro'
import { leggiCodiceCoach } from './iscrizione'

/**
 * @param {{ inAttesa: string|null, salvatoQui: unknown }} p  il codice generico
 *   arrivato dal login, e quello tenuto per QUESTO utente (`pushfit_codice_coach_<uid>`).
 * @returns {Promise<{ dentro: boolean, tenuto: string|null, scegli: boolean }>}
 *   `dentro` = il codice era di un centro e ora ci è entrato; `tenuto` = il codice
 *   del coach da tenere per il foglio; `scegli` = mostrare le tre scelte.
 */
export async function codiciConProfilo(supabase, user, { inAttesa, salvatoQui }) {
  const aperta = (await statoFunzione('registrazione_aperta')) === 'tutti'
  let tenuto = aperta && typeof salvatoQui === 'string' && salvatoQui ? salvatoQui : null
  let dentro = false
  if (inAttesa) {
    // È chi ha un account ed è entrato dalla card «<centro> ti ha invitato» del
    // login: prima di buttarlo, il centro lo fa entrare (piano 4). Un codice dei
    // coach qui torna null e basta.
    dentro = !!(await entraConCodice(inAttesa))
    // Un codice di un coach, con la registrazione aperta, non si butta: resta in
    // attesa del foglio (Task 7). Solo se non era di un centro appena usato.
    if (aperta && !dentro) {
      const { stato } = await leggiCodiceCoach(supabase, inAttesa)
      if (stato === 'libero' || stato === 'gia_seguito' || stato === 'errore') tenuto = inAttesa
    }
  }
  // Riavvio dopo un `updateUser` fallito: la riga c'è ma il ruolo no, e
  // l'onboarding torna. La scelta serve ancora a chi non ha un codice
  // (altrimenti perderebbe `iscrizione: 'libera'`). Nemmeno all'atleta di un
  // centro: ha già un posto, non sceglie Coach (revisione finale, M6).
  let scegli = false
  if (aperta && !user.user_metadata?.role && !tenuto) {
    const { data: usato } = await supabase.from('invitation_codes').select('id').eq('used_by', user.id).maybeSingle()
    scegli = !usato && !(await sonoAtletaDiUnCentro(supabase, user.id))
  }
  return { dentro, tenuto, scegli }
}
