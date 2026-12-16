// Le sorelle di un workout di scheletro: dopo un'assegnazione a un gruppo ogni
// atleta ha la sua copia, con lo stesso segno (invio, giorno, seduta). Quando il
// coach sovrascrive una copia sceglie se la modifica vale solo per quell'atleta
// o per le copie di tutto il gruppo (spec Scheletri §2.4, FoglioPerChi).
// Le completate non si toccano mai: restano com'erano, e il messaggio lo dice.

import { conSegno, senzaSegno } from './segnoScheletro'

const chiave = (k) => `sections->scheletro->>${k}`

/**
 * Le copie dello stesso invio, giorno e seduta, meno `workoutId`.
 * `daAggiornare`: `{ workoutId, nome, segno }` (il segno della sorella, che tiene
 * il suo); `fatte`: `{ nome }` di chi l'ha già completato. Una lettura fallita lancia.
 */
export async function trovaSorelle(supabase, workoutId, segno) {
  const { data: workouts, error } = await supabase.from('workouts')
    .select('id, sections')
    .eq(chiave('invio'), String(segno.invio))
    .eq(chiave('giorno'), String(segno.giorno))
    .eq(chiave('seduta'), String(segno.seduta))
    .neq('id', workoutId)
  if (error) throw new Error(error.message)
  if (!workouts?.length) return { daAggiornare: [], fatte: [] }

  // Le assegnazioni in una seconda lettura: il client della demo non sa annidare
  // `athlete_workouts(status, athletes(name))` dentro `workouts`.
  const { data: righe, error: errAw } = await supabase.from('athlete_workouts')
    .select('workout_id, status, athletes(name)')
    .in('workout_id', workouts.map(w => w.id))
  if (errAw) throw new Error(errAw.message)

  const daAggiornare = []
  const fatte = []
  for (const w of workouts) {
    const sue = (righe || []).filter(r => r.workout_id === w.id)
    const nome = sue.map(r => r.athletes?.name?.trim()).find(Boolean) || 'Un atleta'
    if (sue.some(r => r.status === 'completed')) fatte.push({ nome })
    else daAggiornare.push({ workoutId: w.id, nome, segno: w.sections?.scheletro ?? null })
  }
  return { daAggiornare, fatte }
}

/**
 * Scrive titolo, `sections` (con il segno della sorella) e note su ogni sorella.
 * La data no: ognuna ha già il suo giorno. Un errore su una non ferma le altre.
 */
export async function aggiornaSorelle(supabase, sorelle, { title, sections, coach_notes }) {
  const base = senzaSegno(sections)
  const esiti = await Promise.all(sorelle.map(async (s) => {
    try {
      const { error } = await supabase.from('workouts')
        .update({ title, sections: conSegno(base, s.segno), coach_notes })
        .eq('id', s.workoutId)
      return !error
    } catch {
      return false
    }
  }))
  const errori = sorelle.filter((_, i) => !esiti[i]).map(({ workoutId, nome }) => ({ workoutId, nome }))
  return { aggiornati: sorelle.length - errori.length, errori }
}

const elenco = (nomi) => (nomi.length < 2 ? nomi.join('') : `${nomi.slice(0, -1).join(', ')} e ${nomi[nomi.length - 1]}`)

/** «Aggiornati 8 workout. Giulia e Paolo l'avevano già fatto: i loro restano com'erano.» */
export function testoEsito(aggiornati, fatte = [], nonRiusciti = 0) {
  const parti = []
  if (aggiornati > 0) parti.push(aggiornati === 1 ? 'Aggiornato 1 workout.' : `Aggiornati ${aggiornati} workout.`)
  if (fatte.length === 1) parti.push(`${fatte[0].nome} l'aveva già fatto: il suo resta com'era.`)
  else if (fatte.length > 1) parti.push(`${elenco(fatte.map(f => f.nome))} l'avevano già fatto: i loro restano com'erano.`)
  if (nonRiusciti === 1) parti.push('1 non si è aggiornato: riprova dal suo workout.')
  else if (nonRiusciti > 1) parti.push(`${nonRiusciti} non si sono aggiornati: riprova dal loro workout.`)
  return parti.join(' ')
}
