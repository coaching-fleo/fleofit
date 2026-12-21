// capitolo2.js — il capitolo 2 del tutorial del coach, «Programmare con i
// modelli» (spec 2026-12-19-tutorial-coach §3 e §6). Solo dati, come
// capitolo1.js: le cinque tappe A–E, ognuna coi suoi passi in fila. Il regista
// (Tutorial.jsx) parte dalla tappa salvata e la ricorda entrando nella successiva.
//
// ⚠️ Nessuna pagina si apre da sola (revisione UX del 21/12/2026, il committente
// lo chiama «teletrasporto»): il coach ci arriva toccando la barra, Libreria →
// Modelli → la scheda (`versoModelli`, `versoSettimane`). Chi è già lì ha già fatto
// quei passi, e il regista li fa andare avanti da soli. Le sole `rotta` partono da un
// bottone del fumetto che dice dove porta («Apri il workout», «Apri una seduta di
// Marco»), più `e-fine`, che resta sulla stessa seduta e chiude il foglio di prova.
// Il percorso passo per passo: docs/memoria/tutorial-percorso.md.
//
// · A, dove sono e cosa sono i modelli: la strada fino a Modelli, poi un passo
//   solo per Sezione, Allenamento, Settimana (erano quattro «Guarda» di fila).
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
// · D, assegnare a Marco (fai): ci si arriva da «Assegna ora» della guida; la
//   strada da Modelli serve solo a chi riprende la tappa più tardi. «Per chi» lo mostra anche se nascosto
//   (`tutorialInCorso`, Riproponi.jsx); il mese resta sul dispositivo.
// · E, cambiare una seduta assegnata (solo guarda, spec §6): una seduta di
//   Marco e il foglio «Solo per Marco / Per tutto il gruppo» in prova
//   (`?prova_per_chi=1`, WorkoutDetail.jsx), che non scrive niente.
// · Fine: «Invita un atleta» apre Impostazioni → Codici invito
//   (azione `codice` del regista).
//
// Più nomi in `guida`: vince il primo che si può toccare (useTastoGuida, `trovaTasto`);
// se sono tutti coperti da un foglio, il primo coperto. Quindi si scrivono
// dall'ultimo schermo al primo — builder, foglio, tasto del giorno.
//
// Mai bloccati (20/12/2026), come nel capitolo 1: `ritorno` è il passo che apre
// la schermata del tasto, quando tornando sulla pagina non c'è più (il foglio del
// tipo di blocco, «Da quando» che riparte da «Per chi»); `saltaFinoA` il primo
// passo dopo quelli che dipendono da questo, al più il primo della tappa dopo (il
// regista mette in fila le tappe dalla partenza in poi). Senza un blocco la tappa
// B non ha niente da salvare, senza la guida aperta la C non ha una settimana, e
// senza «Per chi» e il mese la D non ha niente da assegnare.
// Saltare la settimana (C) o l'assegnazione (D) porta a `e-cambia`, non a `d-assegna`
// né a `e-calendario`: senza una settimana salvata «Assegna» non c'è (il coach girava
// a vuoto su un tasto assente, e doveva saltare di nuovo), e senza un mese assegnato
// il calendario di Marco non ha «le quattro settimane» di cui parla (21/12/2026).
// I testi: ogni «fai» nomina il tasto con la parola sullo schermo (sul PC «Nuova
// settimana», sul telefono «Nuovo»), in 90 caratteri. Lo controlla il test.
// I passi che attraversano più schermate (lunedì, mercoledì, venerdì: il tasto del
// giorno, il foglio, il builder) hanno un testo per tasto, `testoPer`: il fumetto
// dice quello del tasto che la guida ha trovato, `testo` resta il ripiego.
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

/** La barra in alto del PC è accesa? (App.jsx mette `desktop` su <html>, come nel capitolo 1.) */
const suDesktop = () => typeof document !== 'undefined' && document.documentElement.classList.contains('desktop')

/**
 * La strada dalla barra a Modelli (revisione UX del 21/12/2026: niente pagine che si
 * aprono da sole). Sul telefono Libreria e poi Modelli; sul PC la barra porta già in
 * Modelli. Chi è già lì (o oltre: `anche`) li ha già fatti, e il passo va avanti da
 * solo: il regista controlla il «fai» entrando (Tutorial.jsx).
 */
