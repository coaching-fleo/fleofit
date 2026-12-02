// statoSettimana.js — lo stato di un workout nella settimana della scheda atleta.
//
// «Saltato» non è nel database: `athlete_workouts.status` vale solo
// `completed` o `pending`. Si ricava: da fare con una data PRIMA di oggi.
// Oggi resta «Da fare», c'è ancora tempo (spec 2026-12-02).

/**
 * @param {{ status: string, completed_date: string }} aw
 * @param {string} oggi 'yyyy-MM-dd'
 * @returns {'Fatto'|'Saltato'|'Da fare'}
 */
export function statoInSettimana({ status, completed_date }, oggi) {
  if (status === 'completed') return 'Fatto'
  return completed_date < oggi ? 'Saltato' : 'Da fare'
}
