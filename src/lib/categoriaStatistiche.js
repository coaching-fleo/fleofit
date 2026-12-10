// La categoria di un workout, nei termini dell'elenco chiuso delle statistiche d'uso
// (`statisticheUso.js`, CATEGORIE). Mai il titolo né il contenuto: solo il nome della
// categoria. I workout vecchi senza `category` sono Hyrox (formato legacy, CLAUDE.md §5).
const AMMESSE = ['Hyrox', 'Running', 'Gym', 'Custom', 'Event']

export function categoriaPerStatistiche(sections) {
  const c = sections?.category
  return AMMESSE.includes(c) ? c : 'Hyrox'
}
