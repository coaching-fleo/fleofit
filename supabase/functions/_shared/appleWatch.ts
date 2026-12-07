// Le regole pure degli allenamenti registrati da un Apple Watch: che tipo sono,
// se sono lo stesso allenamento di Garmin, da quando contano, come si legge
// ciò che manda il telefono. Senza Deno né rete: le usa la Edge Function
// (Task successivi) e le prova Vitest. Le regole di completamento restano
// quelle di `abbinaGarmin.ts`, senza copie.

import { GIORNI_MASSIMI } from './abbinaGarmin.ts'
import { CORSA_GARMIN } from './dettagliGarmin.ts'

/** Due allenamenti dello stesso atleta che cominciano a meno di così sono la stessa seduta. */
export const MINUTI_DOPPIONE = 5
/** Quanti allenamenti al massimo in un solo invio. */
export const MASSIMO_LOTTO = 200

const GIORNO_MS = 86400_000

// Il tipo di HealthKit (`HKWorkoutActivityType`, scritto come lo manda il plugin)
// nei tipi di Garmin, così `CATEGORIE_PER_TIPO` e `NOMI_TIPI` valgono anche qui.
const TIPI: Record<string, string> = {
  traditionalStrengthTraining: 'STRENGTH_TRAINING',
  functionalStrengthTraining: 'STRENGTH_TRAINING',
  coreTraining: 'STRENGTH_TRAINING',
  highIntensityIntervalTraining: 'HIIT',
  crossTraining: 'HIIT',
  mixedCardio: 'HIIT',
  walking: 'WALKING',
  hiking: 'HIKING',
  elliptical: 'ELLIPTICAL',
  stairClimbing: 'STAIR_CLIMBING',
  yoga: 'YOGA',
  other: 'OTHER',
}

/**
 * Il tipo di Garmin che corrisponde al tipo di Apple. Un tipo non elencato
 * (tennis, padel…) diventa `SPORT_APPLE`, che NON è in `CATEGORIE_PER_TIPO`:
 * non completa niente, un tennis non deve chiudere un Hyrox.
 */
export function tipoDaApple(tipoApple: string, indoor: boolean): string {
  switch (tipoApple) {
    case 'running': return indoor ? 'TREADMILL_RUNNING' : 'RUNNING'
    case 'rowing': return indoor ? 'INDOOR_ROWING' : 'SPORT_APPLE'
    case 'cycling': return indoor ? 'INDOOR_CYCLING' : 'CYCLING'
    case 'swimming': return indoor ? 'LAP_SWIMMING' : 'OPEN_WATER_SWIMMING'
  }
  // hasOwn: 'constructor' o '__proto__' non devono pescare dal prototipo.
  return Object.hasOwn(TIPI, tipoApple) ? TIPI[tipoApple] : 'SPORT_APPLE'
}

const FORMATO_GIORNO = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
})

/** Il giorno `yyyy-MM-dd` dell'istante, a Roma. */
export function giornoRoma(iso: string): string {
  return FORMATO_GIORNO.format(new Date(iso))
}

/** Stesso atleta, inizi a meno di `MINUTI_DOPPIONE` minuti: è lo stesso allenamento. Mai per giorno. */
export function stessaSeduta(inizioA: string, inizioB: string): boolean {
  return Math.abs(Date.parse(inizioA) - Date.parse(inizioB)) < MINUTI_DOPPIONE * 60_000
}

/**
 * Da quando gli allenamenti di Apple contano: la prima riga già ricevuta (resta
 * anche dopo una reinstallazione); se non ce n'è, l'attivazione, ma mai più
 * indietro di `GIORNI_MASSIMI` giorni (gli stessi oltre cui un allenamento non completa
 * più nulla) e mai nel futuro; senza attivazione, adesso.
 */
export function inizioCollegamentoApple(
  primaRicevuta: string | null, attivatoAt: string | null, adesso: string,
): string {
  if (primaRicevuta) return primaRicevuta
  const ora = Date.parse(adesso)
  const att = attivatoAt ? Date.parse(attivatoAt) : NaN
  if (!Number.isFinite(att)) return adesso
  if (att >= ora) return adesso
  const limite = ora - GIORNI_MASSIMI * GIORNO_MS
  return att < limite ? new Date(limite).toISOString() : (attivatoAt as string)
}

