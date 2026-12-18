// Le sorelle di un workout di scheletro: dopo un'assegnazione a un gruppo ogni
// atleta ha la sua copia, con lo stesso segno (invio, giorno, seduta). Quando il
// coach sovrascrive una copia sceglie se la modifica vale solo per quell'atleta
// o per le copie di tutto il gruppo (spec Scheletri §2.4, FoglioPerChi).
// Le completate non si toccano mai: restano com'erano, e il messaggio lo dice.

import { conSegno, senzaSegno } from './segnoScheletro'
import { separaCodice, unisciCodice } from './codiceWorkout'

const chiave = (k) => `sections->scheletro->>${k}`

/**
 * Le copie dello stesso invio, giorno e seduta, meno `workoutId`.
 * `daAggiornare`: `{ workoutId, nome, segno, titolo }` (segno e titolo della
 * sorella, che tiene il suo segno e, con un nome generato, il suo nome);
 * `fatte`: `{ nome }` di chi l'ha già completato. Una copia senza assegnazione
 * (l'atleta tolto) non è di nessuno e si salta. Una lettura fallita lancia.
 */
export async function trovaSorelle(supabase, workoutId, segno) {
  const { data: workouts, error } = await supabase.from('workouts')
    .select('id, title, sections')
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
    if (!sue.length) continue
    const nome = sue.map(r => r.athletes?.name?.trim()).find(Boolean) || 'Un atleta'
    if (sue.some(r => r.status === 'completed')) fatte.push({ nome })
    else daAggiornare.push({ workoutId: w.id, nome, segno: w.sections?.scheletro ?? null, titolo: w.title ?? '' })
  }
  return { daAggiornare, fatte }
}

/**
 * Scrive titolo, `sections` (con il segno della sorella) e note su ogni sorella.
 * La data no: ognuna ha già il suo giorno. Un errore su una non ferma le altre.
 *
 * Prima rilegge quali sono state completate nel frattempo (il foglio può restare
 * aperto a lungo): quelle non si toccano e tornano in `fatte`. Se la rilettura
 * fallisce lancia senza scrivere niente: meglio niente che alla cieca.
 * Con `nomeGenerato` il nome dell'atleta che si sovrascrive è generato dai blocchi:
 * ogni sorella tiene il suo, con il `codice` nuovo in coda. Un nome scritto si copia.
 * Un update che non tocca righe (la RLS lo nasconde senza errore) conta come errore.
 */
export async function aggiornaSorelle(supabase, sorelle, { title, sections, coach_notes, nomeGenerato = false, codice = '' }) {
  const { data: completate, error } = await supabase.from('athlete_workouts')
    .select('workout_id')
    .in('workout_id', sorelle.map(s => s.workoutId))
    .eq('status', 'completed')
  if (error) throw new Error(error.message)
  const nelFrattempo = new Set((completate || []).map(r => r.workout_id))
  const fatte = sorelle.filter(s => nelFrattempo.has(s.workoutId)).map(({ nome }) => ({ nome }))
  const daScrivere = sorelle.filter(s => !nelFrattempo.has(s.workoutId))

  const base = senzaSegno(sections)
  const esiti = await Promise.all(daScrivere.map(async (s) => {
    const titolo = nomeGenerato && s.titolo ? unisciCodice(separaCodice(s.titolo).nome, codice) : title
    try {
      const { data, error: errUpd } = await supabase.from('workouts')
        .update({ title: titolo, sections: conSegno(base, s.segno), coach_notes })
        .eq('id', s.workoutId)
        .select('id')
      return !errUpd && Array.isArray(data) && data.length > 0
    } catch {
      return false
    }
  }))
  const errori = daScrivere.filter((_, i) => !esiti[i]).map(({ workoutId, nome }) => ({ workoutId, nome }))
  return { aggiornati: daScrivere.length - errori.length, errori, fatte }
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
