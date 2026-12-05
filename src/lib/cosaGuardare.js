// La lista «Da guardare» (nata per la Home coach desktop di prima, tolta il 05/12/2026).
// Logica pura: riceve le righe già calcolate da src/lib/statisticheCoach.js.

/**
 * Le cose da guardare, in UNA lista: feedback, segnali di recupero, atleti fermi, allenamenti
 * scaduti. Ogni riga ha un solo bottone, che dice cosa fa.
 */
export function cosaGuardare({ feedback = [], recupero = [], fermi = [], scaduti = [] }) {
  return [
    ...feedback.map(f => ({
      chiave: `f-${f.id}`, tipo: 'feedback', dato: f, nome: f.nome, foto: f.foto,
      riga: f.testo ? `«${f.testo}»` : f.haVocale ? `Nota vocale su «${f.titolo}»` : f.titolo,
      rpe: f.rpe ?? null,
      azione: f.haVocale && !f.testo ? 'Ascolta' : 'Leggi',
    })),
    // Garmin · Recupero: `recupero` è l'uscita di `segnaliTeam` (src/lib/recuperoGarmin.js),
    // una voce per segnale. Grigia, senza avviso: nessuna push, si legge qui.
    // «Garmin · …» («Apple Watch · …» dal 03/12/2026, `fonte` di segnaliTeam): sono dati ricavati dall'orologio, e le linee guida di marchio
    // Garmin vogliono la fonte su ogni voce (la lista è mista). In TESTA, perché la
    // riga si tronca: in coda sparirebbe proprio la fonte.
    ...recupero.flatMap(a => (a.segnali || []).map(s => ({
      chiave: `r-${a.id}-${s.tipo}`, tipo: 'recupero', dato: a, nome: a.nome, foto: a.foto ?? null,
      riga: `${a.fonte || 'Garmin'} · ${s.testo}`, avviso: false, rpe: null, azione: 'Scheda',
    }))),
    ...fermi.map(a => ({
      chiave: `a-${a.id}`, tipo: 'fermo', dato: a, nome: a.nome, foto: a.foto,
      riga: `Non si allena da ${a.giorni}${a.oltre ? '+' : ''} giorni`, avviso: true,
      rpe: null, azione: 'Scheda',
    })),
    ...scaduti.map(s => ({
      chiave: `s-${s.id}`, tipo: 'scaduto', dato: s, nome: s.nome, foto: null,
      riga: `${s.titolo} · scaduto ${s.quando}`, avviso: true,
      rpe: null, azione: 'Apri',
    })),
  ]
}
