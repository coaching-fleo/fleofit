// Lettura delle corse per l'analisi della corsa nel Report (solo lettura).
// Come `leggiAttivitaPeriodoEsito` di attivitaGarmin.js, ma con i soli campi
// che servono ai numeri (FC e parziali), SENZA portarsi dietro `dati` intero:
// dodici mesi di corse con le serie sarebbero centinaia di KB per atleta.
import { eCorsa } from './attivitaGarmin'

const COLONNE = [
  'giorno', 'tipo', 'durata_s', 'distanza_m', 'athlete_workout_id',
  'fc_media:dati->fc_media', 'fc_max:dati->fc_max',
  'parziali:dati->dettagli->parziali', 'giri:dati->dettagli->giri', 'programma:dati->dettagli->programma',
]
const SELEZIONE_GARMIN = ['garmin_id', ...COLONNE].join(', ')
// Apple: in più il segno del doppione di una corsa Garmin (conta una volta sola).
const SELEZIONE_APPLE = ['apple_id', ...COLONNE, 'doppione:dati->doppioneDi'].join(', ')

const lista = (v) => (Array.isArray(v) ? v : null)

function riga(r, fonte) {
  const programma = lista(r.programma)
  return {
    id: fonte === 'garmin' ? r.garmin_id : r.apple_id,
    fonte,
    giorno: r.giorno,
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
  let guasto = false
  const leggi = async (tabella, selezione) => {
    try {
      const { data, error } = await supabase.from(tabella)
        .select(selezione)
        .eq('athlete_id', athleteId)
        .gte('giorno', da)
        .lte('giorno', a)
      if (error) {
        if (error.code !== '42P01' && error.code !== 'PGRST205') guasto = true
        return []
      }
      return data || []
    } catch {
      guasto = true
      return []
    }
  }
  const [garmin, apple] = await Promise.all([
    leggi('garmin_attivita', SELEZIONE_GARMIN),
    leggi('apple_attivita', SELEZIONE_APPLE),
  ])
  const corse = [
    ...garmin.map(r => riga(r, 'garmin')),
    ...apple.filter(r => !r.doppione).map(r => riga(r, 'apple')),
  ].filter(c => eCorsa(c.tipo))
  return { corse, guasto }
}