function versoModelli(pre, desktop, { titolo, saltaFinoA, anche = () => false }) {
  const salto = saltaFinoA ? { saltaFinoA } : {}
  const libreria = {
    id: `${pre}-libreria`, tipo: 'fai', guida: desktop ? 'nav-modelli' : 'nav-libreria',
    titolo,
    testo: desktop ? 'Tocca Modelli nella barra in alto.' : 'Tocca Libreria nella barra in basso.',
    finito: (e) => e.tipo === 'rotta' && (e.pathname === '/libreria' || e.pathname === '/modelli' || anche(e)),
    ...salto,
  }
  if (desktop) return [libreria]
  return [libreria, {
    id: `${pre}-modelli`, tipo: 'fai', guida: 'libreria-modelli',
    titolo: 'Apri Modelli.',
    testo: 'Tocca Modelli: ci sono sezioni, allenamenti e settimane che salvi.',
    finito: (e) => e.tipo === 'rotta' && (e.pathname === '/modelli' || anche(e)),
    ...salto,
  }]
}

/** In Modelli, la scheda delle settimane. Sul telefono da un elenco si torna indietro con la freccia. */
function versoSettimane(pre, desktop, { titolo, saltaFinoA, anche = () => false }) {
  return {
    id: `${pre}-settimane`, tipo: 'fai',
    guida: desktop ? 'modelli-settimane' : ['modelli-settimane', 'modelli-indietro'],
    titolo,
    testo: 'Tocca Settimane.',
    ...(desktop ? {} : { testoPer: {
      'modelli-settimane': 'Tocca Settimane.',
      'modelli-indietro': 'Tocca la freccia in alto: torni ai tre modelli, poi Settimane.',
    } }),
    finito: (e) => e.tipo === 'rotta' && ((e.pathname === '/modelli' && /[?&]tipo=settimana/.test(e.rotta || '')) || anche(e)),
    saltaFinoA,
  }
}

const suAssegna = (e) => /^\/scheletri\/[^/]+\/riproponi$/.test(e.pathname || '')
// Dentro la guida della settimana: la pagina, o il builder di una sua seduta.
const inGuida = (e) => e.pathname === '/scheletri/nuovo' || (e.pathname === '/create' && /[?&]bozza_scheletro=/.test(e.rotta || ''))

/** Tappa A: dove stanno i modelli, e cosa sono. */
function tappaA(desktop) {
  return [
    {
      // Parte dove si è (la Home di Marco, dal capitolo 1): il coach va in Modelli da sé.
      id: 'a-benvenuto', tipo: 'guarda', guida: null,
      titolo: 'Programmare con i modelli.',
      testo: 'Salvi una settimana tipo e la assegni a Marco. Prima vediamo dove stanno i modelli.',
      bottoni: [{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }],
    },
    ...versoModelli('a', desktop, { titolo: desktop ? 'I tuoi modelli.' : 'Apri la Libreria.' }),
    {
      // Un passo solo per i tre modelli (erano quattro «Guarda» di fila): ognuno si
      // spiega di nuovo quando lo si usa. Senza velo: le tre schede si vedono mentre si legge.
      id: 'a-tre', tipo: 'guarda', guida: null, velo: false,
      titolo: 'Tre modelli, uno dentro l\'altro.',
      testo: 'Sezione: un pezzo di seduta. Allenamento: una seduta intera. Settimana: sette giorni.',
    },
  ]
}

