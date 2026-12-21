import { leggiJson, scriviJson } from './offlineQueue'
import { codiceWorkout, unisciCodice } from './codiceWorkout'
import { durataStimataReale } from './statistiche'
import { generaTitolo, titoliDelGiorno } from './workoutTitle'
import { segnalaMomentoNotifiche } from './permessoNotifiche'
import { notifichePerAtleta } from './dateAssegnazione'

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
 * Crea UN workout e lo assegna a UN atleta, come fa il builder: titolo (con codice, o
 * generato dalla data), durata stimata, insert in `workouts` e `athlete_workouts`; se
 * l'assegnazione fallisce il workout orfano si toglie (va nel cestino). Nessuna notifica:
 * la manda chi chiama, una per atleta. `titoliUsati` (data -> titoli già presi) lo tiene
 * chi chiama per tutta la tornata; `sectionsExtra` si unisce alle `sections` (lo scheletro
 * di provenienza). Torna `{ awId, data }` o `{ errore }` (con `orfano`: l'id del workout che non si è potuto togliere); non lancia mai.
 */
export async function creaWorkoutAssegnato(supabase, { atletaId, voce, titoliUsati = {}, sectionsExtra = {} }) {
  let workoutId = null
  // Toglie il workout rimasto senza assegnazione. Se non ci riesce lo dice: va ritentato.
  const togliOrfano = async (errore) => {
    try {
      const { error } = await supabase.from('workouts').delete().eq('id', workoutId)
      if (error) return { errore, orfano: workoutId }
    } catch {
      return { errore, orfano: workoutId }
    }
    return { errore }
  }
  try {
    const sections = { ...voce.sections, ...sectionsExtra }
    const durata = durataStimataReale(sections)
    if (durata != null) sections.durataStimata = durata

    let title
    const nome = (voce.nome || '').trim()
    if (nome) {
      title = unisciCodice(nome, codiceWorkout({
        category: sections.category, blocks: sections.blocks, steps: sections.steps,
        gym: sections.gym, intensity: sections.intensity,
      }))
    } else {
      if (!titoliUsati[voce.data]) titoliUsati[voce.data] = await titoliDelGiorno(supabase, voce.data)
      title = generaTitolo(voce.data, titoliUsati[voce.data])
      titoliUsati[voce.data].push(title)
    }

    const { data: w, error } = await supabase.from('workouts')
      .insert({ title, date: voce.data, sections, coach_notes: voce.coachNotes || '' }).select().single()
    if (error || !w) return { errore: error?.message || 'workout non creato' }
    workoutId = w.id

    const { data: aw, error: awError } = await supabase.from('athlete_workouts')
      .insert({ athlete_id: atletaId, workout_id: w.id, completed_date: voce.data, status: 'pending' })
      .select('id').single()
    if (awError || !aw) return await togliOrfano(awError?.message || 'assegnazione non creata')
    return { awId: aw.id, data: voce.data }
  } catch (e) {
    const errore = e?.message || 'errore'
    return workoutId != null ? await togliOrfano(errore) : { errore }
  }
}

/**
 * Crea i workout della bozza e li assegna all'atleta, uno per voce, come fa il
 * builder. Un errore su una voce non ferma le altre: finisce in `errori`.
 * La bozza si cancella se è andato tutto bene, altrimenti tiene solo le voci rimaste.
 * `deposito` dice dove sta la bozza ({ leggi, salva, cancella }): di default quella
 * della settimana, «Prepara workout» passa la sua (08/12/2026).
 * Notifica UNA volta sola (16/12/2026): tre workout nuovi non sono tre push.
 */
export async function assegnaSettimana(supabase, athleteId, voci, deposito = DEPOSITO_SETTIMANA) {
  let creati = 0
  const errori = []
  const rimaste = []
  const titoliUsati = {} // data → titoli già presi in questa tornata
  const righe = []

  for (const v of voci) {
    const r = await creaWorkoutAssegnato(supabase, { atletaId: athleteId, voce: v, titoliUsati })
    if (r.errore) {
      errori.push(`${v.nome || v.data}: ${r.errore}${r.orfano != null ? ' (un workout senza assegnazione non si è potuto togliere)' : ''}`)
      rimaste.push(v)
      continue
    }
    creati++
    righe.push({ id: r.awId, athlete_id: athleteId, completed_date: r.data })
  }

  // Una notifica per atleta con tutte le sue righe (21/12/2026): il conto, non il primo titolo.
  for (const corpo of notifichePerAtleta(righe)) {
    Promise.resolve(supabase.functions.invoke('send-reminders', { body: corpo })).catch(console.error)
  }
  if (righe.length) segnalaMomentoNotifiche('coach')

  if (errori.length === 0) {
    deposito.cancella(athleteId)
  } else {
    // Si tengono in bozza solo le voci fallite: un nuovo tentativo non duplica le altre.
    const bozza = deposito.leggi(athleteId)
    if (bozza) deposito.salva(athleteId, { ...bozza, voci: rimaste })
  }
  return { creati, errori, rimaste }
}