export type RiepilogoApple = {
  apple_id: string
  inizio: string
  giorno: string
  tipo: string
  durata_s: number
  distanza_m: number | null
  dati: {
    calorie?: number; fc_media?: number; fc_max?: number
    velocita_media_ms?: number; dislivello_m?: number
    tipoApple: string; indoor: boolean; app?: string; dispositivo?: string
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const numero = (v: unknown, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined

// ISO-8601 con fuso esplicito (Z o ±hh:mm): le date libere o senza fuso non si leggono.
const ISO_CON_FUSO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/
const dataIso = (v: unknown): number | null => {
  if (typeof v !== 'string' || v.length > 40 || !ISO_CON_FUSO.test(v)) return null
  const t = Date.parse(v)
  return Number.isFinite(t) ? t : null
}
const testo = (v: unknown, max = 80): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined

/**
 * Un allenamento come lo manda il plugin iOS, o null se non è valido.
 * Si prendono solo i campi noti: nessun altro finisce in `dati`. Un numero
 * non valido scarta solo quel campo.
 */
export function leggiRiepilogoApple(x: unknown, adesso: string = new Date().toISOString()): RiepilogoApple | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  if (o.daWatch !== true) return null
  if (typeof o.uuid !== 'string' || !UUID.test(o.uuid)) return null
  const inizio = dataIso(o.inizio)
  const fine = dataIso(o.fine)
  if (inizio === null || fine === null || fine <= inizio) return null
  const inizioIso = new Date(inizio).toISOString()
  const durata = o.durata_s
  if (typeof durata !== 'number' || !Number.isFinite(durata) || durata <= 0 || durata > 86400) return null
  const ora = Date.parse(adesso)
  if (inizio > ora + 10 * 60_000 || inizio < ora - 400 * GIORNO_MS) return null
  if (typeof o.tipoApple !== 'string') return null
  const tipoApple = testo(o.tipoApple, 60)
  if (!tipoApple) return null
  const indoor = o.indoor === true

  const dati: RiepilogoApple['dati'] = { tipoApple, indoor }
  const calorie = numero(o.calorie, 20_000); if (calorie !== undefined) dati.calorie = calorie
  const fcMedia = numero(o.fc_media, 300); if (fcMedia !== undefined) dati.fc_media = fcMedia
  const fcMax = numero(o.fc_max, 300); if (fcMax !== undefined) dati.fc_max = fcMax
  const app = testo(o.app); if (app) dati.app = app
  const dispositivo = testo(o.dispositivo); if (dispositivo) dati.dispositivo = dispositivo
  const dislivello = numero(o.dislivello_m, 10_000); if (dislivello !== undefined) dati.dislivello_m = dislivello
  const tipo = tipoDaApple(tipoApple, indoor)
  const distanza = numero(o.distanza_m, 1_000_000) ?? null
  // Tappa 2: la velocità media di una corsa, sul tempo totale. Quando arrivano
  // i dettagli la sostituisce quella in movimento (`riassuntoCorsa`).
  if (CORSA_GARMIN.has(tipo) && distanza) dati.velocita_media_ms = Math.round((distanza / durata) * 1000) / 1000

  return {
    apple_id: o.uuid.toLowerCase(),
    inizio: inizioIso,
    giorno: giornoRoma(inizioIso),
    tipo,
    // La colonna è integer e Salute manda i decimali (312.734): senza
    // arrotondare Postgres rifiuta l'intero lotto, giornate comprese (07/12/2026).
    durata_s: Math.round(durata),
    distanza_m: distanza,
    dati,
  }
}

// ── Tappa 3: le giornate (recupero) ──────────────────────────────────────────

/** Al massimo tante giornate in un invio (la prima volta l'app ne manda 30). */
export const MASSIMO_GIORNATE = 31

const GIORNO_ISO = /^\d{4}-\d{2}-\d{2}$/

export type GiornataApple = {
  giorno: string
  giornata: Record<string, number> | null
  sonno: Record<string, number> | null
  hrv: Record<string, number> | null
}

const nelRange = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined

/** Mette in `o` solo i valori validi; torna `null` se non ne è entrato nessuno. */
function colonna(valori: [string, number | undefined][]): Record<string, number> | null {
  const o: Record<string, number> = {}
  for (const [k, v] of valori) if (v !== undefined) o[k] = v
  return Object.keys(o).length ? o : null
}

/**
 * Una giornata come la manda il plugin iOS, nei nomi di `garmin_giornate`
 * (`_shared/giornateGarmin.ts`), o null se il giorno non va. Solo i campi noti:
 * mai peso né altro. Le ore di sonno sono le fasi dormite (lo sveglio non conta,
 * come Garmin) e si scrivono solo se > 0: zero vuol dire orologio non al polso.
 */
export function leggiGiornataApple(x: unknown, adesso: string = new Date().toISOString()): GiornataApple | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  if (typeof o.giorno !== 'string' || !GIORNO_ISO.test(o.giorno)) return null
  const t = Date.parse(`${o.giorno}T12:00:00Z`)
  const ora = Date.parse(adesso)
  if (!Number.isFinite(t) || t > ora + 1 * GIORNO_MS || t < ora - 40 * GIORNO_MS) return null

  const giornata = colonna([
    ['passi', nelRange(o.passi, 0, 200_000)],
    ['calorie', nelRange(o.calorie, 0, 20_000)],
    ['minuti_esercizio', nelRange(o.minuti_esercizio, 0, 1440)],
    ['fc_riposo', nelRange(o.fc_riposo, 20, 200)],
  ])

  let sonno: Record<string, number> | null = null
  const s = o.sonno && typeof o.sonno === 'object' ? o.sonno as Record<string, unknown> : null
  if (s) {
    const min = (v: unknown) => nelRange(v, 0, 1440)
    const profondo = min(s.profondo_min), core = min(s.core_min), rem = min(s.rem_min)
    const nonspec = min(s.nonspecificato_min), sveglio = min(s.sveglio_min)
    const dormiti = (profondo ?? 0) + (core ?? 0) + (rem ?? 0) + (nonspec ?? 0)
    if (dormiti > 0) {
      sonno = colonna([
        ['ore', Math.round((dormiti / 60) * 100) / 100],
        ['profondo_min', profondo], ['leggero_min', core], ['rem_min', rem], ['sveglio_min', sveglio],
      ])
    }
  }

  const hrv = colonna([['media_notte', nelRange(o.hrv_media, 1, 300)]])
  return { giorno: o.giorno, giornata, sonno, hrv }
}