/** Tappa B: salva una sezione e un allenamento. */
function tappaB(workoutId, desktop) {
  // Senza il workout del capitolo 1 (saltato, eliminato, o di un altro) se ne
  // comincia uno: Hyrox e un blocco, come nel capitolo 1. Mai un altro workout vero.
  const primaUnWorkout = workoutId ? [
    {
      // La sola pagina che si apre col bottone: il workout del capitolo 1 non sta
      // su una strada da insegnare, e il bottone dice dove porta.
      id: 'b-riapri', tipo: 'guarda', guida: null,
      titolo: 'Partiamo dal workout di prima.',
      testo: 'Lo riapri per salvarne dei pezzi come modelli. Il workout resta com\'è.',
      bottoni: [{ etichetta: 'Apri il workout', azione: 'avanti' }],
    },
  ] : [
    {
      id: 'b-crea', tipo: 'fai', guida: 'nav-crea',
      titolo: 'Prima, un workout.',
      testo: 'Ce ne serve uno da cui partire: tocca il tasto giallo con il +.',
      finito: rotta('/create'),
      saltaFinoA: 'c-libreria',
    },
    {
      id: 'b-categoria', tipo: 'fai', guida: 'categoria-hyrox',
      titolo: 'Scegli Hyrox.',
      testo: 'Tocca Hyrox.',
      finito: evento('categoria-scelta'),
      saltaFinoA: 'c-libreria',
    },
    {
      id: 'b-aggiungi', tipo: 'fai', guida: 'aggiungi-blocco',
      titolo: 'Aggiungi un blocco.',
      testo: 'Tocca Aggiungi blocco: per esempio, il tuo riscaldamento.',
      finito: foglio('blocco'),
      saltaFinoA: 'c-libreria',
    },
    {
      id: 'b-tipo', tipo: 'fai', guida: ['parametri-blocco', 'tipo-blocco'],
      titolo: 'Scegli il tipo.',
      testo: 'Tocca WarmUp, per esempio, poi regola i tempi e tocca Aggiungi blocco.',
      testoPer: {
        'tipo-blocco': 'Tocca WarmUp, per esempio: il riscaldamento.',
        'parametri-blocco': 'Regola i tempi, se vuoi, poi tocca Aggiungi blocco.',
      },
      finito: evento('blocco-aggiunto'),
      ritorno: 'b-aggiungi', saltaFinoA: 'c-libreria',
    },
  ]
  return [
    ...primaUnWorkout,
    {
      id: 'b-blocco', tipo: 'fai', guida: ['salva-modello', 'salva-sezione'],
      ...(workoutId ? { rotta: `/create?edit=${encodeURIComponent(workoutId)}` } : {}),
      titolo: 'Salva un blocco.',
      testo: 'Tocca il segnalibro su un blocco, dagli un nome che riconosci e tocca Salva.',
      testoPer: {
        'salva-sezione': 'Tocca il segnalibro su un blocco.',
        'salva-modello': 'Il nome è già pronto: cambialo se vuoi, poi tocca Salva.',
      },
      finito: modelloSalvato('sezione'),
      saltaFinoA: 'b-allenamento',
    },
    {
      // Prima l'allenamento, poi la prova del blocco (prova del 21/12/2026): al
      // contrario il blocco inserito finiva anche nell'allenamento salvato, due volte.
      id: 'b-allenamento', tipo: 'fai', guida: ['salva-modello', 'salva-allenamento'],
      titolo: 'Ora salva tutto l\'allenamento.',
      testo: 'Tocca il segnalibro accanto a Salva workout, dagli un nome e tocca Salva.',
      testoPer: {
        'salva-allenamento': 'Tocca il segnalibro accanto a Salva workout.',
        'salva-modello': 'Il nome è già pronto: cambialo se vuoi, poi tocca Salva.',
      },
      finito: modelloSalvato('allenamento'),
      saltaFinoA: 'c-libreria',
    },
    {
      // Il workout non si salva (si esce dalla barra): il blocco inserito è una prova.
      id: 'b-dai-modelli', tipo: 'fai', guida: ['miei-modelli', 'aggiungi-blocco'],
      titolo: 'Ora il blocco lo trovi in ogni workout.',
      testo: 'Prova: tocca Aggiungi blocco, il tuo è sotto Blocchi salvati. Toccalo e lo inserisci.',
      testoPer: {
        'aggiungi-blocco': 'Prova a usarlo: tocca Aggiungi blocco.',
        'miei-modelli': 'Eccolo sotto Blocchi salvati: toccalo e lo inserisci. È solo una prova.',
      },
      finito: evento('modello-inserito'),
    },
    // Dove è finito: il coach ci va dalla barra, come ci andrà da solo domani.
    ...versoModelli('b', desktop, { titolo: 'Ora cerchiamo l\'allenamento nei modelli.' }),
    ...(desktop ? [] : [{
      // Sul PC Modelli si apre già sugli allenamenti.
      id: 'b-allenamenti', tipo: 'fai', guida: 'modelli-allenamenti',
      titolo: 'Apri Allenamenti.',
      testo: 'Tocca Allenamenti: c\'è quello che hai appena salvato.',
      finito: (e) => e.tipo === 'rotta' && e.pathname === '/modelli' && /[?&]tipo=allenamento/.test(e.rotta || ''),
    }]),
    {
      id: 'b-trovato', tipo: 'guarda', guida: 'card-allenamento',
      titolo: 'Eccolo fra i tuoi allenamenti.',
      testo: 'Quando ti serve lo apri e con Assegna lo mandi a chi vuoi, senza rifarlo.',
    },
  ]
}

