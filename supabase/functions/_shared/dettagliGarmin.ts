// Il Push `activityDetails` di Garmin letto senza Deno né rete: i campioni
// (uno ogni pochi secondi) e i giri di una corsa. Questo file legge soltanto;
// ridurre i campioni a un pacchetto compatto è compito di altri file.
// ⚠️ DA VERIFICARE al primo Push vero: nomi dei campi di `samples`/`laps` e
// suffisso `-detail` del `summaryId` (docs/memoria/garmin.md, «Fase 1 · formato
// verificato», Swagger di Garmin).
import { leggiVoce, type AttivitaGarmin } from './attivitaGarmin.ts';

/** I quattro tipi di attività che contano come corsa. */
export const CORSA_GARMIN: Set<string> = new Set([
  'RUNNING',
  'TREADMILL_RUNNING',
  'TRAIL_RUNNING',
  'TRACK_RUNNING',
]);

export type Campione = {
  t: number; // startTimeInSeconds
  d: number | null; // totalDistanceInMeters
  v: number | null; // speedMetersPerSecond
  fc: number | null; // heartRate
  alt: number | null; // elevationInMeters
  cad: number | null; // stepsPerMinute
  lat: number | null;
  lon: number | null;
  timer: number | null; // timerDurationInSeconds: il tempo in movimento
};

export type DettagliGrezzi = {
  riepilogo: AttivitaGarmin;
  campioni: Campione[];
  giri: number[]; // startTimeInSeconds di ogni giro
};

const numero = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

const oggetto = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** Il `summaryId` del riepilogo a cui appartiene il dettaglio: quello di `summary` se c'è, se no il `summaryId` della voce senza «-detail». */
export function idRiepilogo(voce: Record<string, unknown>): string | null {
  const dalRiepilogo = oggetto(voce.summary)?.summaryId;
  if (typeof dalRiepilogo === 'string' && dalRiepilogo !== '') return dalRiepilogo;
  if (typeof dalRiepilogo === 'number') return String(dalRiepilogo);
  const id = voce.summaryId;
  if (typeof id !== 'string' || id === '') return null;
  const senza = id.replace(/-detail$/, '');
  return senza === '' ? null : senza;
}

function leggiCampione(c: unknown): Campione | null {
  const s = oggetto(c);
  const t = s ? numero(s.startTimeInSeconds) : null;
  if (!s || t === null) return null;
  return {
    t,
    d: numero(s.totalDistanceInMeters),
    v: numero(s.speedMetersPerSecond),
    fc: numero(s.heartRate),
    alt: numero(s.elevationInMeters),
    cad: numero(s.stepsPerMinute),
    lat: numero(s.latitudeInDegree),
    lon: numero(s.longitudeInDegree),
    timer: numero(s.timerDurationInSeconds),
  };
}

/** I dettagli delle corse di un corpo del Push. Le altre attività e le voci malformate si scartano senza lanciare. */
export function leggiDettagli(corpo: unknown): DettagliGrezzi[] {
  const c = oggetto(corpo);
  if (!c || !Array.isArray(c.activityDetails)) return [];
  const fuori: DettagliGrezzi[] = [];
  for (const v of c.activityDetails) {
    try {
      const voce = oggetto(v);
      if (!voce) continue;
      const riepilogo = leggiVoce({
        ...(oggetto(voce.summary) ?? {}),
        userId: voce.userId,
        summaryId: idRiepilogo(voce),
        activityId: voce.activityId,
      });
      if (!riepilogo || !CORSA_GARMIN.has(riepilogo.tipo)) continue;
      const campioni = (Array.isArray(voce.samples) ? voce.samples : [])
        .map(leggiCampione)
        .filter((x): x is Campione => x !== null);
      const giri = (Array.isArray(voce.laps) ? voce.laps : [])
        .map((l) => numero(oggetto(l)?.startTimeInSeconds))
        .filter((x): x is number => x !== null);
      fuori.push({ riepilogo, campioni, giri });
    } catch {
      // una voce storta non ferma le altre
    }
  }
  return fuori;
}
