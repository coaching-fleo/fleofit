// durataLibera.js — quanto è durato un allenamento libero.
//
// Fino al 21/12/2026 un allenamento libero non aveva una durata: non ha blocchi
// da stimare, e `durataWorkout` gli dava il ripiego di 45 minuti — che la Home
// stampava in grande come se fosse vero. Ora l'atleta la segna lui (le ruote
// di `DurataSeduta`), e la durata vive in `workouts.sections.durataMin`:
// nessuna colonna nuova, lo schema resta com'è.
//
// 🔴 Regola del committente (21/12/2026, seconda decisione): se la durata non è
// stata segnata si mostra la durata INDICATIVA (45 minuti) con un avviso
// arancione, che dice che è una stima e invita l'atleta a correggerla
// (`durataDaMostrare`). È un'eccezione voluta alla regola «nessun numero si
// inventa» (CLAUDE.md §9): il numero c'è, ma dichiarato come stima.

/**
 * La durata che si dà a un allenamento senza tempo dichiarato. È la STESSA
 * dei totali (`durataWorkout` di statistiche.js la usa come ripiego): la card
 * dice lo stesso numero che finisce nei minuti della settimana.
 */
export const DURATA_INDICATIVA = 45

/** La durata massima che le ruote permettono: 12 ore e 59 minuti. */
export const ORE_MASSIME = 12
export const MINUTI_MASSIMI = ORE_MASSIME * 60 + 59

/** Un numero di minuti accettabile, oppure null. */
export const minutiValidi = (v) => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  if (typeof n !== 'number' || !Number.isFinite(n)) return null
  const m = Math.round(n)
  return m >= 1 && m <= MINUTI_MASSIMI ? m : null
}

/** La durata segnata dall'atleta, in minuti, o null se non c'è. */
export const durataLibera = (sections) => minutiValidi(sections?.durataMin)

/**
 * Le sezioni di un libero con la durata nuova: la mette, o la toglie quando è
 * null. Tutto il resto delle sezioni resta com'era.
 */
export const conDurata = (sections, minuti) => {
  const base = { category: 'Custom', isAutonomous: true, ...(sections || {}) }
  const m = minutiValidi(minuti)
  if (m == null) {
    delete base.durataMin
    return base
  }
  return { ...base, durataMin: m }
}

/** «45 min», «1 h», «1 h 10 min». Null se non c'è niente da dire. */
export const testoDurata = (minuti) => {
  const m = minutiValidi(minuti)
  if (m == null) return null
  const ore = Math.floor(m / 60)
  const resto = m % 60
  if (!ore) return `${resto} min`
  return resto ? `${ore} h ${resto} min` : `${ore} h`
}

/**
 * La forma corta, per card e righe: «45′», «1 h 55′», «2 h». Oltre l'ora si
 * scrive in ore e minuti, mai «115′» (richiesta del committente, 21/12/2026).
 * `valore` e `unita` separati servono alla card della Home, che disegna
 * l'unità più piccola.
 */
export const durataBreve = (minuti) => {
  const m = minutiValidi(minuti)
  if (m == null) return null
  const ore = Math.floor(m / 60)
  const resto = m % 60
  if (!ore) return { valore: String(resto), unita: '′', testo: `${resto}′` }
  if (!resto) return { valore: `${ore} h`, unita: null, testo: `${ore} h` }
  return { valore: `${ore} h ${resto}`, unita: '′', testo: `${ore} h ${resto}′` }
}

/**
 * Cosa mostrare come durata di un libero: quella segnata, poi quella vera
 * dell'orologio (`minutiVeri` di attivitaGarmin.js, per chi ha l'attività in
 * mano), oppure quella indicativa con `indicativa: true` (va mostrata con
 * l'avviso).
 */
export const durataDaMostrare = (sections, minutiOrologio = null) => {
  const m = durataLibera(sections) ?? (eLibero(sections) ? minutiValidi(minutiOrologio) : null)
  if (m != null) return { minuti: m, indicativa: false }
  // La stima solo su un libero dell'atleta: un Custom del coach (in archivio,
  // in una settimana tipo, assegnato e non ancora fatto) non ha una seduta
  // da stimare, e lì la durata semplicemente non c'è.
  return eLibero(sections) ? { minuti: DURATA_INDICATIVA, indicativa: true } : null
}

/** Un allenamento libero dell'atleta (non un Custom del coach, non una gara). */
export const eLibero = (sections) =>
  !!sections && !sections.isEvent && sections.category !== 'Event' &&
  (sections.isAutonomous === true || sections.category === 'Autonomo')

/** Ore e minuti separati, per le due ruote. */
export const oreEMinuti = (minuti) => {
  const m = minutiValidi(minuti)
  return m == null ? { ore: 0, minuti: 0 } : { ore: Math.floor(m / 60), minuti: m % 60 }
}

/**
 * Le sezioni da scrivere quando si salva la modifica di un libero, oppure
 * `undefined` per non toccarle: se le sezioni di prima non sono state lette e
 * non c'è una durata da mettere, riscriverle vorrebbe dire perderne i pezzi.
 */
export const sezioniDaSalvare = (sezioniPrima, minuti) =>
  sezioniPrima == null && minutiValidi(minuti) == null ? undefined : conDurata(sezioniPrima, minuti)
