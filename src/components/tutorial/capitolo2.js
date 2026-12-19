// capitolo2.js — il capitolo 2 del tutorial del coach, «Programmare con i
// modelli» (spec 2026-12-19-tutorial-coach §3 e §6). Solo dati, come
// capitolo1.js: le cinque tappe A–E, ognuna coi suoi passi in fila. Il regista
// (Tutorial.jsx) parte dalla tappa salvata e la ricorda entrando nella successiva.
//
// · A, i tre modelli (guarda): Sezione, Allenamento, Settimana, dalla più
//   piccola alla più grande. Telefono e PC hanno gli stessi nomi: sul telefono
//   sono le tre card di /modelli, sul PC il menu a lato.
// · B, una sezione e un allenamento (fai): nel workout salvato nel capitolo 1
//   (`opzioni.workoutId`: il regista lo ricorda e controlla che esista ancora e
//   sia del coach), o in uno nuovo. Il workout non si salva mai: si apre solo per
//   salvarne un blocco e la seduta come modelli, che invece restano suoi. Con la
//   guida aperta il builder non scrive bozze (CreateWorkout, `bozzaInPausa`).
// · C, la settimana tipo (fai, una cosa per schermata): dentro la guida delle
//   settimane (GuidaScheletri). I passi dove il coach scrive da sé (nome,
//   giorni, una seduta nel builder) sono `libero`: niente velo che blocca, il
//   buco è solo un anello, e il passo finisce quando la guida va avanti.
//   Una seduta aggiunta apre il builder: il passo finisce quando la guida si
//   rimonta al ritorno e conta le sedute COMPLETE (`settimana-sedute`), mai
//   al semplice arrivo nella guida, dove il coach è già quando il passo comincia.
// · D, assegnare a Marco (fai): «Per chi» lo mostra anche se nascosto
//   (`tutorialInCorso`, Riproponi.jsx); il mese resta sul dispositivo.
// · E, cambiare una seduta assegnata (solo guarda, spec §6): una seduta di
//   Marco e il foglio «Solo per Marco / Per tutto il gruppo» in prova
//   (`?prova_per_chi=1`, WorkoutDetail.jsx), che non scrive niente.
// · Fine: «Manda il codice a un atleta» apre Impostazioni → Codici invito
//   (azione `codice` del regista).
//
// Più nomi in `guida`: vince il primo che si vede (useTastoGuida), quindi si
// scrivono dall'ultimo schermo al primo — builder, foglio, tasto del giorno.
//
// ⚠️ I nomi dei tasti li controlla Capitolo2.test.js nel sorgente.

/**
 * La seduta di Marco su cui si mostra il foglio «Per chi» (tappa E): il lunedì
 * della settimana prossima, che fra i suoi dati c'è sempre (atletaEsempio,
 * settimana 1 → `5`, prima seduta → `0`).
 */
export const SEDUTA_PER_CHI = 'esempio-w-5-0'

const rotta = (pathname) => (e) => e.tipo === 'rotta' && e.pathname === pathname
const foglio = (nome) => (e) => e.tipo === 'foglio-aperto' && e.foglio === nome
const evento = (tipo) => (e) => e.tipo === tipo
const modelloSalvato = (modello) => (e) => e.tipo === 'modello-salvato' && e.modello === modello
const passoGuida = (n) => (e) => e.tipo === 'settimana-passo' && Number(e.passo) >= n
const sedute = (giorno, quante) => (e) => e.tipo === 'settimana-sedute' && Array.isArray(e.perGiorno) && (e.perGiorno[giorno] || 0) >= quante
const passoRiproponi = (passo) => (e) => e.tipo === 'riproponi-passo' && e.passo === passo

