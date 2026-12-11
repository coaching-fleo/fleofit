// La logica dell'atleta del centro (piano 3, docs/superpowers/plans/2026-12-05-centro-3-atleta.md).
// Pura: decide cosa mostra una lezione e con quali parole. Le regole vere
// (posti, sospensione, inizio) le impone il database in `prenota`; qui si
// evita solo di offrire un bottone che il database rifiuterebbe.

import { lezioneIniziata, postiLiberi } from './centro'

/**
 * Cosa può fare l'atleta su una lezione. Ordine: annullata → cominciata →
 * prenotato → sospeso → piena → libera. Un prenotato sospeso resta
 * «prenotato»: le prenotazioni le toglie la pulizia notturna, non l'interfaccia.
 */
export function statoLezione(lezione, { stato = 'attivo', adesso = new Date() } = {}) {
  if (lezione.annullata) return 'annullata'
  if (lezioneIniziata(lezione, adesso)) return 'cominciata'
  if (lezione.prenotato) return 'prenotato'
  if (stato === 'sospeso') return 'sospeso'
  if (postiLiberi(lezione) === 0) return 'piena'
  return 'libera'
}

export function testoPostiLiberi(lezione) {
  const n = postiLiberi(lezione)
  if (n === 0) return 'Piena'
  return n === 1 ? '1 posto libero' : `${n} posti liberi`
}

export const testoSospeso = (centro) =>
  `Il tuo abbonamento risulta scaduto: chiedi a ${centro} di aggiornare la data.`

/** Le risposte di `prenota` / `cancella_prenotazione` in italiano; `null` se è andata. */
export function testoEsito(esito, { azione, centro }) {
  if (esito === 'ok') return null
  if (esito === 'non_attivo') return testoSospeso(centro)
  if (esito === 'piena') return 'La lezione si è appena riempita.'
  if (esito === 'chiusa') {
    return azione === 'cancella'
      ? 'La lezione è già cominciata: non si può più cancellare.'
      : 'La lezione è già cominciata o è stata annullata.'
  }
  return azione === 'cancella'
    ? 'Non sono riuscito a cancellare. Controlla la connessione e riprova.'
    : 'Non sono riuscito a prenotare. Controlla la connessione e riprova.'
}

const chiave = (l) => `${l.data} ${String(l.ora).slice(0, 5)}`

/** La prima lezione prenotata, non annullata e non ancora cominciata. */
export function prossimaLezione(lezioni, adesso = new Date()) {
  return [...lezioni]
    .filter(l => l.prenotato && !l.annullata && !lezioneIniziata(l, adesso))
    .sort((a, b) => chiave(a).localeCompare(chiave(b)))[0] ?? null
}

/**
 * Il workout da mostrare per una riga di `athlete_workouts`. Per una lezione
 * `workouts` è il SEGNAPOSTO («Allenamento al …»): il workout vero è
 * `workout_lezione`, letto a parte (`workoutLezioni` di centroDb).
 */
export function workoutDellaRiga(riga, workoutLezione) {
  return riga.lezione_id ? (workoutLezione ?? null) : (riga.workouts ?? null)
}

/** Le lezioni che l'atleta vede: quelle tolte da una chiusura del box spariscono (una annullata a mano resta, con «Annullata»). */
export const lezioniVisibiliAtleta = (lezioni) =>
  (lezioni || []).filter(l => !(l.annullata && l.chiusura_id))
