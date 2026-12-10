// «Atleta in pausa»: chi ha chiesto una sosta e non deve comparire fra quelli
// che richiedono attenzione, restando però nella rubrica.
//
// 🔴 PERCHÉ NON È UNA COLONNA. Lo schema del database è congelato fino
// all'approvazione su App Store (CLAUDE.md regola 0-bis): `athletes.is_paused`
// sarebbe una migrazione, e il database è lo stesso che serve la web app in
// produzione, senza staging. Lo stato vive quindi dentro `athletes.notes` — la
// nota che il coach scrive per l'atleta — con lo stesso meccanismo già usato
// per l'RPE dentro `athlete_workouts.notes` (CLAUDE.md §4).
//
// ⚠️ Le tre conseguenze da conoscere PRIMA di dire che è un bug:
// 1. La web app su `main` non conosce il marcatore. Se il coach modifica la
//    nota da lì, il prefisso può sparire e l'atleta torna fra quelli da
//    chiamare. È lo stesso rischio dell'RPE, e si comporta bene: il guasto è
//    VISIBILE (l'atleta ricompare) e si ripara con un tocco, non perde dati.
// 2. Chiunque scriva `athletes.notes` deve passare da qui. `formatNotePausa`
//    esiste perché la modale «Modifica profilo» faceva `.update({ notes })`
//    con il testo grezzo, e senza round-trip avrebbe cancellato la pausa a ogni
//    salvataggio.
// 3. Quella nota la LEGGE anche l'atleta, ed è voluto (§4): è scritta per lui.
//    Quindi il marcatore non va mai mostrato grezzo — si rende sempre `.testo` —
//    e il round-trip del punto 2 deve valere anche quando è l'atleta a salvare
//    il proprio profilo, non solo il coach.
//
// La forma definitiva — una colonna booleana — è in BACKLOG, da fare dopo
// l'approvazione.

// 🧪 Dal 10/12/2026 la stessa nota porta anche `[TEST]`, l'atleta finto del
// centro demo (docs/superpowers/specs/2026-12-10-vista-centro-admin-design.md).
// Lo scrive SOLO `tools/centro-demo.sql`, che lo decide dall'email
// `@test.pushfit.it`: l'app le email degli altri non le legge. Sta in testa,
// PRIMA della pausa, e chi salva la nota lo conserva (`componiNota`). Non una
// colonna per la stessa ragione della pausa: lo schema è congelato.
const MARCATORE_TEST = /^\[TEST\]\s*\n?/

/** `[PAUSA]` oppure `[PAUSA: 2026-08-27]`, sempre in testa alla nota (dopo un eventuale `[TEST]`). */
const MARCATORE = /^\[PAUSA(?::\s*(\d{4}-\d{2}-\d{2}))?\]\s*\n?/

/**
 * Separa lo stato di pausa dal testo della nota.
 *
 * Torna sempre un oggetto completo, anche su `null`: il chiamante non deve mai
 * chiedersi se il dato c'è.
 */
export const parseNotePausa = (notes) => {
  let grezzo = notes == null ? '' : String(notes)
  const test = MARCATORE_TEST.test(grezzo)
  if (test) grezzo = grezzo.replace(MARCATORE_TEST, '')
  const trovato = grezzo.match(MARCATORE)
  if (!trovato) return { inPausa: false, dal: null, testo: grezzo, test }
  let testo = grezzo.slice(trovato[0].length)
  // Il sito su `main` e le app già sugli Store mettono la pausa DAVANTI alla
  // nota intera: `[PAUSA: d]\n[TEST]\n…`. Anche così è un atleta test, e chi
  // risalva rimette l'ordine giusto (`componiNota`).
  const testDopo = !test && MARCATORE_TEST.test(testo)
  if (testDopo) testo = testo.replace(MARCATORE_TEST, '')
  return { inPausa: true, dal: trovato[1] || null, testo, test: test || testDopo }
}

/**
 * Ricompone la nota con il marcatore in testa.
 *
 * ⚠️ Il testo viene ripulito di un eventuale marcatore residuo: senza, salvare
 * due volte di seguito produrrebbe `[PAUSA: …]\n[PAUSA: …]\n…` e la seconda
 * copia diventerebbe testo visibile.
 */
export const formatNotePausa = (dal, testo, test) => {
  const letto = parseNotePausa(testo)
  return componiNota({ test: test ?? letto.test, inPausa: true, dal, testo: letto.testo })
}

/**
 * La nota intera, con i marcatori in testa nell'ordine `[TEST]`, `[PAUSA…]`.
 * `null` se non resta niente (come il «togli pausa» di sempre). Il testo viene
 * ripulito di marcatori residui: salvare due volte non li duplica.
 */
export const componiNota = ({ test = false, inPausa = false, dal = null, testo = '' } = {}) => {
  const pulito = parseNotePausa(testo).testo
  const testa = `${test ? '[TEST]\n' : ''}${inPausa ? `[PAUSA${dal ? `: ${dal}` : ''}]\n` : ''}`
  const nota = testa + pulito
  return nota === '' ? null : nota
}

/**
 * Un atleta test (account `@test.pushfit.it`, marcatore scritto da
 * `tools/centro-demo.sql`): sta solo nel chip «Test» della lista Atleti e
 * fuori da tutte le rubriche (`escludiDallaRubrica`). Accetta la riga intera.
 */
export const eAtletaTest = (atleta) => parseNotePausa(atleta?.notes).test

/** Vero se questo atleta è in pausa. Accetta la riga `athletes` intera. */
export const inPausa = (atleta) => parseNotePausa(atleta?.notes).inPausa