/** Tappa A: cosa sono i modelli. */
function tappaA() {
  return [
    {
      id: 'a-benvenuto', tipo: 'guarda', guida: null, rotta: '/modelli',
      titolo: 'Programmare con i modelli.',
      testo: 'In cinque minuti prepari una settimana tipo e la assegni. Prima, i tre modelli che ti servono.',
      bottoni: [{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }],
    },
    { id: 'a-sezione', tipo: 'guarda', guida: 'modelli-sezioni', titolo: 'Sezione',
      testo: 'Un pezzo di allenamento che riusi, per esempio il tuo riscaldamento Hyrox.' },
    { id: 'a-allenamento', tipo: 'guarda', guida: 'modelli-allenamenti', titolo: 'Allenamento',
      testo: 'Una seduta intera, pronta da assegnare: il tuo lunedì di forza.' },
    { id: 'a-settimana', tipo: 'guarda', guida: 'modelli-settimane', titolo: 'Settimana',
      testo: 'Sette giorni di sedute: la tua settimana base, da assegnare a chi vuoi e per quanto vuoi.' },
    { id: 'a-insieme', tipo: 'guarda', guida: null, titolo: 'Uno dentro l\'altro.',
      testo: 'Le sezioni compongono gli allenamenti, gli allenamenti compongono la settimana. Adesso li provi tutti e tre.' },
  ]
}

/** Tappa B: salva una sezione e un allenamento. */
function tappaB(workoutId) {
  // Senza il workout del capitolo 1 (saltato, eliminato, o di un altro) se ne
  // comincia uno: Hyrox e un blocco, come nel capitolo 1. Mai un altro workout vero.
  const primaUnWorkout = workoutId ? [] : [
    {
      id: 'b-categoria', tipo: 'fai', guida: 'categoria-hyrox', rotta: '/create',
      titolo: 'Prima, un workout.',
      testo: 'Ce ne serve uno da cui partire: scegli Hyrox.',
      finito: evento('categoria-scelta'),
    },
    {
      id: 'b-aggiungi', tipo: 'fai', guida: 'aggiungi-blocco',
      titolo: 'Aggiungi un blocco.',
      testo: 'Per esempio il tuo riscaldamento.',
      finito: foglio('blocco'),
    },
    {
      id: 'b-tipo', tipo: 'fai', guida: ['parametri-blocco', 'tipo-blocco'],
      titolo: 'Scegli il tipo.',
      testo: 'Poi regola i tempi e tocca Aggiungi blocco.',
      finito: evento('blocco-aggiunto'),
    },
  ]
  return [
    ...primaUnWorkout,
    {
      id: 'b-blocco', tipo: 'fai', guida: ['salva-modello', 'salva-sezione'],
      ...(workoutId ? { rotta: `/create?edit=${encodeURIComponent(workoutId)}` } : {}),
      titolo: 'Salva un blocco.',
      testo: workoutId
        ? 'Ecco il workout che hai creato prima. Tocca il segnalibro su un blocco, dagli un nome che riconosci e salva.'
        : 'Tocca il segnalibro sul blocco, dagli un nome che riconosci e salva.',
      finito: modelloSalvato('sezione'),
    },
    {
      id: 'b-dai-modelli', tipo: 'fai', guida: ['miei-modelli', 'aggiungi-blocco'],
      titolo: 'Ora è pronto per qualsiasi workout.',
      testo: 'Tocca Aggiungi blocco: il blocco che hai salvato è lì sotto. Toccalo e lo inserisci.',
      finito: evento('modello-inserito'),
    },
    {
      id: 'b-allenamento', tipo: 'fai', guida: ['salva-modello', 'salva-allenamento'],
      titolo: 'Ora salva tutto l\'allenamento.',
      testo: 'Il segnalibro accanto a Salva workout mette da parte la seduta intera come allenamento. Dagli un nome e conferma.',
      finito: modelloSalvato('allenamento'),
    },
    {
      id: 'b-apri', tipo: 'fai', guida: 'card-allenamento', rotta: '/modelli?tipo=allenamento',
      titolo: 'Eccolo fra i tuoi allenamenti.',
      testo: 'Toccalo per aprirlo.',
      finito: (e) => e.tipo === 'rotta' && e.pathname === '/create' && /[?&]modello=/.test(e.rotta || ''),
    },
    {
      id: 'b-assegna', tipo: 'guarda', guida: 'assegna-modello',
      titolo: 'Da qui lo assegni senza rifarlo.',
      testo: 'Se prima lo modifichi, il tasto diventa Salva e assegna. Quello lì accanto, Salva, tiene le modifiche senza assegnarlo.',
    },
  ]
}

