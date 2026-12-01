// `garmin_attivita.dati` lo scrivono due Push diversi di Garmin: il riepilogo
// (`activities`) e i dettagli (`activityDetails`, la chiave `dettagli`). Chi
// scrive unisce, così il riepilogo rimandato (backfill, «sincronizza») non
// cancella i dettagli arrivati prima, e viceversa. File puro: lo provano i test
// (`src/lib/__tests__/unisciDati.test.js`).

const oggetto = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** `{ ...vecchi, ...nuovi }`: le chiavi nuove vincono, quelle che i nuovi non portano (come `dettagli`) restano. */
export function unisciDati(
  vecchi: Record<string, unknown> | null,
  nuovi: Record<string, unknown>,
): Record<string, unknown> {
  return { ...(oggetto(vecchi) ?? {}), ...nuovi };
}
