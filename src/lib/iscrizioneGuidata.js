// L'iscrizione guidata (10/12/2026, proposta «B+A» approvata dal committente):
// una domanda per schermata. Qui sta solo la LOGICA dei passi — quali domande,
// in che ordine, cosa manca per andare avanti, quanto è piena la barra — pura,
// per poterla provare senza montare niente. Le schermate stanno in
// `src/components/onboarding/`, il salvataggio in `Iscrizione.jsx`.
// Storia e motivi: docs/memoria/accesso.md, «Iscrizione guidata (10/12/2026)».

import { erroreProfilo } from './profiloAtleta'
import { NOME_APP } from './marchio'

/** Quanto può essere lungo il nome del centro (lo stesso limite di `iscrivimi_staff`). */
export const NOME_CENTRO_MAX = 60

export const ERRORE_TERMINI = 'Per iscriverti devi accettare i termini e condizioni.'
export const ERRORE_ACCORDO = 'Per iscriverti come coach o centro devi accettare l\'accordo sul trattamento dei dati.'

/**
 * Le domande, nell'ordine (senza il riepilogo finale). `scegli` = registrazione
 * aperta (Atleta · Coach · Centro); senza, è un atleta arrivato col codice di un
 * coach o l'invito di un centro, e il ruolo non si chiede.
 *
 * ⚠️ Peso e altezza si chiedono solo all'atleta: sono facoltativi, e a un coach
 * o a un centro non dicono niente. La data di nascita invece la vuole
 * `erroreProfilo` da tutti (età minima 14 anni), quindi resta per tutti.
 */
export function passiDi({ scegli, tipo }) {
  return [
    scegli && 'ruolo',
    scegli && tipo === 'centro' && 'centro',
    'nome',
    'nascita',
    (!scegli || tipo === 'athlete') && 'misure',
    'foto',
    scegli && tipo !== 'athlete' && 'accordo',
  ].filter(Boolean)
}

/** Cosa manca per lasciare il passo `id`, o `null`. Gli stessi testi della schermata unica di prima. */
export function erroreDelPasso(id, v) {
  switch (id) {
    case 'centro':
      return v.nomeCentro.trim() ? null : 'Scrivi il nome del centro.'
    case 'nome':
      if (!v.name.trim()) return 'Scrivi il tuo nome.'
      if (!v.surname.trim()) return 'Scrivi il tuo cognome.'
      return null
    case 'nascita':
      return erroreProfilo({ name: 'x', surname: 'x', dob: v.dob, weight: '', height: '' })
    case 'misure':
      return erroreProfilo({ name: 'x', surname: 'x', dob: '2000-01-01', weight: v.weight, height: v.height })
    case 'accordo':
      if (!v.termini) return ERRORE_TERMINI
      return v.accordo ? null : ERRORE_ACCORDO
    default:
      return null
  }
}

/**
 * Tornati a correggere una riga del riepilogo: il primo passo che ha ancora
 * qualcosa da sistemare, o il riepilogo (`passi.length`). Serve quando dal
 * riepilogo si cambia ruolo: da Atleta a Centro mancano il nome del centro e
 * l'accordo, e ci si va da soli invece di ripassare da tutte le domande.
 */
export function prossimoDalRiepilogo(passi, v) {
  const k = passi.findIndex((id) => erroreDelPasso(id, v))
  return k === -1 ? passi.length : k
}

/** Quanti segmenti ha la barra: sempre gli stessi, qualunque ruolo si scelga. */
export const segmentiTotali = (scegli) => (scegli ? 5 : 4)

/**
 * Fin dove è piena la barra (indice del segmento). ⚠️ La barra NON salta quando
 * cambia il ruolo: il nome del centro sta nel segmento del ruolo, e l'ultimo
 * segmento è «peso e altezza + foto» per l'atleta, «foto + accordo» per coach e
 * centro.
 */
export function segmentoDi(passo, { scegli, tipo }) {
  const base = scegli ? 1 : 0
  switch (passo) {
    case 'ruolo': case 'centro': return 0
    case 'nome': return base
    case 'nascita': return base + 1
    case 'misure': return base + 2
    case 'foto': return scegli && tipo !== 'athlete' ? base + 2 : base + 3
    case 'accordo': return base + 3
    default: return base + 4 // il riepilogo: tutto pieno
  }
}

/** Il testo che spiega l'accordo, in parole semplici. */
export const spiegaAccordo = (tipo) => `${tipo === 'centro' ? 'Come centro tratti' : 'Come coach tratti'} i dati dei tuoi atleti: allenamenti, sensazioni, peso. ${NOME_APP} li conserva per conto tuo, e lo mettiamo per iscritto in un accordo.`

export const nomeRuolo = { athlete: 'Atleta', coach: 'Coach', centro: 'Centro' }

/** «12 aprile 1995» da yyyy-MM-dd, o null. */
export function dataLeggibile(dob) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '')) return null
  return new Date(dob + 'T00:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
}