/** Tappa C: la settimana tipo, una cosa per schermata. */
function tappaC(desktop) {
  return [
    // `anche: inGuida`: chi riprende il tutorial già dentro la guida (21/12/2026) non
    // deve passare dalla Libreria, che lì non c'è: i passi della guida riprendono da soli.
    ...versoModelli('c', desktop, { titolo: 'Ora la settimana tipo.', saltaFinoA: 'e-cambia', anche: inGuida }),
    versoSettimane('c', desktop, { titolo: 'Ora la settimana tipo.', saltaFinoA: 'e-cambia', anche: inGuida }),
    {
      id: 'c-nuova', tipo: 'fai', guida: 'nuova-settimana',
      titolo: 'Creane una nuova.',
      testo: `Tocca ${desktop ? 'Nuova settimana' : 'Nuovo'}: la scrivi una volta, poi la assegni a chi vuoi.`,
      finito: (e) => e.tipo === 'rotta' && inGuida(e),
      saltaFinoA: 'e-cambia',
    },
    {
      id: 'c-nome', tipo: 'fai', libero: true, guida: 'settimana-nome',
      titolo: 'Nome e discipline.',
      testo: 'Chiamala per esempio «Settimana base», scegli Hyrox e Corsa, poi tocca Avanti.',
      finito: passoGuida(2),
      saltaFinoA: 'e-cambia',
    },
    {
      id: 'c-giorni', tipo: 'fai', libero: true, guida: 'settimana-giorni',
      titolo: 'I giorni.',
      testo: 'Scegli lunedì, mercoledì e venerdì, poi tocca Avanti.',
      finito: passoGuida(3),
      saltaFinoA: 'e-cambia',
    },
    {
      // Libero: senza allenamenti salvati (tappa B saltata) il coach torna a
      // «Categorie» e sceglie una disciplina, e il velo non deve chiuderlo dentro.
      id: 'c-lunedi', tipo: 'fai', libero: true,
      // `aggiungi-fase` e `prima-fase` prima di Salva: chi torna a Categorie e sceglie
      // Corsa trova il builder vuoto, e una corsa senza fasi non si salva.
      guida: ['aggiungi-fase', 'prima-fase', 'salva-workout', 'seduta-modello', 'seduta-da-salvato', 'aggiungi-seduta-lunedi'],
      titolo: 'Lunedì, da un allenamento salvato.',
      testo: 'Tocca Aggiungi seduta, scegli quello di prima e salvalo. Se non ne hai, torna a Categorie.',
      testoPer: {
        'aggiungi-seduta-lunedi': 'Tocca Aggiungi seduta sotto lunedì: useremo l\'allenamento che hai salvato prima.',
        'seduta-da-salvato': 'Tocca Da un allenamento salvato: lì trovi quello di prima.',
        // Il primo allenamento salvato, o «Categorie» se non ce ne sono.
        'seduta-modello': 'Tocca l\'allenamento di prima, o Categorie se non c\'è.',
        'prima-fase': 'Tocca Aggiungi la prima fase: una corsa facile basta.',
        'aggiungi-fase': 'Corsa è già scelta: tocca Aggiungi fase.',
        'salva-workout': 'Quando hai finito, tocca Salva workout: torni alla settimana.',
      },
      finito: sedute(0, 1),
    },
    {
      id: 'c-mercoledi', tipo: 'fai', libero: true,
      // Prima la fase, poi Salva: una corsa senza fasi non si salva («Dati mancanti»,
      // trovato nella prova del 21/12/2026). «Nuova fase» copre tutto lo schermo:
      // il suo «Aggiungi fase» ha un testo suo, se no il coach là dentro resta senza guida.
      guida: ['aggiungi-fase', 'prima-fase', 'salva-workout', 'seduta-corsa', 'aggiungi-seduta-mercoledi'],
      titolo: 'Mercoledì, da zero.',
      testo: 'Tocca Aggiungi seduta, poi Corsa: una corsa facile basta. Infine tocca Salva workout.',
      testoPer: {
        'aggiungi-seduta-mercoledi': 'Tocca Aggiungi seduta sotto mercoledì: questa la scrivi da zero.',
        'seduta-corsa': 'Tocca Corsa: una corsa facile basta.',
        'prima-fase': 'Tocca Aggiungi la prima fase: una corsa facile basta.',
        // Niente «durata e passo qui sopra»: il fumetto sta proprio sopra di loro.
        'aggiungi-fase': 'Corsa è già scelta: tocca Aggiungi fase.',
        'salva-workout': 'Quando hai finito, tocca Salva workout: torni alla settimana.',
      },
      finito: sedute(2, 1),
    },
    {
      id: 'c-venerdi', tipo: 'fai', libero: true,
      // «Da un allenamento salvato» e non una disciplina (prova del 21/12/2026): una
      // disciplina apre il builder vuoto, e «Salva workout» acceso su un workout vuoto
      // finisce in «Dati mancanti». `seduta-modello`: dentro «Da un allenamento salvato»
      // il tasto del giorno è coperto dal foglio. `prima-fase`: chi sceglie Corsa lo stesso.
      guida: ['aggiungi-fase', 'prima-fase', 'salva-workout', 'seduta-modello', 'seduta-da-salvato', 'aggiungi-seduta-venerdi'],
      titolo: 'Venerdì, due sedute.',
      testo: 'Tocca Aggiungi seduta, prepara la prima e salvala. Poi tocca di nuovo Aggiungi seduta.',
      testoPer: {
        'aggiungi-seduta-venerdi': 'Tocca Aggiungi seduta sotto venerdì: le sedute sono due, una alla volta.',
        'seduta-da-salvato': 'Tocca Da un allenamento salvato: è il modo più veloce.',
        // Il primo allenamento salvato, o «Categorie» se non ce ne sono.
        'seduta-modello': 'Tocca un allenamento salvato, o Categorie se non ce ne sono.',
        'prima-fase': 'Tocca Aggiungi la prima fase: una corsa facile basta.',
        'aggiungi-fase': 'Corsa è già scelta: tocca Aggiungi fase.',
        // Vale per la prima seduta e per la seconda: il «due» lo dice già Aggiungi seduta.
        'salva-workout': 'Quando hai finito, tocca Salva workout: torni alla settimana.',
      },
      finito: sedute(4, 2),
    },
    {
      id: 'c-da-settimana', tipo: 'guarda', guida: 'da-settimana-salvata',
      titolo: 'Parti da una settimana salvata.',
      testo: 'La prossima volta puoi partire da questa, invece che da zero.',
    },
    {
      // «Assegna ora» salva e porta dritti all'assegnazione. Prima era «Lo faccio
      // dopo», che salva e va in Home: da lì la guida riapriva Modelli da sola.
      id: 'c-salva', tipo: 'fai',
      // `seduta-vuota` prima di Avanti (prova del 21/12/2026): una seduta lasciata a
      // metà (uscendo dal builder senza salvare) ferma Avanti, e il messaggio della
      // guida finiva sotto il fumetto, che continuava a dire «Tocca Avanti».
      guida: ['settimana-assegna', 'seduta-vuota', 'settimana-avanti'],
      titolo: 'Salva la settimana.',
      testo: 'Tocca Avanti, guarda il riepilogo e tocca Assegna ora.',
      testoPer: {
        'seduta-vuota': 'Questa seduta è «Da completare»: toglila con la X, o toccala per finirla.',
        'settimana-avanti': 'Tocca Avanti: vedi il riepilogo della settimana.',
        'settimana-assegna': 'Tutto a posto: tocca Assegna ora. La salvi e la assegni.',
      },
      finito: (e) => e.tipo === 'rotta' && suAssegna(e),
    },
  ]
}

