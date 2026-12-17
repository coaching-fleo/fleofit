// Il segno degli scheletri: ogni workout creato da «Assegna» porta in
// `sections.scheletro` { invio, giorno, seduta, gruppo }. Serve a riconoscere le
// copie dello stesso invio (le sorelle di un gruppo) e a tenerle fuori
// dall'archivio del coach. Qui si legge e si scrive quella chiave, e solo qui
// (la scrive all'origine `segno` di riproposta.js).

/** Il segno di un workout, o null se non è una copia di uno scheletro. */
export function segnoDi(sections) {
  const s = sections?.scheletro
  if (!s || typeof s !== 'object' || s.invio == null) return null
  return s
}

/**
 * Una lettura di `workouts` che lascia fuori le copie degli scheletri già sul
 * server: `sections->scheletro->>invio` è NULL quando manca `sections`, manca
 * la chiave, il segno è `null` o non ha `invio` (le stesse righe per cui
 * `segnoDi` torna null). Serve dove la lettura ha un tetto (`.limit()`, o le
 * 1000 righe di PostgREST): filtrate solo sul telefono, le copie di un invio
 * occuperebbero le righe e i workout normali non arriverebbero. Il filtro sul
 * telefono (`fuoriDallArchivioCoach`) resta come riserva.
 */
export const senzaCopie = (query) => query.is('sections->scheletro->>invio', null)

/** Le `sections` senza il segno: per una copia che non è più una copia dell'invio. */
export function senzaSegno(sections) {
  if (!sections || typeof sections !== 'object' || !('scheletro' in sections)) return sections
  const resto = { ...sections }
  delete resto.scheletro
  return resto
}

/** Le `sections` con il segno dato; senza segno restano com'erano, senza chiave. */
export function conSegno(sections, segno) {
  return segno ? { ...senzaSegno(sections), scheletro: segno } : senzaSegno(sections)
}

/** Due workout dello stesso invio, giorno e seduta (il gruppo li ha uguali per costruzione). */
export function sonoSorelle(a, b) {
  const x = segnoDi(a?.sections ?? a)
  const y = segnoDi(b?.sections ?? b)
  return !!x && !!y && x.invio === y.invio && x.giorno === y.giorno && x.seduta === y.seduta
}
