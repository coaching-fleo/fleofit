// Il tempo dell'orologio per la PUSHFIT CHALLENGE: quando un'attività di un
// orologio (Garmin, Apple Watch, quelli che verranno) corrisponde a un tentativo,
// il suo tempo si salva accanto al risultato, SOLO per il confronto dello staff.
// Il tempo ufficiale è quello del timer dell'app e qui non si tocca mai; la
// challenge non passa dal completamento normale, quindi niente notifiche.
//
// 🔒 Nei log solo id: mai durate o numeri.

import { conAttivitaLegata, tabellaAssente, type Fonte } from "./completaAttivita.ts"

// deno-lint-ignore no-explicit-any
type Admin = any;

/**
 * Vero se l'attività `id` (riga già riletta: `giorno`, `durata_s`) è stata legata
 * a un tentativo della challenge di quel giorno che ha già il suo risultato e non
 * ha ancora un tempo dell'orologio. Falso in ogni altro caso, comprese le tabelle
 * della challenge non ancora create. Se il risultato non c'è ancora (il telefono
 * non ha salvato) non si fa niente: la voce segue il percorso normale.
 */
export async function abbinaChallenge(
  admin: Admin, fonte: Fonte, athleteId: string, id: string,
  riga: { giorno: string; durata_s: number | null },
): Promise<boolean> {
  const { data: righe, error: eAw } = await admin.from('athlete_workouts')
    .select('id, workouts(sections)')
    .eq('athlete_id', athleteId).eq('completed_date', riga.giorno);
  if (eAw) {
    if (tabellaAssente(eAw)) return false;
    throw new Error(`assegnazioni challenge non lette: ${eAw.message}`);
  }
  // deno-lint-ignore no-explicit-any
  const ids = ((righe ?? []) as any[]).filter((r) => r.workouts?.sections?.challenge).map((r) => r.id as string);
  if (!ids.length) return false;

  const { data: risultati, error: eRis } = await admin.from('challenge_risultati')
    .select('athlete_workout_id, tempo_orologio_ms').in('athlete_workout_id', ids);
  if (eRis) {
    if (tabellaAssente(eRis)) return false;
    throw new Error(`risultati challenge non letti: ${eRis.message}`);
  }
  const senzaOrologio = new Set(
    // deno-lint-ignore no-explicit-any
    ((risultati ?? []) as any[]).filter((r) => r.tempo_orologio_ms == null).map((r) => r.athlete_workout_id as string),
  );
  const legate = await conAttivitaLegata(admin, ids);
  const scelto = ids.find((x) => senzaOrologio.has(x) && !legate.has(x));
  const durata = riga.durata_s;
  if (!scelto || !durata || durata <= 0) return false;

  // Prima il risultato (solo se ancora senza orologio), poi il legame dell'attività.
  const { data: scritti, error: eScr } = await admin.from('challenge_risultati')
    .update({ tempo_orologio_ms: Math.round(durata * 1000), fonte_orologio: fonte.id })
    .eq('athlete_workout_id', scelto).is('tempo_orologio_ms', null)
    .select('id');
  if (eScr) throw new Error(`tempo orologio non salvato: ${eScr.message}`);
  if (!scritti?.length) return false;

  const { error: eLega } = await admin.from(fonte.tabella)
    .update({ athlete_workout_id: scelto, abbinamento: 'auto' })
    .eq(fonte.chiave, id).eq('athlete_id', athleteId)
    .is('athlete_workout_id', null).is('abbinamento', null);
  if (eLega) console.error(`${fonte.tabella}: tempo orologio salvato per ${scelto} ma attività non legata:`, eLega.message);
  console.log(`${fonte.tabella}: tempo ${fonte.nome} della challenge salvato per ${scelto}`);
  return true;
}
