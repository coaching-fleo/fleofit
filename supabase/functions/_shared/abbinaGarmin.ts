// Le regole che decidono se un'attività di Garmin completa un workout assegnato.
// Pure, senza Deno né rete: le chiama il webhook (Task 5) e le prova Vitest.
// Spec §3, «Completamento automatico».

// ⚠️ DA VERIFICARE: i valori di `activityType` non sono elencati nello Swagger di Garmin.
// Sono quelli noti; si correggono al primo test vero leggendo `tipo` in `garmin_attivita`
// (docs/memoria/garmin.md, «Fase 1 · formato verificato»).
const CORSA = ['RUNNING', 'TRAIL_RUNNING', 'TREADMILL_RUNNING', 'TRACK_RUNNING'];

/**
 * Che cosa è stato fatto decide dove va (richiesta del committente, 26/11/2026):
 * per ogni tipo di Garmin le categorie che può completare, in ordine di
 * preferenza. Una corsa completa SOLO una Corsa: se quel giorno non c'è, diventa
 * un allenamento libero (Custom), mai un Hyrox o un Gym. Un tipo che non è qui
 * (bici, nuoto, camminata, yoga…) non completa niente e diventa libero.
 * Custom ed Event non ci sono: non si completano mai in automatico.
 * ⚠️ `HYROX` è il profilo Hyrox degli orologi recenti: nome da verificare alla
 * prima attività vera (`select tipo from garmin_attivita`).
 */
export const CATEGORIE_PER_TIPO: Record<string, ('Running' | 'Hyrox' | 'Gym')[]> = {
  ...Object.fromEntries(CORSA.map((t) => [t, ['Running']])),
  HYROX: ['Hyrox'],
  INDOOR_ROWING: ['Hyrox'],
  HIIT: ['Hyrox', 'Gym'],
  INDOOR_CARDIO: ['Hyrox', 'Gym'],
  STRENGTH_TRAINING: ['Gym', 'Hyrox'],
  // «Altro» è come registra un Hyrox chi non ha il profilo apposta.
  OTHER: ['Hyrox'],
};

/** La stessa tabella vista dalla categoria (la legge il test). */
export const TIPI_PER_CATEGORIA: Record<'Running' | 'Hyrox' | 'Gym', string[]> = {
  Running: [], Hyrox: [], Gym: [],
};
for (const [tipo, categorie] of Object.entries(CATEGORIE_PER_TIPO)) {
  for (const c of categorie) TIPI_PER_CATEGORIA[c].push(tipo);
}

export const MINUTI_MINIMI = 10;

/**
 * La soglia in minuti dal secret GARMIN_MINUTI_MINIMI: SOLO per le prove (il 30/10/2026
 * lo si mette a 1 per completare i workout da 1 minuto). Vale un intero da 1 a 60;
 * assente o sbagliato = MINUTI_MINIMI. Prima della produzione il secret si cancella.
 */
export function minutiMinimi(valore: string | undefined): number {
  const v = (valore ?? '').trim();
  if (!/^\d+$/.test(v)) return MINUTI_MINIMI;
  const n = Number(v);
  return n >= 1 && n <= 60 ? n : MINUTI_MINIMI;
}
export const FRAZIONE_STIMA = 0.5;
/**
 * Un'attività più vecchia di così, quando arriva, non completa niente: è il
 * backfill di un RIcollegamento (che tiene il `collegato_at` di prima) o una
 * sincronizzazione molto tardiva. Una settimana copre il viaggio senza telefono.
 */
export const GIORNI_MASSIMI = 7;

export type Candidato = {
  id: string;
  giorno: string;
  categoria: string | null;
  completato: boolean;
  durataStimataMin: number | null;
};

type RigaAttivita = {
  giorno: string;
  tipo: string;
  durata_s: number | null;
  inizio: string;
  abbinamento: string | null;
  athlete_workout_id: string | null;
};

/** L'id dell'assegnazione che l'attività completa, o null se non se ne può scegliere una sola. */
export function scegliAbbinamento(
  x: { attivita: RigaAttivita; candidati: Candidato[]; collegatoAt: string; adesso?: string; minutiMinimi?: number },
): string | null {
  const { attivita: a, candidati, collegatoAt, adesso, minutiMinimi = MINUTI_MINIMI } = x;
  // Già abbinata, o rifiutata con «Non era questo» (abbinamento valorizzato, id nullo).
  if (a.athlete_workout_id || a.abbinamento) return null;
  // Il backfill si mostra ma non completa. Confronto fra istanti, non fra stringhe.
  if (Date.parse(a.inizio) < Date.parse(collegatoAt)) return null;
  if (adesso && Date.parse(a.inizio) < Date.parse(adesso) - GIORNI_MASSIMI * 86400_000) return null;
  if (a.durata_s == null || a.durata_s < minutiMinimi * 60) return null;
  const durata = a.durata_s;

  // Categoria per categoria, nell'ordine del tipo: la prima che quel giorno ha
  // qualcosa da fare decide. Se lì ce n'è più d'uno, o la durata non torna,
  // nessun abbinamento (si sceglie a mano): non si scende alla categoria dopo,
  // che sarebbe un allenamento diverso da quello che l'atleta voleva fare.
  for (const categoria of CATEGORIE_PER_TIPO[a.tipo] ?? []) {
    const daFare = candidati.filter((c) => c.giorno === a.giorno && !c.completato && c.categoria === categoria);
    if (!daFare.length) continue;
    const giusti = daFare.filter((c) => c.durataStimataMin == null || durata >= FRAZIONE_STIMA * c.durataStimataMin * 60);
    return giusti.length === 1 ? giusti[0].id : null;
  }
  return null;
}

