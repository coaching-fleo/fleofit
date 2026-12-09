// I giri di una corsa presi dal file FIT dell'orologio (Activity Files di
// Garmin), identici a quelli di Garmin Connect. Il Push `activityDetails` ci dà
// di ogni giro solo l'ora d'inizio al secondo, e `calcolaGiri` (compattaCorsa)
// deve ricostruire tempo e distanza dai campioni: ~1,5 s di scarto sui confini
// (09/12/2026, 3:45 contro 3:43.7). Il FIT ha i numeri del giro e, se la corsa
// era un allenamento, a quale passo apparteneva (`wktStepIndex`) e che cosa era
// (`intensity`): niente più passi indovinati dal ritmo.
//
// Logica PURA sui messaggi `lap` già decodificati (la decodifica, con
// `@garmin/fitsdk`, sta in garmin-webhook/fileFit.ts). Dal FIT si tengono SOLO
// i giri: mai coordinate, mai campioni, mai il file.

/** Un messaggio `lap` del FIT, coi nomi di `@garmin/fitsdk`. */
export type LapFit = {
  totalTimerTime?: unknown;
  totalDistance?: unknown;
  avgHeartRate?: unknown;
  enhancedAvgSpeed?: unknown;
  avgSpeed?: unknown;
  intensity?: unknown;
  wktStepIndex?: unknown;
};

export type TipoPasso = 'riscaldamento' | 'corsa' | 'recupero' | 'defaticamento';

export type GiroFit = {
  n: number;
  distanza_m: number | null;
  /** Ai millisecondi; a schermo coi decimi, come Garmin Connect (3:43.7). */
  tempo_s: number;
  passo_s: number | null;
  fc: number | null;
  tipo?: TipoPasso;
  step?: number;
};

/** Da `intensity` del FIT al passo dell'app; «other» e i valori sconosciuti non danno un tipo. */
const TIPO_DA_INTENSITA: Record<string, TipoPasso> = {
  warmup: 'riscaldamento',
  active: 'corsa',
  interval: 'corsa',
  rest: 'recupero',
  recovery: 'recupero',
  cooldown: 'defaticamento',
};

const numero = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/** I giri del FIT nella forma di `dettagli.giri`, più `tipo` e `step` quando ci sono. */
export function giriDaLap(laps: LapFit[]): GiroFit[] {
  if (!Array.isArray(laps)) return [];
  const giri: GiroFit[] = [];
  for (const l of laps) {
    const tempo = numero(l?.totalTimerTime);
    if (tempo === null || tempo <= 0) continue;
    const distanza = numero(l.totalDistance);
    const fc = numero(l.avgHeartRate);
    // Il passo come lo mostra Garmin Connect: dalla velocità media del giro (m/s),
    // non da tempo/distanza (09/12/2026: 11:07 contro 11:08 su un recupero).
    const velocita = numero(l.enhancedAvgSpeed) ?? numero(l.avgSpeed);
    const giro: GiroFit = {
      n: giri.length + 1,
      distanza_m: distanza !== null && distanza >= 0 ? Math.round(distanza * 100) / 100 : null,
      // La precisione del FIT (millisecondi, centimetri): arrotondare ogni giro
      // sbaglia le somme e i passi (09/12/2026: 9:49.5 e 7:56.6 invece di 9:49.4
      // e 7:56.5; un recupero di 142,6 m salvato 143 dava 10:29 invece di 10:31).
      // I decimi si fanno solo a schermo (`tempoGiro`).
      tempo_s: Math.round(tempo * 1000) / 1000,
      passo_s: velocita !== null && velocita > 0
        ? Math.round(1000 / velocita)
        : distanza !== null && distanza > 0 ? Math.round(tempo / (distanza / 1000)) : null,
      fc: fc !== null && fc > 0 ? Math.round(fc) : null,
    };
    const tipo = typeof l.intensity === 'string' ? TIPO_DA_INTENSITA[l.intensity] : undefined;
    if (tipo) giro.tipo = tipo;
    const step = numero(l.wktStepIndex);
    if (step !== null && step >= 0) giro.step = step;
    giri.push(giro);
  }
  return giri;
}

/**
 * I dettagli da salvare quando arrivano quelli ricostruiti dai campioni
 * (`activityDetails`): se la riga ha già i giri del FIT, restano quelli.
 * Il FIT può arrivare prima o dopo: chi arriva dopo non deve cancellarlo.
 */
export function tieniGiriFit<T extends Record<string, unknown>>(
  vecchi: Record<string, unknown> | null | undefined,
  nuovi: T,
): T {
  if (vecchi?.giri_fonte !== 'fit' || !Array.isArray(vecchi.giri)) return nuovi;
  return { ...nuovi, giri: vecchi.giri, giri_fonte: 'fit' };
}

/** I dettagli con i giri del FIT dentro, su quelli che la riga ha già (o da zero). */
export function conGiriFit(
  vecchi: Record<string, unknown> | null | undefined,
  giri: GiroFit[],
): Record<string, unknown> {
  return { versione: 1, ...(vecchi ?? {}), giri, giri_fonte: 'fit' };
}

// ── La notifica `activityFiles` ────────────────────────────────────────────
// ⚠️ DA VERIFICARE al primo Push vero: i nomi dei campi (`userId`,
// `summaryId`, `activityId`, `fileType`, `callbackURL`) vengono dalla
// documentazione dell'Activity API e da integrazioni di terzi, non da un Push
// visto da noi.

export type FileAttivita = { garminUserId: string; garmin_id: string; callbackURL: string };

const testo = (v: unknown): string | null =>
  typeof v === 'string' && v !== '' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : null;

/**
 * Il token dell'atleta va SOLO a Garmin: un `callbackURL` che non è https su
 * un host garmin.com non si scarica mai (un Push falso con un indirizzo nostro
 * si porterebbe via il token).
 */
export function urlFileValido(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && (u.hostname === 'garmin.com' || u.hostname.endsWith('.garmin.com'));
  } catch {
    return false;
  }
}

/**
 * Le voci FIT di `corpo.activityFiles`. Il `garmin_id` è quello della riga di
 * `garmin_attivita` (= `activityId`, visto il 09/12/2026); senza `activityId`,
 * il `summaryId` senza un eventuale suffisso («-file», come «-detail» dei dettagli).
 * TCX, GPX, voci storte e indirizzi non Garmin si scartano.
 */
export function leggiFileAttivita(corpo: unknown): FileAttivita[] {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return [];
  const lotto = (corpo as Record<string, unknown>).activityFiles;
  if (!Array.isArray(lotto)) return [];
  const fuori: FileAttivita[] = [];
  for (const v of lotto) {
    if (!v || typeof v !== 'object') continue;
    const f = v as Record<string, unknown>;
    if (String(f.fileType ?? '').toUpperCase() !== 'FIT') continue;
    const garminUserId = testo(f.userId);
    const callbackURL = testo(f.callbackURL);
    const garmin_id = testo(f.activityId) ?? testo(f.summaryId)?.replace(/-[a-z]+$/i, '') ?? null;
    if (!garminUserId || !callbackURL || !garmin_id || !urlFileValido(callbackURL)) continue;
    fuori.push({ garminUserId, garmin_id, callbackURL });
  }
  return fuori;
}
