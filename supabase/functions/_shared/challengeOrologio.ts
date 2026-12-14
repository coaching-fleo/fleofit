// Il tempo dell'orologio per la PUSHFIT CHALLENGE: quando un'attività di un
// orologio (Garmin, Apple Watch, quelli che verranno) corrisponde a un tentativo,
// il suo tempo si salva accanto al risultato, SOLO per il confronto dello staff.
// Il tempo ufficiale è quello del timer dell'app e qui non si tocca mai; la
// challenge non passa dal completamento normale, quindi niente notifiche.
//
// 🔒 Nei log solo id: mai durate o numeri.

import type { Fonte } from "./completaAttivita.ts"
import { conAttivitaLegata, tabellaAssente } from "./attivitaLegate.ts"
import { TIPI_PER_CATEGORIA } from "./abbinaGarmin.ts"

// deno-lint-ignore no-explicit-any
type Admin = any;

/** Quanto lontano dal salvataggio del telefono può finire l'attività (il telefono salva allo STOP). */
const FINESTRA_MS = 30 * 60_000;

export type EsitoChallenge = 'abbinata' | 'aspetta' | 'no';

/**
 * - 'abbinata': l'attività è l'orologio di un tentativo con il risultato già salvato
 *   (e senza tempo dell'orologio): lega l'attività, scrive solo `tempo_orologio_ms` e
 *   `fonte_orologio`, mai il tempo ufficiale.
 * - 'aspetta': c'è un tentativo di quel giorno senza risultato (telefono offline) e
 *   l'attività può essere una challenge: non si fa niente, la riga resta libera e la
 *   prossima rivalutazione la lega dopo `challenge_salva`.
 * - 'no': non è una challenge (riga già abbinata o rifiutata, tipo che non è da Hyrox,
 *   fuori orario, nessun tentativo, tabelle assenti): `decidi` prosegue come prima.
 */
export async function abbinaChallenge(
  admin: Admin, fonte: Fonte, athleteId: string, id: string,
  riga: {
    giorno: string; durata_s: number | null; tipo?: string | null; inizio?: string | null;
    abbinamento?: string | null; athlete_workout_id?: string | null;
  },
): Promise<EsitoChallenge> {
  // Già legata altrove o rifiutata («Non era questo»): non è più nostra.
  if (riga.athlete_workout_id || riga.abbinamento) return 'no';
  if (!riga.tipo || !TIPI_PER_CATEGORIA.Hyrox.includes(riga.tipo)) return 'no';
  const durata = riga.durata_s;
  if (!durata || durata <= 0) return 'no';

  const { data: righe, error: eAw } = await admin.from('athlete_workouts')
    .select('id, workouts(sections)')
    .eq('athlete_id', athleteId).eq('completed_date', riga.giorno);
  if (eAw) {
    if (tabellaAssente(eAw)) return 'no';
    throw new Error(`assegnazioni challenge non lette: ${eAw.message}`);
  }
  // deno-lint-ignore no-explicit-any
  const ids = ((righe ?? []) as any[]).filter((r) => r.workouts?.sections?.challenge).map((r) => r.id as string);
  if (!ids.length) return 'no';

  const { data: risultati, error: eRis } = await admin.from('challenge_risultati')
    .select('athlete_workout_id, tempo_orologio_ms, tempo_ms, creato_il').in('athlete_workout_id', ids);
  if (eRis) {
    if (tabellaAssente(eRis)) return 'no';
    throw new Error(`risultati challenge non letti: ${eRis.message}`);
  }
  // deno-lint-ignore no-explicit-any
  const conRisultato = new Set(((risultati ?? []) as any[]).map((r) => r.athlete_workout_id as string));
  const legate = await conAttivitaLegata(admin, ids);

  // Quanto «sta bene» questo risultato con l'attività: più piccolo = più vicino; null = non è lui.
  const inizio = riga.inizio ? Date.parse(riga.inizio) : NaN;
  const distanza = (r: { tempo_ms: number; creato_il: string }): number | null => {
    if (Number.isFinite(inizio)) {
      const d = Math.abs(inizio + durata * 1000 - Date.parse(r.creato_il));
      return d <= FINESTRA_MS ? d : null;
    }
    const rapporto = (durata * 1000) / r.tempo_ms;
    return rapporto >= 0.5 && rapporto <= 2 ? Math.abs(Math.log(rapporto)) : null;
  };
  let scelto: string | null = null;
  let migliore = Infinity;
  // deno-lint-ignore no-explicit-any
  for (const r of (risultati ?? []) as any[]) {
    if (r.tempo_orologio_ms != null || legate.has(r.athlete_workout_id)) continue;
    const d = distanza(r);
    if (d != null && d < migliore) { migliore = d; scelto = r.athlete_workout_id; }
  }

  if (!scelto) {
    // Un tentativo senza risultato e senza attività: il telefono potrebbe non aver ancora salvato.
    return ids.some((x) => !conRisultato.has(x) && !legate.has(x)) ? 'aspetta' : 'no';
  }

  // Prima il risultato (solo se ancora senza orologio), poi il legame dell'attività.
  const { data: scritti, error: eScr } = await admin.from('challenge_risultati')
    .update({ tempo_orologio_ms: Math.round(durata * 1000), fonte_orologio: fonte.id })
    .eq('athlete_workout_id', scelto).is('tempo_orologio_ms', null)
    .select('id');
  if (eScr) throw new Error(`tempo orologio non salvato: ${eScr.message}`);
  if (!scritti?.length) return 'no';

  const { error: eLega } = await admin.from(fonte.tabella)
    .update({ athlete_workout_id: scelto, abbinamento: 'auto' })
    .eq(fonte.chiave, id).eq('athlete_id', athleteId)
    .is('athlete_workout_id', null).is('abbinamento', null);
  if (eLega) console.error(`${fonte.tabella}: tempo orologio salvato per ${scelto} ma attività non legata:`, eLega.message);
  console.log(`${fonte.tabella}: tempo ${fonte.nome} della challenge salvato per ${scelto}`);
  return 'abbinata';
}
