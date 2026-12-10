// La Home dell'atleta senza coach (proposta «D», scelta dal committente il
// 10/12/2026): le quattro discipline di «Cosa fai oggi?» e i tre passi di «Si
// comincia da qui». Logica pura: la presentazione sta in HomeAtletaVuotiUI.jsx.
// Piccolo apposta: Home.jsx lo importa nel chunk d'ingresso (`index`, 620 KB).

/**
 * Le tessere. `id` è la categoria dell'app (colore da `coloreCategoria`),
 * `etichetta` il nome che il titolo generato porta al posto di «Allenamento
 * libero» (`generaTitolo`, src/lib/workoutTitle.js): «Corsa · mer 10 dic».
 *
 * ⚠️ L'allenamento libero resta `{ category: 'Custom', isAutonomous: true }`:
 * tutta l'app legge un libero come Custom (`categoriaDi`), e un `category:
 * 'Running'` senza `steps` romperebbe la scheda. La disciplina scelta vive nel
 * titolo, lo stesso modo dei liberi di Garmin («Corsa da Garmin · …»).
 */
export const DISCIPLINE_LIBERE = [
  { id: 'Hyrox', nome: 'Hyrox', etichetta: 'Hyrox' },
  { id: 'Running', nome: 'Corsa', etichetta: 'Corsa' },
  { id: 'Gym', nome: 'Palestra', etichetta: 'Palestra' },
  { id: 'Custom', nome: 'Altro allenamento', etichetta: null },
]

/** La disciplina di una tessera, o null (il libero di sempre). */
export const disciplinaLibera = (id) => DISCIPLINE_LIBERE.find(d => d.id === id) ?? null

/** L'etichetta del titolo generato; `undefined` = quella di sempre. */
export const etichettaLibero = (id) => disciplinaLibera(id)?.etichetta ?? undefined

/**
 * I tre passi, letti dai dati veri:
 *  • `primo`     — almeno un allenamento completato;
 *  • `obiettivo` — una gara (`Event`) da oggi in avanti;
 *  • `orologio`  — Garmin o Apple Watch collegato (`decidi` di collegaOrologio.js).
 * `prossimo` è il primo non fatto: è quello acceso in giallo.
 */
export function primiPassi({ primo = false, obiettivo = false, orologio = false } = {}) {
  const passi = [
    { id: 'primo', fatto: !!primo },
    { id: 'obiettivo', fatto: !!obiettivo },
    { id: 'orologio', fatto: !!orologio },
  ]
  const fatti = passi.filter(p => p.fatto).length
  return { passi, fatti, totale: passi.length, prossimo: passi.find(p => !p.fatto)?.id ?? null }
}

/**
 * Il contatore in testa alla card. 🔴 Mai «0 di 3»: nessuna cella mostra uno
 * zero, e la soglia si scrive solo quando c'è un progresso da raccontare
 * (docs/memoria/home-atleta.md, §9-duodetricies). Senza passi fatti si dice
 * quanti sono: «3 passi».
 */
export const contaPassi = ({ fatti, totale }) => (fatti > 0 ? `${fatti} di ${totale}` : `${totale} passi`)
