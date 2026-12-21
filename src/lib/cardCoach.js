// Quando si vede la card «Hai un coach?» dell'atleta senza coach (21/12/2026,
// scelta del committente). Si chiude con la X; torna UNA volta, dopo 30 giorni;
// alla seconda chiusura non torna più e resta solo la riga «Hai un codice del
// coach?» del Profilo. Una chiusura vale per la card piena e per la riga
// tratteggiata del giorno 1.
//
// Memoria del dispositivo e dell'utente (lo schema è congelato): su un telefono
// nuovo la card ricompare, ed è voluto. Logica pura, la memoria la legge chi chiama.

/** La chiave localStorage dello stato della card di un utente. */
export const chiaveCardCoach = (uid) => `pushfit_card_coach_${uid}`

/** Dopo quanti giorni dalla prima chiusura la card torna. */
export const GIORNI_RITORNO = 30
/** Alla chiusura numero MASSIMO_CHIUSURE non torna più. */
export const MASSIMO_CHIUSURE = 2

const GIORNO_MS = 24 * 60 * 60 * 1000

/** `stato`: `{ chiusure, chiusaIl }` (ms) o null. `ora`: ms. */
export function cardCoachVisibile(stato, ora = Date.now()) {
  const chiusure = Number(stato?.chiusure) || 0
  if (chiusure <= 0) return true
  if (chiusure >= MASSIMO_CHIUSURE) return false
  const chiusaIl = Number(stato?.chiusaIl)
  // Una data illeggibile non tiene nascosta la card per sempre.
  if (!Number.isFinite(chiusaIl)) return true
  return ora - chiusaIl >= GIORNI_RITORNO * GIORNO_MS
}

/** Lo stato dopo una chiusura con la X. */
export function chiudiCardCoach(stato, ora = Date.now()) {
  return { chiusure: (Number(stato?.chiusure) || 0) + 1, chiusaIl: ora }
}

/**
 * Il testo dell'avviso dopo la chiusura. Dice cosa succederà (torna fra un mese,
 * o non torna più) e dove si fa la stessa cosa: l'avviso sta in basso, lontano
 * dalla card che è sparita in alto.
 */
export function testoChiusuraCardCoach(nuovoStato) {
  return (Number(nuovoStato?.chiusure) || 0) >= MASSIMO_CHIUSURE
    ? 'Non la vedrai più. Puoi collegarti a un coach dal Profilo.'
    : 'Nascosta per un mese. Puoi collegarti a un coach anche dal Profilo.'
}