/** Tappa D: assegna la settimana a Marco. */
function tappaD(desktop) {
  // Da «Assegna ora» il coach è già sull'assegnazione: i primi passi valgono subito.
  // Servono a chi riprende la tappa più tardi, da un'altra pagina.
  const gia = { saltaFinoA: 'e-cambia', anche: suAssegna }
  return [
    ...versoModelli('d', desktop, { titolo: 'Riprendiamo la tua settimana.', ...gia }),
    versoSettimane('d', desktop, { titolo: 'Apri le tue settimane.', ...gia }),
    {
      id: 'd-assegna', tipo: 'fai', guida: ['menu-assegna-settimana', 'settimana-menu'],
      titolo: 'Eccola fra le tue settimane.',
      testo: 'Tocca ⋯ accanto alla settimana, poi Assegna.',
      finito: (e) => e.tipo === 'rotta' && suAssegna(e),
      saltaFinoA: 'e-cambia',
    },
    {
      // `bozza-*`: chi torna su Assegna con un mese a metà trova prima la domanda sulla
      // bozza (prova del 21/12/2026: il tutorial la dava per «persa»). Per Marco si
      // continua, e il mese fa passare anche «Da quando»; per un altro atleta si ricomincia.
      id: 'd-per-chi', tipo: 'fai', guida: ['per-chi-avanti', 'per-chi-esempio', 'bozza-continua', 'bozza-ricomincia'],
      titolo: 'Per chi?',
      testo: 'Scegli Marco e tocca Avanti. Con i tuoi atleti puoi scegliere anche un gruppo intero.',
      testoPer: {
        'per-chi-esempio': 'Tocca Marco. Con i tuoi atleti puoi scegliere anche un gruppo intero.',
        'per-chi-avanti': 'Marco è scelto: tocca Avanti.',
        'bozza-continua': 'Il mese per Marco è già pronto: tocca Continua la bozza.',
        'bozza-ricomincia': 'Questa bozza non è per Marco: tocca Ricomincia e scegli lui.',
      },
      finito: (e) => passoRiproponi('daQuando')(e) || passoRiproponi('mese')(e),
      saltaFinoA: 'e-cambia',
    },
    {
      id: 'd-da-quando', tipo: 'fai', guida: 'prepara-mese',
      titolo: 'Da quando, e per quanto.',
      testo: 'Da lunedì prossimo per 4 settimane: è già impostato così. Tocca Prepara il mese.',
      finito: passoRiproponi('mese'),
      ritorno: 'd-per-chi', saltaFinoA: 'e-cambia',
    },
    // «Già in calendario» PRIMA dello spostamento (prova del 21/12/2026): dopo, il
    // primo «Già in calendario» era quello del lunedì appena svuotato, e «il nuovo si
    // aggiunge» indicava un giorno senza seduta nuova.
    {
      id: 'd-gia', tipo: 'guarda', guida: 'gia-in-calendario',
      titolo: 'Già in calendario.',
      testo: 'Quel giorno Marco ha già un allenamento: il nuovo si aggiunge, non lo sostituisce.',
    },
    {
      id: 'd-sposta', tipo: 'fai', guida: ['sposta-giorni', 'sposta-giorno', 'seduta-menu'],
      titolo: 'Sistema il mese, prima di assegnarlo.',
      testo: 'Tocca ⋯ su una seduta, poi Sposta in un altro giorno e scegli il giorno nuovo.',
      testoPer: {
        'seduta-menu': 'Per esempio lunedì su martedì: tocca ⋯ sulla seduta.',
        'sposta-giorno': 'Tocca Sposta in un altro giorno.',
        'sposta-giorni': 'Scegli il giorno nuovo: la seduta si sposta lì.',
      },
      finito: evento('seduta-spostata'),
    },
    {
      // La seduta nel giorno nuovo (prova del 21/12/2026): dopo lo spostamento si
      // scendeva dritti ad «Assegna», e il giorno nuovo restava fuori vista.
      id: 'd-spostata', tipo: 'guarda', guida: 'seduta-spostata',
      titolo: 'Eccola nel giorno nuovo.',
      testo: 'Cambia solo il mese di Marco: la settimana tipo resta com\'era.',
    },
    {
      id: 'd-conferma', tipo: 'fai', guida: 'assegna-mese',
      titolo: 'Ora assegnalo.',
      testo: 'Tocca Assegna. Con Marco è solo una prova: resta tutto su questo dispositivo.',
      finito: evento('assegnato'),
      saltaFinoA: 'e-cambia',
    },
  ]
}

