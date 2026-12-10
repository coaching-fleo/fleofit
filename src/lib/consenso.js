import { format, isValid, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'

/**
 * Il consenso al trattamento dei dati di allenamento e salute, anche con l'IA
 * (docs/superpowers/specs/2026-10-14-consenso-privacy-design.md).
 *
 * Si registra nei metadati dell'utente (`user_metadata.consenso`), non in una
 * tabella: lo schema è congelato (CLAUDE.md §0, 0-bis), e il consenso serve
 * solo a dimostrarlo e a sapere quando richiederlo — nessuno deve leggerlo per
 * escludere qualcuno, perché senza consenso nell'app non si entra.
 *
 * 🔴 VERSIONE_CONSENSO cambia SOLO se cambia ciò che l'atleta accetta (il testo
 * delle caselle: un dato di salute nuovo, uno scopo nuovo). Alzarla rifà
 * comparire la schermata a tutti gli atleti alla prossima apertura. Una
 * modifica della sola informativa NON la cambia: per quella c'è la versione in
 * `public/privacy-policy.html` (meta `versione-policy`).
 */
export const VERSIONE_CONSENSO = 1

/** L'informativa pubblicata: assoluta, perché dentro l'app nativa `/privacy` non esiste. */
export const URL_INFORMATIVA = 'https://pushfit.it/privacy'

/** I termini e condizioni (`public/termini.html`, a `/termini` su Vercel): assoluti per lo stesso motivo. */
export const URL_TERMINI = 'https://pushfit.it/termini'

/** L'accordo sul trattamento dei dati con i coach, art. 28 GDPR (`public/accordo-dati.html`). */
export const URL_ACCORDO = 'https://pushfit.it/accordo-dati'

/**
 * Versione dell'accordo sul trattamento dei dati accettato da chi si iscrive da
 * coach o centro (`user_metadata.accordo`). Si alza solo se cambia la sostanza
 * dell'accordo (`public/accordo-dati.html`).
 */
export const VERSIONE_ACCORDO = 1

/** Ciò che si scrive nei metadati accettando l'accordo. */
export function datiAccordo(adesso = new Date()) {
  return { versione: VERSIONE_ACCORDO, il: adesso.toISOString() }
}

/**
 * Versione dei termini e condizioni (`public/termini.html`) accettati da chi si
 * iscrive (`user_metadata.termini`, accanto a `accordo`). Dal 10/12/2026 li
 * accetta TUTTI, atleti compresi: un atleta che si iscrive da solo è un nostro
 * utente (docs/memoria/accesso.md, «Iscrizione guidata»). Si alza solo se cambia
 * la sostanza dei termini.
 */
export const VERSIONE_TERMINI = 1

/** Ciò che si scrive nei metadati accettando i termini. */
export function datiTermini(adesso = new Date()) {
  return { versione: VERSIONE_TERMINI, il: adesso.toISOString() }
}

/**
 * `true` se all'utente va chiesto il consenso prima di entrare.
 * Lo staff (admin e coach) non lo vede: i coach usano l'app per lavoro, non
 * sono le persone di cui il coaching tratta i dati di salute.
 */
export function serveConsenso(user, eStaff) {
  if (!user || eStaff) return false
  return user.user_metadata?.consenso?.versione !== VERSIONE_CONSENSO
}

/** Ciò che si scrive nei metadati accettando. */
export function datiConsenso(adesso = new Date()) {
  return { versione: VERSIONE_CONSENSO, il: adesso.toISOString() }
}

/** «27 ott 2026», o `null` se il consenso (o la sua data) non c'è. */
export function dataConsenso(user) {
  const il = user?.user_metadata?.consenso?.il
  if (!il) return null
  const data = parseISO(il)
  return isValid(data) ? format(data, 'd MMM yyyy', { locale: it }) : null
}
