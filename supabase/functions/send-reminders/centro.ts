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

// ── La push di scadenza al titolare (piano 4 del Centro) ────────────────────
// Il primo giorno in cui l'abbonamento risulta «scaduto» è il giorno DOPO la
// scadenza (il giorno stesso l'atleta è ancora attivo: la push direbbe il
// falso). Una push per centro, anche con più atleti; nessuna all'atleta.

/** Oggi in Italia, `yyyy-MM-dd`. */
export function oggiRoma(adesso: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(adesso)
}

/** `yyyy-MM-dd` meno un giorno. */
export function giornoPrima(giorno: string): string {
  return new Date(Date.parse(`${giorno}T12:00:00Z`) - 86400000).toISOString().slice(0, 10)
}

export interface Avviso { utente: string, titolo: string, corpo: string, route: string }

export function avvisiScadenza(
  righe: { centro_id: string, utente_id: string, scadenza: string | null }[],
  centri: Map<string, { nome: string, titolare: string }>,
  nomi: Map<string, string>,
  oggi: string,
): Avviso[] {
  const ieri = giornoPrima(oggi)
  const perCentro = new Map<string, string[]>()
  for (const r of righe) {
    // Senza titolare (account cancellato, `on delete set null`) non c'è a chi dirlo:
    // una riga con user_id null farebbe fallire l'insert di TUTTE le notifiche.
    if (r.scadenza !== ieri || !centri.get(r.centro_id)?.titolare) continue
    if (!perCentro.has(r.centro_id)) perCentro.set(r.centro_id, [])
    perCentro.get(r.centro_id)!.push(r.utente_id)
  }
  const fuori: Avviso[] = []
  for (const [id, atleti] of perCentro) {
    const primo = nomi.get(atleti[0]) || 'un atleta'
    const altri = atleti.length - 1
    const chi = altri === 0 ? primo : altri === 1 ? `${primo} e di un altro atleta` : `${primo} e di altri ${altri} atleti`
    fuori.push({ utente: centri.get(id)!.titolare, titolo: 'Abbonamento scaduto', corpo: `L'abbonamento di ${chi} è scaduto.`, route: `/centro/${id}?scheda=atleti` })
  }
  return fuori
}
