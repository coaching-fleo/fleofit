import { leggiJson, scriviJson } from './offlineQueue'
import { codiceWorkout, unisciCodice } from './codiceWorkout'
import { durataStimataReale } from './statistiche'
import { generaTitolo, titoliDelGiorno } from './workoutTitle'
import { segnalaMomentoNotifiche } from './permessoNotifiche'

// «Duplica settimana con IA»: la bozza della settimana nuova, tenuta sul
// dispositivo finché il coach non la assegna, e l'assegnazione vera e propria.

const chiave = (athleteId) => `pushfit_bozza_settimana_${athleteId}`

/** La bozza salvata per quell'atleta, o `null`. */
export const leggiBozza = (athleteId) => leggiJson(chiave(athleteId), null)

/** `{ daLunedi, voci, fatte, scartate, troncate }` */
export const salvaBozza = (athleteId, bozza) => scriviJson(chiave(athleteId), bozza)

export function cancellaBozza(athleteId) {
  try { globalThis.localStorage?.removeItem(chiave(athleteId)) } catch { /* niente da fare */ }
}

/** Dove sta la bozza di «Duplica settimana». */
export const DEPOSITO_SETTIMANA = { leggi: leggiBozza, salva: salvaBozza, cancella: cancellaBozza }

/**
 * Crea i workout della bozza e li assegna all'atleta, uno per voce, come fa il
 * builder. Un errore su una voce non ferma le altre: finisce in `errori`.
 * La bozza si cancella se è andato tutto bene, altrimenti tiene solo le voci rimaste.
 * `deposito` dice dove sta la bozza ({ leggi, salva, cancella }): di default quella
 * della settimana, «Prepara workout» passa la sua (08/12/2026).
 */
export async function assegnaSettimana(supabase, athleteId, voci, deposito = DEPOSITO_SETTIMANA) {
  let creati = 0
  const errori = []
  const rimaste = []
  const titoliUsati = {} // data → titoli già presi in questa tornata
  let notificato = false

  for (const v of voci) {
    const etichetta = `${v.nome || v.data}`
    try {
      const sections = { ...v.sections }
      const durata = durataStimataReale(sections)
      if (durata != null) sections.durataStimata = durata

      let title
      const nome = (v.nome || '').trim()
      if (nome) {
        title = unisciCodice(nome, codiceWorkout({
          category: sections.category, blocks: sections.blocks, steps: sections.steps,
          gym: sections.gym, intensity: sections.intensity,
        }))
      } else {
        if (!titoliUsati[v.data]) titoliUsati[v.data] = await titoliDelGiorno(supabase, v.data)
        title = generaTitolo(v.data, titoliUsati[v.data])
        titoliUsati[v.data].push(title)
      }

      const { data: w, error } = await supabase.from('workouts')
        .insert({ title, date: v.data, sections, coach_notes: v.coachNotes || '' }).select().single()
      if (error || !w) { errori.push(`${etichetta}: ${error?.message || 'workout non creato'}`); rimaste.push(v); continue }

      const { data: aw, error: awError } = await supabase.from('athlete_workouts')
        .insert({ athlete_id: athleteId, workout_id: w.id, completed_date: v.data, status: 'pending' })
        .select('id').single()
      if (awError || !aw) {
        // Il workout senza assegnazione resta orfano: si toglie (va nel cestino).
        await supabase.from('workouts').delete().eq('id', w.id)
        errori.push(`${etichetta}: ${awError?.message || 'assegnazione non creata'}`)
        rimaste.push(v)
        continue
      }

      creati++
      Promise.resolve(supabase.functions.invoke('send-reminders', {
        body: { mode: 'immediate', record_id: aw.id },
      })).catch(console.error)
      if (!notificato) { notificato = true; segnalaMomentoNotifiche('coach') }
    } catch (e) {
      errori.push(`${etichetta}: ${e?.message || 'errore'}`)
      rimaste.push(v)
    }
  }

  if (errori.length === 0) {
    deposito.cancella(athleteId)
  } else {
    // Si tengono in bozza solo le voci fallite: un nuovo tentativo non duplica le altre.
    const bozza = deposito.leggi(athleteId)
    if (bozza) deposito.salva(athleteId, { ...bozza, voci: rimaste })
  }
  return { creati, errori, rimaste }
}