// ── L'allenamento libero da Garmin (04/11/2026) ─────────────────────────────
// Un'attività che non completa un workout assegnato diventa un allenamento
// Custom completato (`sections.daGarmin`), come l'«Aggiungi allenamento libero»
// della Home. Decisioni del committente: solo dal collegamento in poi (lo
// storico dei 30 giorni resta voce grigia), dai 10 minuti, avvisando coach e atleta.

/**
 * I tipi di Garmin in italiano. ⚠️ Copia di `TIPI_ATTIVITA` di
 * `src/lib/attivitaGarmin.js` (le Edge Function non vedono `src/`): il test
 * `abbinaGarmin.test.js` controlla che coincidano.
 */
export const NOMI_TIPI: Record<string, string> = {
  RUNNING: 'Corsa',
  HYROX: 'Hyrox',
  TREADMILL_RUNNING: 'Tapis roulant',
  TRAIL_RUNNING: 'Trail',
  TRACK_RUNNING: 'Pista',
  STRENGTH_TRAINING: 'Forza',
  INDOOR_CARDIO: 'Cardio indoor',
  HIIT: 'HIIT',
  INDOOR_ROWING: 'Vogatore',
  CYCLING: 'Ciclismo',
  ROAD_BIKING: 'Bici da strada',
  MOUNTAIN_BIKING: 'Mountain bike',
  INDOOR_CYCLING: 'Bici indoor',
  LAP_SWIMMING: 'Nuoto in piscina',
  OPEN_WATER_SWIMMING: 'Nuoto in acque libere',
  WALKING: 'Camminata',
  HIKING: 'Escursione',
  ELLIPTICAL: 'Ellittica',
  STAIR_CLIMBING: 'Scale',
  YOGA: 'Yoga',
  OTHER: 'Altro',
}

const GIORNI_SETTIMANA = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

/**
 * «Corsa da Garmin · mer 28 ott» (`fonte` = 'Apple Watch' per Apple), con (2), (3)… se l'atleta ne ha già uno uguale
 * quel giorno. Il giorno è scritto come `generaTitolo` di `workoutTitle.js`
 * (date-fns, `EEE d MMM`, it). Niente durata nel titolo: « · 42′» sembrerebbe
 * un codice a `separaCodice`.
 */
export function titoloLibero(tipo: string, giorno: string, esistenti: string[] = [], fonte = 'Garmin'): string {
  const d = new Date(`${giorno.slice(0, 10)}T12:00:00Z`)
  const base = `${NOMI_TIPI[tipo] ?? 'Attività'} da ${fonte} · ${GIORNI_SETTIMANA[d.getUTCDay()]} ${d.getUTCDate()} ${MESI[d.getUTCMonth()]}`
  let titolo = base
  let n = 2
  while (esistenti.includes(titolo)) titolo = `${base} (${n++})`
  return titolo
}

/**
 * Se l'attività, che non ha completato niente, deve diventare un allenamento
 * libero. Le stesse soglie di `scegliAbbinamento` (collegamento, 7 giorni,
 * minuti) e in più: nessuna assegnazione di quel giorno, della categoria di
 * QUESTA attività, che potrebbe essere lei. Quelle restano voce grigia, da
 * abbinare a mano:
 * - una da fare della categoria giusta, anche se la durata non torna o sono due;
 * - una già segnata a mano senza attività (sarebbe un doppione).
 * Un workout di un'altra categoria non conta (26/11/2026): con un Hyrox da fare
 * e una corsa fatta, la corsa diventa libera. Nemmeno un Custom o una gara.
 * `haAttivita`: l'assegnazione ha già la sua attività di Garmin (la corsa del
 * mattino abbinata non ferma il giro in bici della sera).
 */
export function diventaLibero(
  x: { attivita: RigaAttivita; candidati: (Candidato & { haAttivita?: boolean })[]; collegatoAt: string; adesso?: string; minutiMinimi?: number },
): boolean {
  const { attivita: a, candidati, collegatoAt, adesso, minutiMinimi = MINUTI_MINIMI } = x
  if (a.athlete_workout_id || a.abbinamento) return false
  if (Date.parse(a.inizio) < Date.parse(collegatoAt)) return false
  if (adesso && Date.parse(a.inizio) < Date.parse(adesso) - GIORNI_MASSIMI * 86400_000) return false
  if (a.durata_s == null || a.durata_s < minutiMinimi * 60) return false
  const categorie: string[] = CATEGORIE_PER_TIPO[a.tipo] ?? []
  return !candidati.some((c) => {
    if (c.giorno !== a.giorno) return false
    if (c.completato && c.haAttivita) return false
    return c.categoria != null && categorie.includes(c.categoria)
  })
}