/** Tappa C: la settimana tipo, una cosa per schermata. */
function tappaC() {
  return [
    {
      id: 'c-nuova', tipo: 'fai', guida: 'nuova-settimana', rotta: '/modelli?tipo=settimana',
      titolo: 'Ora la settimana tipo.',
      testo: 'Tocca qui per crearne una: la scrivi una volta e poi la assegni a chi vuoi.',
      finito: rotta('/scheletri/nuovo'),
    },
    {
      id: 'c-nome', tipo: 'fai', libero: true, guida: 'settimana-nome',
      titolo: 'Nome e discipline.',
      testo: 'Dalle un nome che riconoscerai fra sei mesi, per esempio «Settimana base», e scegli Hyrox e Corsa. Poi tocca Avanti.',
      finito: passoGuida(2),
    },
    {
      id: 'c-giorni', tipo: 'fai', libero: true, guida: 'settimana-giorni',
      titolo: 'I giorni.',
      testo: 'Scegli lunedì, mercoledì e venerdì: i giorni che non scegli sono di riposo. Poi tocca Avanti.',
      finito: passoGuida(3),
    },
    {
      // Libero: senza allenamenti salvati (tappa B saltata) il coach torna a
      // «Categorie» e sceglie una disciplina, e il velo non deve chiuderlo dentro.
      id: 'c-lunedi', tipo: 'fai', libero: true,
      guida: ['salva-workout', 'seduta-modello', 'seduta-da-salvato', 'aggiungi-seduta-lunedi'],
      titolo: 'Lunedì, da un allenamento salvato.',
      testo: 'Tocca Aggiungi seduta, poi Da un allenamento salvato e scegli quello di prima: ecco a cosa serviva. Si apre nel builder: salva e torni qui. Se non ne hai, torna a Categorie e scegli una disciplina.',
      finito: sedute(0, 1),
    },
    {
      id: 'c-mercoledi', tipo: 'fai', libero: true,
      guida: ['salva-workout', 'seduta-corsa', 'aggiungi-seduta-mercoledi'],
      titolo: 'Mercoledì, da zero.',
      testo: 'Tocca Aggiungi seduta, scegli Corsa e prepara qualcosa di breve, per esempio 30 minuti facili. Poi salva.',
      finito: sedute(2, 1),
    },
    {
      id: 'c-venerdi', tipo: 'fai', libero: true,
      guida: ['salva-workout', 'seduta-scelta', 'aggiungi-seduta-venerdi'],
      titolo: 'Venerdì, due sedute.',
      testo: 'Tocca Aggiungi seduta, prepara la prima e salvala. Poi tocca di nuovo Aggiungi seduta per la seconda: in un giorno puoi metterne fino a tre.',
      finito: sedute(4, 2),
    },
    {
      id: 'c-da-settimana', tipo: 'guarda', guida: 'da-settimana-salvata',
      titolo: 'Parti da una settimana salvata.',
      testo: 'La prossima volta parti da questa, non da zero.',
    },
    {
      id: 'c-salva', tipo: 'fai', guida: ['salva-settimana', 'settimana-avanti'],
      titolo: 'Salva la settimana.',
      testo: 'Tocca Avanti e guarda il riepilogo, poi tocca Lo faccio dopo: così la ritrovi in Modelli, e la assegniamo da lì.',
      finito: evento('settimana-salvata'),
    },
  ]
}

