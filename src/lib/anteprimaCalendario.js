// L'anteprima di un giorno nel calendario dell'atleta (scheda del coach,
// 21/12/2026). Richiesta del committente: toccando una chip non si va più
// dritti alla seduta, prima si vede un riquadro piccolo con cosa c'è quel
// giorno, e da lì si apre.
//
// Qui solo i dati, già pronti da mostrare: il componente è in
// `CalendarioCompletoAtleta`.

import { categoriaDi, corsia, parolaPezzi } from './categorie'
import { minutiWorkout } from './rigaCalendario'
import { numeroBlocchi } from './statistiche'
import { durataLibera, durataBreve } from './durataLibera'
import { rpeDichiarato, testoNota } from './rpe'
import { separaCodice } from './codiceWorkout'

/**
 * Una seduta del giorno, nel formato dell'anteprima.
 *
 * @param ass   la riga di athlete_workouts con `workouts`
 * @param oggi  'yyyy-MM-dd'
 */
export function sedutaInAnteprima(ass, oggi) {
  const sections = ass?.workouts?.sections || {}
  const categoria = categoriaDi(sections)
  const { nome } = separaCodice(ass?.workouts?.title || '')
  const fatto = ass?.status === 'completed'
  const gara = categoria === 'Event'
  const saltato = !fatto && !gara && !!ass?.completed_date && ass.completed_date < oggi

  // La durata: quella segnata su un libero, se no la stima. Mai un numero
  // inventato: senza stima la durata semplicemente non c'è.
  const minuti = durataLibera(sections) ?? minutiWorkout(ass?.workouts)
  const pezzi = gara ? 0 : numeroBlocchi(sections)
  const dettagli = [
    minuti ? `${durataLibera(sections) == null ? '≈ ' : ''}${durataBreve(minuti).testo}` : null,
    pezzi ? `${pezzi} ${parolaPezzi(categoria, pezzi)}` : null,
  ].filter(Boolean)

  const rpe = fatto ? rpeDichiarato(ass?.notes) : null
  const nota = fatto ? testoNota(ass?.notes) || null : null

  return {
    id: ass?.id,
    workoutId: ass?.workouts?.id || ass?.workout_id,
    categoria,
    etichetta: corsia(categoria).etichetta,
    titolo: nome || (gara ? 'Gara' : 'Allenamento'),
    stato: gara ? null : fatto ? 'Fatto' : saltato ? 'Saltato' : 'Da fare',
    fatto,
    saltato,
    dettagli: dettagli.join(' · ') || null,
    rpe,
    nota,
  }
}
