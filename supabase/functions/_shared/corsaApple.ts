// Apple Watch, tappa 2: le serie di UNA corsa lette da Salute (percorso,
// distanza, battiti, passi, pause) diventano i `Campione` che `compattaCorsa`
// di Garmin si aspetta. Funzione PURA: niente Deno, niente rete.
//
// Il plugin iOS manda le serie separate, così come Salute le tiene; l'unione
// sta qui perché si prova con Vitest. 🔒 Le coordinate passano di qui ma non si
// salvano mai: chi chiama salva solo l'uscita di `compattaCorsa`.
import type { Campione } from './dettagliGarmin.ts';

/** Al massimo tanti punti per serie (4 ore a un punto ogni 2 s sono 7200). */
export const MASSIMO_PUNTI = 15000;

export type SerieApple = {
  apple_id: string;
  inizio: number; // epoch, secondi
  percorso: [number, number, number, number | null, number | null][]; // t, lat, lon, alt, v
  distanza: [number, number][]; // t, metri cumulativi
  fc: [number, number][]; // t, bpm
  passi: [number, number][]; // t, passi al minuto
  pause: [number, number][]; // da, a
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_CON_FUSO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;
const T_MAX = 86400;

const finito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const tempo = (v: unknown): v is number => finito(v) && v >= 0 && v <= T_MAX;
const nullOFinito = (v: unknown): number | null | undefined =>
  v === null || v === undefined ? null : finito(v) ? v : undefined;

/** Una serie: `undefined` se è troppo lunga (il corpo si rifiuta), se no le sole tuple buone. */
function serie<T>(v: unknown, leggi: (x: unknown[]) => T | null): T[] | undefined {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) return [];
  if (v.length > MASSIMO_PUNTI) return undefined;
  const fuori: T[] = [];
  for (const x of v) {
    if (!Array.isArray(x)) continue;
    const r = leggi(x);
    if (r !== null) fuori.push(r);
  }
  return fuori;
}

const coppia = (min: number, max: number) => (x: unknown[]): [number, number] | null =>
  tempo(x[0]) && finito(x[1]) && x[1] >= min && x[1] <= max ? [x[0], x[1]] : null;

/** Il corpo `corsa` mandato dall'app, o null se non si sa di quale allenamento è. */
export function leggiSerieApple(x: unknown): SerieApple | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.uuid !== 'string' || !UUID.test(o.uuid)) return null;
  if (typeof o.inizio !== 'string' || o.inizio.length > 40 || !ISO_CON_FUSO.test(o.inizio)) return null;
  const ms = Date.parse(o.inizio);
  if (!Number.isFinite(ms)) return null;

  const percorso = serie(o.percorso, (p) => {
    const alt = nullOFinito(p[3]);
    const v = nullOFinito(p[4]);
    if (!tempo(p[0]) || !finito(p[1]) || !finito(p[2]) || alt === undefined || v === undefined) return null;
    if (p[1] < -90 || p[1] > 90 || p[2] < -180 || p[2] > 180) return null;
    return [p[0], p[1], p[2], alt, v] as [number, number, number, number | null, number | null];
  });
  const distanza = serie(o.distanza, coppia(0, 1_000_000));
  const fc = serie(o.fc, (p) => (tempo(p[0]) && finito(p[1]) && p[1] > 0 && p[1] <= 300 ? [p[0], p[1]] as [number, number] : null));
  const passi = serie(o.passi, coppia(0, 400));
  const pause = serie(o.pause, (p) => (tempo(p[0]) && tempo(p[1]) && p[1] > p[0] ? [p[0], p[1]] as [number, number] : null));
  if (!percorso || !distanza || !fc || !passi || !pause) return null;

  const perT = <T extends unknown[]>(a: T[]) => a.sort((x, y) => (x[0] as number) - (y[0] as number));
  return {
    apple_id: o.uuid.toLowerCase(),
    inizio: Math.round(ms / 1000),
    percorso: perT(percorso),
    distanza: perT(distanza),
    fc: perT(fc),
    passi: perT(passi),
    pause: perT(pause),
  };
}