/** Tappa E: cambiare una seduta assegnata. Solo da guardare (spec §6). */
function tappaE() {
  const seduta = `/workout/${SEDUTA_PER_CHI}?athlete_id=esempio`
  return [
    {
      // Assegnato a Marco, Riproponi apre già la sua pagina: questi due valgono subito.
      // Servono a chi riprende la tappa da un'altra pagina.
      id: 'e-atleti', tipo: 'fai', guida: 'nav-atleti',
      titolo: 'Andiamo da Marco.',
      testo: 'Tocca Atleti.',
      finito: (e) => e.tipo === 'rotta' && (e.pathname === '/athletes' || e.pathname === '/athletes/esempio'),
    },
    {
      id: 'e-marco', tipo: 'fai', guida: 'atleta-esempio',
      titolo: 'Apri Marco.',
      testo: 'Tocca il suo nome.',
      finito: rotta('/athletes/esempio'),
    },
    {
      // Il calendario acceso, non coperto: è la cosa da guardare (19/12/2026).
      id: 'e-calendario', tipo: 'guarda', guida: 'calendario-atleta',
      titolo: 'Ecco le sue settimane.',
      testo: 'Quello che assegni finisce nel calendario di Marco, giorno per giorno.',
    },
    {
      // Il bottone dice dove porta: la seduta si apre perché il coach lo chiede.
      id: 'e-cambia', tipo: 'guarda', guida: null,
      titolo: 'E se una seduta va cambiata?',
      testo: 'La apri, tocchi Modifica e la cambi come un workout qualsiasi.',
      bottoni: [{ etichetta: 'Apri una seduta di Marco', azione: 'avanti' }],
    },
    {
      id: 'e-per-chi', tipo: 'guarda', guida: 'per-chi-foglio', rotta: `${seduta}&prova_per_chi=1`,
      titolo: 'Solo per lui, o per tutto il gruppo?',
      testo: 'Con una settimana assegnata a un gruppo, salvando scegli tu: un atleta solo o tutti.',
    },
    {
      // Resta sulla stessa seduta di Marco (niente salto indietro alla sua pagina):
      // si toglie solo `prova_per_chi`, che chiude il foglio di prova sotto la fine.
      id: 'e-fine', tipo: 'guarda', guida: null, rotta: seduta,
      titolo: 'Adesso sai programmare.',
      testo: 'Ora tocca agli atleti veri: invia il tuo codice invito e si iscrivono da soli.',
      bottoni: [{ etichetta: 'Invita un atleta', azione: 'codice' }, { etichetta: 'Fatto', azione: 'avanti' }],
    },
  ]
}

/**
 * @param {string} _uid
 * @param {{ workoutId?: string|null, desktop?: boolean }} [opzioni]  `workoutId`: il workout
 *   salvato nel capitolo 1, da cui parte la tappa B; null = se ne comincia uno. `desktop`: la
 *   barra del PC (cambia solo il nome di un tasto nel testo); senza, la classe su <html>.
 * @returns {Record<'A'|'B'|'C'|'D'|'E', import('../../lib/tutorial').Passo[]>}
 */
export function capitolo2(_uid, { workoutId = null, desktop = suDesktop() } = {}) {
  return { A: tappaA(desktop), B: tappaB(workoutId, desktop), C: tappaC(desktop), D: tappaD(desktop), E: tappaE() }
}
