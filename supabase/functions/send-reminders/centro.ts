// Il promemoria del mattino e della sera è del coach personal (piano 3 del
// Centro, docs/memoria/centro.md). Le lezioni non sono nella lettura
// (`.is('lezione_id', null)`), quindi senza questa regola chi quel giorno ha
// solo una lezione riceveva «Giorno di Rest», e l'atleta solo centro (nessuna
// riga in coach_atleti) lo riceveva ogni giorno.
// Pura e senza Deno: la provano i test dell'app (promemoriaCentro.test.js).

export interface ContestoPromemoria {
  /** Ha un allenamento del personal quel giorno, non completato. */
  assegnato: boolean
  /** Chi ha una riga di lezione quel giorno. */
  conLezione: Set<string>
  /** Chi è atleta di un centro. */
  delCentro: Set<string>
  /** Chi ha un coach personal (una riga in coach_atleti). */
  conCoach: Set<string>
}

export function saltaPromemoria(uid: string, c: ContestoPromemoria): boolean {
  if (c.assegnato) return false
  if (c.conLezione.has(uid)) return true
  return c.delCentro.has(uid) && !c.conCoach.has(uid)
}