/** L'indice del punto (ordinato per t) più vicino a `t`, se entro `entro` secondi. */
function vicino<T extends unknown[]>(a: T[], t: number, entro: number): T | null {
  if (a.length === 0) return null;
  let lo = 0;
  let hi = a.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if ((a[m][0] as number) <= t) lo = m;
    else hi = m;
  }
  const dl = Math.abs((a[lo][0] as number) - t);
  const dh = Math.abs((a[hi][0] as number) - t);
  const [p, d] = dh < dl ? [a[hi], dh] : [a[lo], dl];
  return d <= entro ? p : null;
}

/** Distanza cumulativa a `t`, interpolata; prima del primo punto 0, dopo l'ultimo l'ultimo valore. */
function distanzaA(a: [number, number][], t: number): number | null {
  if (a.length === 0) return null;
  if (t <= a[0][0]) return t < a[0][0] ? 0 : a[0][1];
  const ultimo = a[a.length - 1];
  if (t >= ultimo[0]) return ultimo[1];
  let lo = 0;
  let hi = a.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (a[m][0] <= t) lo = m;
    else hi = m;
  }
  const [t0, d0] = a[lo];
  const [t1, d1] = a[hi];
  return t1 === t0 ? d1 : d0 + ((d1 - d0) * (t - t0)) / (t1 - t0);
}

const inPausa = (pause: [number, number][], t: number) => pause.some(([da, a]) => t > da && t < a);
const secondiInPausa = (pause: [number, number][], t: number) =>
  pause.reduce((s, [da, a]) => (da < t ? s + Math.min(t, a) - da : s), 0);

/** Le serie fuse su una linea del tempo unica, nel formato dei campioni di Garmin. */
export function campioniDaApple(s: SerieApple): Campione[] {
  const istanti = new Set<number>();
  for (const p of s.percorso) istanti.add(Math.round(p[0]));
  for (const p of s.distanza) istanti.add(Math.round(p[0]));
  for (const p of s.fc) istanti.add(Math.round(p[0]));
  const tempi = [...istanti].filter((t) => !inPausa(s.pause, t)).sort((a, b) => a - b);

  const primoD = s.distanza.length ? s.distanza[0][0] : 0;
  const ultimoD = s.distanza.length ? s.distanza[s.distanza.length - 1][0] : 0;
  const velocitaDaDistanza = (t: number): number | null => {
    if (s.distanza.length < 2) return null;
    const a = Math.max(primoD, t - 5);
    const b = Math.min(ultimoD, t + 5);
    const dt = (b - secondiInPausa(s.pause, b)) - (a - secondiInPausa(s.pause, a));
    if (!(dt > 0)) return null;
    const dd = (distanzaA(s.distanza, b) as number) - (distanzaA(s.distanza, a) as number);
    return dd >= 0 ? dd / dt : null;
  };

  return tempi.map((t) => {
    const punto = vicino(s.percorso, t, 3);
    const vGps = punto && punto[4] !== null && punto[4] >= 0 ? punto[4] : null;
    return {
      t: s.inizio + t,
      d: distanzaA(s.distanza, t),
      v: vGps ?? velocitaDaDistanza(t),
      fc: vicino(s.fc, t, 15)?.[1] ?? null,
      alt: punto ? punto[3] : null,
      cad: vicino(s.passi, t, 30)?.[1] ?? null,
      lat: punto ? punto[1] : null,
      lon: punto ? punto[2] : null,
      timer: t - secondiInPausa(s.pause, t),
    };
  });
}

/** Velocità media in movimento (m/s) e cadenza media (passi/min), solo se si possono calcolare. */
export function riassuntoCorsa(campioni: Campione[]): { velocita_media_ms?: number; cadenza_media?: number } {
  const fuori: { velocita_media_ms?: number; cadenza_media?: number } = {};
  const conD = campioni.filter((c) => c.d !== null && c.timer !== null);
  if (conD.length >= 2) {
    const a = conD[0];
    const b = conD[conD.length - 1];
    const dt = (b.timer as number) - (a.timer as number);
    const dd = (b.d as number) - (a.d as number);
    if (dt > 0 && dd > 0) fuori.velocita_media_ms = Math.round((dd / dt) * 1000) / 1000;
  }
  const cad = campioni.map((c) => c.cad).filter((x): x is number => x !== null && x > 0);
  if (cad.length) fuori.cadenza_media = Math.round(cad.reduce((x, y) => x + y, 0) / cad.length);
  return fuori;
}
