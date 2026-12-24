// allenamentoLibero.js — il salvataggio dell'allenamento libero, uno solo per
// Home, Calendario, scheda del workout e scheda atleta.
//
// Fino al 23/12/2026 erano tre copie, e ognuna sbagliava una cosa diversa:
//  - la Home, salvando una modifica, segnava «fatto» un allenamento programmato
//    per oggi (bastava aggiungere la durata);
//  - la scheda del workout riscriveva la nota senza RPE e gradimento;
//  - tutte dicevano «salvato» anche quando il database non toccava niente.
//
// 🔴 L'ATLETA NON PUÒ MODIFICARE OGNI RIGA DI `workouts`: solo i liberi creati
// da lui, e solo dopo workouts_liberi_atleta_2026-12-24.sql (prima nessuna; mai
// quelli inseriti dal coach o senza autore). La RLS non
// dà errore: aggiorna zero righe e risponde bene. Titolo e durata vivono lì,
// quindi si chiedono indietro le righe toccate (`.select('id')`) e, se sono
// zero, `nonCambiati` lo dice a chi ha salvato. Data, note e stato stanno
// sull'assegnazione, che è dell'atleta: quelle si salvano sempre.

import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { titoloOppureGenerato, titoliDelGiorno } from './workoutTitle'
import { conDurata, durataLibera, sezioniDaSalvare } from './durataLibera'
import { etichettaLibero } from './primiPassi'
import { formatNotesWithRpe, rpeDichiarato, testoNota } from './rpe'
import { conGradimento, gradimentoDi } from './gradimento'

const oggiStr = () => format(new Date(), 'yyyy-MM-dd')

/**
 * Lo stato da scrivere. Un giorno che deve ancora venire è «da fare», oggi o
 * prima è fatto. `prima` = il giorno che aveva, se si sta modificando: a giorno
 * invariato torna `undefined`, cioè lo stato non si tocca.
 */
export const statoLibero = (giorno, { oggi = oggiStr(), prima = null } = {}) => {
  if (prima && prima === giorno) return undefined
  return giorno > oggi ? 'pending' : 'completed'
}

/** Il testo corretto dall'atleta, con l'RPE e il gradimento che la nota aveva già. */
export const notaDaSalvare = (testo, notaPrima) => {
  const rpe = rpeDichiarato(notaPrima)
  const gradimento = gradimentoDi(notaPrima)
  return rpe == null ? conGradimento(testo || '', gradimento) : formatNotesWithRpe(rpe, testo || '', gradimento)
}

const eGara = (sections) => sections?.isEvent === true || sections?.category === 'Event'

/**
 * Il modulo di partenza: nuovo (`date`, `disciplina`) oppure `modifica`
 * ({ workout: {id, title, sections}, awId, data, note, apriDurata }).
 */
export function formLibero({ date, disciplina, modifica } = {}) {
  if (!modifica) {
    return { id: null, awId: null, title: '', date: date || oggiStr(), notes: '', durataMin: null, disciplina }
  }
  const { workout, awId, data, note, apriDurata = false } = modifica
  const title = workout?.title || ''
  const durataMin = durataLibera(workout?.sections)
  const giorno = data || oggiStr()
  return {
    id: workout?.id, awId, title, date: giorno, notes: testoNota(note), durataMin, apriDurata,
    sezioni: workout?.sections, gara: eGara(workout?.sections),
    prima: { title, durataMin, date: giorno, note: note || '' },
  }
}

/**
 * Salva il modulo. Lancia se il database risponde con un errore.
 * @returns {Promise<{workoutId, titolo, data, nuovo, programmato, nonCambiati}>}
 * `nonCambiati`: titolo o durata erano diversi e il database non li ha cambiati.
 */
export async function salvaLibero(supabase, form, { atletaId, oggi = oggiStr() }) {
  const titolo = titoloOppureGenerato(
    form.title, form.date, await titoliDelGiorno(supabase, form.date), etichettaLibero(form.disciplina))

  if (!form.id) {
    const { data: nuovo, error } = await supabase.from('workouts')
      .insert({ title: titolo, date: form.date, sections: conDurata(null, form.durataMin) }).select().single()
    if (error) throw error
    const status = statoLibero(form.date, { oggi })
    const { error: errAw } = await supabase.from('athlete_workouts').insert({
      athlete_id: atletaId, workout_id: nuovo.id, completed_date: form.date, status, notes: form.notes,
    })
    if (errAw) throw errAw
    return { workoutId: nuovo.id, titolo, data: form.date, nuovo: true, programmato: status === 'pending', nonCambiati: false }
  }

  const sezioni = sezioniDaSalvare(form.sezioni, form.durataMin)
  const { data: toccate, error } = await supabase.from('workouts')
    .update({ title: titolo, date: form.date, ...(sezioni && { sections: sezioni }) }).eq('id', form.id).select('id')
  if (error) throw error
  const diversi = titolo !== form.prima.title || (form.durataMin ?? null) !== form.prima.durataMin
  const nonCambiati = !toccate?.length && diversi

  // Una gara non è mai «fatta» perché è passato il suo giorno.
  const status = form.gara ? undefined : statoLibero(form.date, { oggi, prima: form.prima.date })
  if (form.awId) {
    const { error: errAw } = await supabase.from('athlete_workouts').update({
      completed_date: form.date, notes: notaDaSalvare(form.notes, form.prima.note), ...(status && { status }),
    }).eq('id', form.awId)
    if (errAw) throw errAw
  }
  return { workoutId: form.id, titolo, data: form.date, nuovo: false, programmato: status === 'pending', nonCambiati }
}

/** Il coach lo viene a sapere; con una data futura legge «ha programmato … per mer 28 ott». */
export function avvisaCoachLibero(supabase, { atletaId, nomeAtleta, salvato }) {
  return supabase.functions.invoke('send-reminders', {
    body: {
      mode: 'coach_notification', action: 'custom_workout', athleteName: nomeAtleta, workoutTitle: salvato.titolo,
      route: `/workout/${salvato.workoutId}?athlete_id=${atletaId}`,
      ...(salvato.programmato && { programmato: true, quando: format(parseISO(salvato.data), 'EEE d MMM', { locale: it }) }),
    },
  }).catch(console.error)
}
