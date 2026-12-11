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
// Il giorno stesso della scadenza (decisione del committente, 05/12/2026):
// quel giorno l'abbonamento vale ancora, quindi il testo dice «scade oggi» e
// non «è scaduto». Una push per centro, anche con più atleti; nessuna all'atleta.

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
  const perCentro = new Map<string, string[]>()
  for (const r of righe) {
    // Senza titolare (account cancellato, `on delete set null`) non c'è a chi dirlo:
    // una riga con user_id null farebbe fallire l'insert di TUTTE le notifiche.
    if (r.scadenza !== oggi || !centri.get(r.centro_id)?.titolare) continue
    if (!perCentro.has(r.centro_id)) perCentro.set(r.centro_id, [])
    perCentro.get(r.centro_id)!.push(r.utente_id)
  }
  const fuori: Avviso[] = []
  for (const [id, atleti] of perCentro) {
    const primo = nomi.get(atleti[0]) || 'un atleta'
    const altri = atleti.length - 1
    const chi = altri === 0 ? primo : altri === 1 ? `${primo} e di un altro atleta` : `${primo} e di altri ${altri} atleti`
    fuori.push({ utente: centri.get(id)!.titolare, titolo: 'Abbonamento in scadenza', corpo: `L'abbonamento di ${chi} scade oggi.`, route: `/centro/${id}?scheda=atleti` })
  }
  return fuori
}

// ── La push «lezione annullata» ai prenotati (orario guidato) ───────────────
// Una push per persona, anche con più lezioni annullate. Niente date-fns: la
// Edge Function non lo ha, e il giorno si calcola da `yyyy-MM-dd` in UTC (nessuna
// deriva di fuso).

const GIORNI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

/** `2026-12-15` → `mar 15 dic`. */
export function giornoBreve(data: string): string {
  const [a, m, g] = data.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1, g))
  return `${GIORNI[d.getUTCDay()]} ${g} ${MESI[m - 1]}`
}

/**
 * Il `like` con cui la Edge Function cerca le notifiche «lezione annullata» già
 * mandate: trova la rotta di oggi (`/mio-centro?centro=…&lezione=…`) e quella
 * di prima del 12/12/2026 (`/mio-centro?lezione=…`), ancora nel database.
 */
export const MODELLO_ROTTA_ANNULLATE = '/mio-centro?%lezione=%'

// La rotta porta anche il centro: CentroAtleta legge solo `?centro=`, e chi è
// iscritto a due centri finiva sul primo.
export function avvisiAnnullate(
  centroId: string,
  lezioni: { id: string, data: string, ora: string, nome: string }[],
  prenotazioni: { lezione_id: string, atleta_id: string }[],
  gia: { user_id: string, route: string }[],
): Avviso[] {
  const perId = new Map(lezioni.map(l => [l.id, l]))
  const perAtleta = new Map<string, typeof lezioni>()
  for (const p of prenotazioni) {
    const l = perId.get(p.lezione_id)
    if (!l) continue
    if (!perAtleta.has(p.atleta_id)) perAtleta.set(p.atleta_id, [])
    const lista = perAtleta.get(p.atleta_id)!
    if (!lista.some(x => x.id === l.id)) lista.push(l)
  }
  const fuori: Avviso[] = []
  for (const [utente, lista] of perAtleta) {
    const ids = lista.map(l => l.id)
    // Chi ha già una notifica con l'id di una di queste lezioni non la riceve due volte
    // (basta una: chiudere, riaprire e richiudere non avvisa di nuovo).
    if (gia.some(g => g.user_id === utente && ids.some(id => g.route.includes(id)))) continue
    lista.sort((x, y) => `${x.data} ${x.ora}`.localeCompare(`${y.data} ${y.ora}`))
    const prima = lista[0]
    const route = `/mio-centro?centro=${centroId}&lezione=${prima.id}`
    if (lista.length === 1) {
      fuori.push({ utente, titolo: 'Lezione annullata', corpo: `${prima.nome} di ${giornoBreve(prima.data)} alle ${prima.ora.slice(0, 5)} è annullata.`, route })
    } else {
      const stessoGiorno = lista.every(l => l.data === prima.data)
      const corpo = stessoGiorno
        ? `Le tue ${lista.length} lezioni di ${giornoBreve(prima.data)} sono annullate.`
        : `Le tue ${lista.length} lezioni prenotate sono annullate.`
      fuori.push({ utente, titolo: 'Lezione annullata', corpo, route })
    }
  }
  return fuori
}
