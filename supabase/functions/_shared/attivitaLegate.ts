// Le due letture che servono sia a `completaAttivita.ts` sia a `challengeOrologio.ts`:
// un modulo foglia, così nessuno dei due importa l'altro.

// deno-lint-ignore no-explicit-any
type Admin = any;

/** Le tabelle dove un'assegnazione può avere la sua attività (`haAttivita`). */
const TABELLE_ATTIVITA = ['garmin_attivita', 'apple_attivita'] as const;

/** La tabella non c'è ancora (migrazione non applicata): vale «nessuna riga». */
export const tabellaAssente = (e: { code?: string } | null | undefined) => e?.code === '42P01' || e?.code === 'PGRST205';

/** Gli id, fra quelli dati, delle assegnazioni che hanno già un'attività, in qualunque tabella. */
export async function conAttivitaLegata(admin: Admin, ids: string[]): Promise<Set<string>> {
  const conAttivita = new Set<string>();
  if (!ids.length) return conAttivita;
  for (const tabella of TABELLE_ATTIVITA) {
    const { data: legate, error: eLeg } = await admin.from(tabella)
      .select('athlete_workout_id').in('athlete_workout_id', ids);
    if (eLeg) {
      if (tabellaAssente(eLeg)) continue;
      throw new Error(`attività legate non lette (${tabella}): ${eLeg.message}`);
    }
    for (const l of (legate ?? []) as { athlete_workout_id: string }[]) conAttivita.add(l.athlete_workout_id);
  }
  return conAttivita;
}