/** Tappa D: assegna la settimana a Marco. */
function tappaD() {
  return [
    {
      id: 'd-assegna', tipo: 'fai', guida: ['menu-assegna-settimana', 'settimana-menu'], rotta: '/modelli?tipo=settimana',
      titolo: 'Eccola fra le tue settimane.',
      testo: 'Tocca ⋯ e poi Assegna.',
      finito: (e) => e.tipo === 'rotta' && /^\/scheletri\/[^/]+\/riproponi$/.test(e.pathname || ''),
    },
    {
      id: 'd-per-chi', tipo: 'fai', guida: ['per-chi-avanti', 'per-chi-esempio'],
      titolo: 'Per chi?',
      testo: 'Scegli Marco e tocca Avanti. Con i tuoi atleti scegli una persona o un gruppo intero.',
      finito: passoRiproponi('daQuando'),
    },
    {
      id: 'd-da-quando', tipo: 'fai', guida: 'prepara-mese',
      titolo: 'Da quando, e per quanto.',
      testo: 'Da lunedì prossimo per 4 settimane: è già impostato così. Tocca Prepara il mese.',
      finito: passoRiproponi('mese'),
    },
    {
      id: 'd-sposta', tipo: 'fai', guida: ['sposta-giorni', 'sposta-giorno', 'seduta-menu'],
      titolo: 'Il mese, prima di assegnarlo.',
      testo: 'Qui sistemi ogni settimana: tocca ⋯ su una seduta, poi Sposta in un altro giorno e scegli il giorno.',
      finito: evento('seduta-spostata'),
    },
    {
      id: 'd-gia', tipo: 'guarda', guida: 'gia-in-calendario',
      titolo: 'Già in calendario.',
      testo: 'Quel giorno Marco ha già un allenamento: toccalo per vedere quale. Quello che assegni si aggiunge, non lo sostituisce.',
    },
    {
      id: 'd-conferma', tipo: 'fai', guida: 'assegna-mese',
      titolo: 'Assegna.',
      testo: 'Tocca Assegna. Con Marco resta tutto sul tuo dispositivo, è solo una prova; a un atleta vero le sedute arrivano nel calendario.',
      finito: evento('assegnato'),
    },
  ]
}

/** Tappa E: cambiare una seduta assegnata. Solo da guardare (spec §6). */
function tappaE() {
  const seduta = `/workout/${SEDUTA_PER_CHI}?athlete_id=esempio`
  return [
    {
      // Il calendario acceso, non coperto: è la cosa da guardare (19/12/2026).
      id: 'e-calendario', tipo: 'guarda', guida: 'calendario-atleta', rotta: '/athletes/esempio',
      titolo: 'Ecco le quattro settimane.',
      testo: 'Sono nel calendario di Marco. E se una seduta va cambiata?',
    },
    {
      // Senza velo: la seduta di Marco si vede mentre si legge.
      id: 'e-cambia', tipo: 'guarda', guida: null, velo: false, rotta: seduta,
      titolo: 'Cambiare una seduta assegnata.',
      testo: 'Con un atleta vero la apri, tocchi Modifica, cambi l\'esercizio e salvi, come un workout qualsiasi.',
    },
    {
      id: 'e-per-chi', tipo: 'guarda', guida: 'per-chi-foglio', rotta: `${seduta}&prova_per_chi=1`,
      titolo: 'Solo per lui, o per tutto il gruppo?',
      testo: 'Se hai assegnato la settimana a un gruppo, dopo il salvataggio scegli tu: così cambi un atleta senza toccare gli altri.',
    },
    {
      id: 'e-fine', tipo: 'guarda', guida: null, velo: false, rotta: '/athletes/esempio',
      titolo: 'Adesso sai programmare.',
      testo: 'I modelli che hai creato restano tuoi. Il primo passo vero: manda il codice a un atleta.',
      bottoni: [{ etichetta: 'Manda il codice a un atleta', azione: 'codice' }, { etichetta: 'Fatto', azione: 'avanti' }],
    },
  ]
}

/**
 * @param {string} _uid
 * @param {{ workoutId?: string|null }} [opzioni]  `workoutId`: il workout salvato nel
 *   capitolo 1, da cui parte la tappa B; null = se ne comincia uno.
 * @returns {Record<'A'|'B'|'C'|'D'|'E', import('../../lib/tutorial').Passo[]>}
 */
export function capitolo2(_uid, { workoutId = null } = {}) {
  return { A: tappaA(), B: tappaB(workoutId), C: tappaC(), D: tappaD(), E: tappaE() }
}
