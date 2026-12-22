// Lettura delle corse per l'analisi della corsa nel Report (solo lettura).
// Come `leggiAttivitaPeriodoEsito` di attivitaGarmin.js, ma con i soli campi
// che servono ai numeri (FC e parziali), SENZA portarsi dietro `dati` intero:
// dodici mesi di corse con le serie sarebbero centinaia di KB per atleta.
import { CORSA, eCorsa } from './attivitaGarmin'

const COLONNE = [
  'giorno', 'inizio', 'tipo', 'durata_s', 'distanza_m', 'athlete_workout_id',
  'fc_media:dati->fc_media', 'fc_max:dati->fc_max',
  'parziali:dati->dettagli->parziali', 'giri:dati->dettagli->giri', 'programma:dati->dettagli->programma',
]
const SELEZIONE_GARMIN = ['garmin_id', ...COLONNE].join(', ')
// Apple: in più il segno del doppione di una corsa Garmin (conta una volta sola).
const SELEZIONE_APPLE = ['apple_id', ...COLONNE, 'doppione:dati->doppioneDi'].join(', ')

/** Righe per lettura: il massimo che Supabase restituisce, senza dire che ne mancano. */
const PAGINA = 1000

const tabellaAssente = (error) => error?.code === '42P01' || error?.code === 'PGRST205'

/**
 * Tutte le righe di una lettura, a pagine. `crea()` rifà la query da capo: deve
 * avere un ordine stabile (una chiave unica in fondo), o due pagine si pestano.
 * Una tabella che non c'è ancora sono zero righe; un altro errore è un guasto.
 */
async function aPagine(crea) {
  const righe = []
  try {
    for (let pagina = 0; ; pagina++) {
      const { data, error } = await crea().range(pagina * PAGINA, pagina * PAGINA + PAGINA - 1)
      if (error) return { righe: [], guasto: !tabellaAssente(error) }
      righe.push(...(data || []))
      if (!data || data.length < PAGINA) return { righe, guasto: false }
    }
  } catch {
    return { righe: [], guasto: true }
  }
}

const lista = (v) => (Array.isArray(v) ? v : null)

function riga(r, fonte) {
  const programma = lista(r.programma)
  return {
    id: fonte === 'garmin' ? r.garmin_id : r.apple_id,
    fonte,
    giorno: r.giorno,
    inizio: r.inizio ?? null, // l'ora: mette in ordine due corse dello stesso giorno
    tipo: r.tipo,
    durata_s: r.durata_s ?? null,
    distanza_m: r.distanza_m ?? null,
    fc_media: r.fc_media ?? null,
    fc_max: r.fc_max ?? null,
    parziali: lista(r.parziali),
    giri: lista(r.giri),
    programma: programma && programma.length > 0 ? programma : null,
    athlete_workout_id: r.athlete_workout_id ?? null,
  }
}

/**
 * Le corse di un atleta fra `da` e `a` (yyyy-MM-dd), dalle due tabelle.
 * `guasto` è true se una lettura è FALLITA (rete, permessi), non se la tabella
 * non esiste ancora (42P01/PGRST205): serve a dire «non riesco a leggere» invece
 * di «nessuna corsa».
 */
export async function leggiCorseAnalisi(supabase, athleteId, da, a) {
  if (!supabase || !athleteId) return { corse: [], guasto: false }
  const leggi = (tabella, selezione, chiave) => aPagine(() => supabase.from(tabella)
    .select(selezione)
    .eq('athlete_id', athleteId)
    .in('tipo', [...CORSA])
    .gte('giorno', da)
    .lte('giorno', a)
    .order('giorno')
    .order(chiave))
  const [garmin, apple] = await Promise.all([
    leggi('garmin_attivita', SELEZIONE_GARMIN, 'garmin_id'),
    leggi('apple_attivita', SELEZIONE_APPLE, 'apple_id'),
  ])
  const corse = [
    ...garmin.righe.map(r => riga(r, 'garmin')),
    ...apple.righe.filter(r => !r.doppione).map(r => riga(r, 'apple')),
  ].filter(c => eCorsa(c.tipo))
  return { corse, guasto: garmin.guasto || apple.guasto }
}

/**
 * Chi ha almeno una corsa fra `da` e `a`, fra gli atleti che chi legge può
 * vedere: `{ ids, guasto }`. Due letture leggere in tutto, non due per atleta.
 * Con un `guasto` chi non è in `ids` potrebbe aver corso: di lui non si sa.
 */
export async function leggiChiHaCorso(supabase, da, a) {
  const leggi = (tabella, chiave) => aPagine(() => supabase.from(tabella)
    .select('athlete_id, tipo')
    .in('tipo', [...CORSA])
    .gte('giorno', da)
    .lte('giorno', a)
    .order('giorno')
    .order(chiave))
  const letture = await Promise.all([leggi('garmin_attivita', 'garmin_id'), leggi('apple_attivita', 'apple_id')])
  return {
    ids: new Set(letture.flatMap(l => l.righe).filter(r => eCorsa(r.tipo)).map(r => r.athlete_id)),
    guasto: letture.some(l => l.guasto),
  }
}

/** Gli allenamenti assegnati a un atleta fra `da` e `a`, per `corseProgrammate`; `null` se la lettura fallisce. */
export async function leggiCorseProgrammate(supabase, athleteId, da, a) {
  const { righe, guasto } = await aPagine(() => supabase.from('athlete_workouts')
    .select('id, completed_date, status, workouts(id, date, sections)')
    .eq('athlete_id', athleteId)
    .gte('completed_date', da)
    .lte('completed_date', a)
    .order('completed_date')
    .order('id'))
  return guasto ? null : righe
}
