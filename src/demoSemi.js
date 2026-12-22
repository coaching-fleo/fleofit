// I dati dell'ambiente di prova (src/supabaseDemo.js).
//
// 🔴 I tre elenchi sono FUNZIONI, non array, e non è uno stile: come costanti
// venivano costruiti a livello di modulo chiamando `A()`, `W()` e `AW()`, e
// Rollup non può dimostrare che una chiamata sia pura — quindi li teneva, e
// **gli atleti finti finivano nel bundle spedito ad Apple**. Verificato il
// 09/09/2026 sull'`.ipa` in preparazione: `Sara Villa`, `Andrea Conti` e i
// titoli dei workout di prova erano lì dentro, mentre `invitation_codes` e
// `personal_records` — scritti come letterali puri — erano già stati buttati.
// È la stessa metà di verità del controllo documentato in §9-quinvicies, che
// cerca «AMBIENTE DI PROVA» e quindi vedeva solo `supabaseDemo.js`.
// Dentro una funzione non resta nessuna chiamata a livello di modulo, e
// l'albero intero sparisce quando `semi` non ha chiamanti.
//
// ⚠️ Le date sono RELATIVE a oggi, non fisse: un seme con date scritte a mano
// invecchia, e dopo una settimana «questa settimana» è vuota e metà delle
// schermate non ha più niente da mostrare.
//
// Ogni atleta è costruito per far scattare un ramo diverso del modello del
// carico (CLAUDE.md §9-quatervicies). Il commento accanto al nome dice quale:
// se un giorno un ramo smette di comparire, si parte da lì.

import {
  VERSIONE as VERSIONE_ESTRAZIONE, impronta, testoPulito, eserciziDelWorkout, validaEstrazione,
} from '../supabase/functions/estrai-note/regole.ts'

// Le schede (caratteristiche) e le foto locali dei modelli: servono solo alla demo.
import schedeScarpe from '../tools/scarpe/schede.json'
// Le due corse di Sara viste dall'orologio («Vedi la corsa», recap): parziali, giri,
// serie, forma e programma. JSON statico, mai scritto a mano: lo produce `compattaCorsa`
// su campioni INVENTATI (src/lib/__tests__/demoCorsa.genera.js), e demoCorsa.test.js
// controlla che coincida. ⚠️ Niente import da supabase/functions qui per la corsa:
// porterebbe codice del server nel bundle.
import demoCorsa from './demoCorsa.json'
import { centroSemi, righeLezioniDemo } from './demoCentro'
import { oggiRoma } from './lib/centro'
import { challengeSemi } from './demoChallenge'
// Le foto stanno in tools/scarpe/foto e la demo gira solo sul server di sviluppo (`npm run demo`),
// che serve i file della radice così come sono: l'URL è scritto a mano. ⚠️ Niente
// `import.meta.glob`/`new URL` verso le PNG: Vite le copierebbe in dist/assets anche nella
// build vera (il modulo demo si pota, gli asset no). Sono le sole tre che esistono.
const FOTO_SCARPE = ['saucony-endorphin-speed-4', 'puma-deviate-nitro-3', 'on-cloudmonster-2']

export const VERSIONE_SEME = 51   // 51: corse facili e corse dure per i cinque atleti dell'analisi, prima erano tutte uguali (22/12/2026); 50: le corse di Marco e Giulia più credibili, uno in carico e una troppo (22/12/2026); 49: l'interruttore analisi_corsa acceso, la sezione corsa del Report (22/12/2026); 48: corse libere di Sara fuori dai giorni delle lezioni del centro (21/12/2026); 47: le corse per l'analisi della corsa, sette atleti su 60 settimane (21/12/2026); 46: scheletri e prova recap e regole, uniti (18/12/2026); 45: prova recap e regole; 44: gli scheletri, due settimane tipo del coach (16/12/2026); 43: gli allenamenti tipo, uno per categoria (16/12/2026); 42: l'interruttore centro sempre spento, come in produzione (14/12/2026); 41: l'orario guidato del centro (avvio fatto, centro_chiusure vuota, classi non singole) (11/12/2026); 40: il WOD delle 10:00 con otto prenotati, Luca e Giulia iscritti al centro (11/12/2026); 39: lo storico delle lezioni del centro, cinque settimane (11/12/2026); 38: demo@fleofit.it coach, admin@pushfit.it admin (10/12/2026); 37: registrazione aperta (coach non abilitato, atleta libero, interruttore acceso); 36: l'interruttore prepara_workout acceso; 35: un invito del centro in attesa (piano 4); 34: l'atleta del centro (Elisa solo centro, Sara anche); 33: il Centro (CrossFit Demo, l'utente della demo è titolare); 32: apple_giornate (il recupero Apple Watch di Giulia); 31: i dettagli della corsa Apple Watch di Sara; 30: apple_attivita (Apple Watch); 29: i dettagli della corsa Garmin (ga-1, ga-2) e garmin_invii; 28: una foto per ognuno (af-…, coach-demo); 27: 50 atleti in più (af-01…af-50); 25: gruppi_atleti (24: pdf_coach, il template del PDF; 23: i ritratti degli atleti)

const COACH = '0118e43f-8791-4fd6-8032-bee028334c99'

const giorno = (scarto) => {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + scarto)
  return d.toISOString().slice(0, 10)
}

/** Lo scarto in giorni dal lunedì di questa settimana (lunedì = 0). */
const lunedi = () => {
  const d = new Date()
  const g = (d.getDay() + 6) % 7
  return -g
}
/** Giorno `n` (0=lun) della settimana spostata di `settimane`. */
const nellaSettimana = (settimane, n) => giorno(lunedi() + settimane * 7 + n)

// ── il vocabolario dei workout ──────────────────────────────────────────────

const emom = (minuti, intensita) => ({
  category: 'Hyrox', intensity: String(intensita),
  blocks: [
    { id: 1.1, type: 'WarmUp', params: { duration: '6:00' }, exercises: [] },
    { id: 1.2, type: 'EMOM', params: { interval: '1:00', rounds: String(minuti) },
      exercises: [
        { id: 2.1, name: 'Wall Balls', reps: '20', kg: '9', intensity: String(intensita) },
        { id: 2.2, name: 'Burpees Broad Jump', reps: '10', intensity: String(intensita) },
      ] },
  ],
})

const hyroxCompleto = (intensita) => ({
  category: 'Hyrox', intensity: String(intensita),
  blocks: [
    { id: 3.1, type: 'WarmUp', params: { duration: '8:00' }, exercises: [] },
    { id: 3.2, type: 'Cash In', params: { rounds: '1' }, exercises: [
      { id: 4.1, name: 'SkiErg', meters: '1000m', intensity: String(intensita - 1) },
      { id: 4.2, name: 'Sled Push', meters: '50m', kg: '125', intensity: String(intensita) },
    ] },
    { id: 3.3, type: 'For Time', params: { rounds: '3' }, exercises: [
      { id: 5.1, name: 'Wall Balls', reps: '25', kg: '9', intensity: String(intensita) },
      { id: 5.2, name: 'Farmers Carry', meters: '100m', kg: '24', intensity: String(intensita) },
      { id: 5.3, name: 'Rowing', meters: '500m', intensity: String(intensita) },
    ] },
  ],
})

const corsa = (intensita) => ({
  category: 'Running', intensity: String(intensita),
  steps: [
    { id: 6.1, type: 'warmup', duration: '10 min', pace: 'Z1', intensity: '3' },
    { id: 6.2, type: 'repeat', rounds: '6', runDuration: '800m', runPace: '4:00 /km',
      runIntensity: String(intensita), recDuration: '2 min', recPace: 'Camminata', recIntensity: '2' },
    { id: 6.3, type: 'cooldown', duration: '8 min', pace: 'Z1', intensity: '2' },
  ],
})

// Una scheda Gym (13/10/2026): due gruppi, la forma di CLAUDE.md §5.
const gym = (intensita) => ({
  category: 'Gym', intensity: String(intensita),
  gym: [
    { id: 7.1, fase: 'principale', serie: '4', recupero: '2:00', note: '', esercizi: [
      { id: 7.2, name: 'Squat con bilanciere', reps: '6', kg: '80 kg', rir: '2', cadenza: '', notes: '' },
    ] },
    { id: 7.3, fase: 'principale', serie: '3', recupero: '1:30', note: '', esercizi: [
      { id: 7.4, name: 'Panca piana con bilanciere', reps: '8', kg: '60 kg', rir: '2', cadenza: '', notes: '' },
      { id: 7.5, name: 'Trazioni alla sbarra', reps: 'Max', kg: '', rir: '1', cadenza: '', notes: '' },
    ] },
  ],
})

const W = (id, title, giorniFa, sections) => ({
  id, title, date: giorno(-giorniFa), sections, coach_notes: '',
  created_at: new Date(Date.now() - giorniFa * 86400000).toISOString(),
})

const workouts = () => [
  W('w-scarico', 'Scarico rigenerante', 1, emom(15, 3)),
  W('w-leggero', 'Hyrox leggero · richiamo', 3, emom(20, 4)),
  W('w-medio', 'Hyrox medio · soglia', 5, emom(30, 6)),
  W('w-forte', 'Hyrox forte · EMOM 40', 8, emom(40, 8)),
  W('w-lungo', 'Hyrox lungo · endurance', 11, emom(50, 8)),
  W('w-massimale', 'Hyrox massimale · test', 2, emom(60, 9)),
  W('w-completo', 'Hyrox completo · simulazione gara', 6, hyroxCompleto(9)),
  W('w-completo2', 'Hyrox completo · sled e carry', 14, hyroxCompleto(7)),
  W('w-corsa', 'Ripetute 6×800', 4, corsa(8)),
  W('w-corsa2', 'Fondo lento 12 km', 9, corsa(5)),
  W('w-libero', 'Allenamento libero · mobilità', 7, { category: 'Custom', isAutonomous: true }),
  W('w-gym', 'Forza · gambe e spinta', 2, gym(7)),
  W('w-gara-mezza', 'Mezza maratona di Firenze', -46, { category: 'Event', isEvent: true, isAutonomous: true }),
  W('w-gara', 'Hyrox Milano', -30, { category: 'Event', isEvent: true, isAutonomous: true }),
  // Una gara HYROX già corsa e senza tempo: la Home di Sara chiede «com'è
  // andata?» e la scheda trova il tempo finto di `risultatoFinto` (supabaseDemo.js).
  W('w-gara-torino', 'HYROX Turin', 3, {
    category: 'Event', isEvent: true, isAutonomous: true,
    hyrox: { id: 'd9', codice: 'TRN', url: 'https://hyrox.com/find-my-race/', dal: giorno(-3), al: giorno(-3), citta: 'Turin', paese: 'IT', immagine: '' },
  }),
]

// ── gli atleti ──────────────────────────────────────────────────────────────

// I ritratti stanno in tools/demo-foto, come le foto delle scarpe: li serve solo il server di
// sviluppo e non finiscono nell'app. Dal 18/11/2026 sono foto Unsplash a licenza libera
// (fonti in tools/demo-foto/fonti.txt), per gli screenshot dell'App Store; i disegni .svg
// di prima restano lì (python3 tools/demo-foto/genera.py).
const RITRATTI = ['at-marco', 'at-luca', 'at-giulia', 'at-andrea', 'at-sara', 'at-paolo',
  'at-chiara', 'at-elena', 'at-davide', 'at-sofia']
// Dal 25/11/2026 hanno una foto anche i 50 atleti in più (af-…) e il «Coach Demo»: ognuno la
// sua, mai la stessa due volte (fonti.txt, controllato da demoRitratti.test.js).
const ritratto = (id) => (id === COACH ? '/tools/demo-foto/coach-federico.jpg'
  : id === 'at-elisa' ? '/tools/demo-foto/af-49.jpg'
  : RITRATTI.includes(id) || id === 'coach-demo' || /^af-\d{2}$/.test(id) ? `/tools/demo-foto/${id}.jpg` : null)

// ── 50 atleti in più (25/11/2026) ───────────────────────────────────────────
// Per provare le liste lunghe (il calendario della Home che scorre, «Mostra tutti»
// oltre 20, la rubrica). Id `af-…` e non `at-…`: fuori dai test degli scenari scritti
// a mano. Nomi e programma sono fissi, non a caso, così la demo è uguale a ogni azzeramento.
const NOMI_IN_PIU = ['Alessio', 'Beatrice', 'Carlo', 'Denise', 'Emanuele', 'Federica', 'Gabriele',
  'Ilaria', 'Jacopo', 'Laura', 'Matteo', 'Noemi', 'Omar', 'Paola', 'Riccardo', 'Silvia', 'Tommaso',
  'Valentina', 'Walter', 'Alice', 'Bruno', 'Camilla', 'Diego', 'Erica', 'Filippo']
const COGNOMI_IN_PIU = ['Galli', 'Lombardi', 'Marino', 'Costa', 'Gallo', 'Fontana', 'Barbieri',
  'Santoro', 'Rinaldi', 'Caruso', 'Mancini', 'Colombo', 'Testa', 'Serra', 'Vitale', 'Pellegrini',
  'Cattaneo', 'Martini', 'Leone', 'Longo', 'Gentile', 'Bellini', 'Farina', 'Ruggiero', 'Bianco']
// 🔴 Funzione, non costante (15/12/2026): come costante era un `Array.from`
// a livello di modulo, che il bundler non può buttare, e i 50 nomi finti
// finivano nel sito e nell'app per gli Store (+3,7 KB all'avvio). Vedi la nota
// in testa al file.
const atletiInPiu = () => Array.from({ length: 50 }, (_, i) => [
  `af-${String(i + 1).padStart(2, '0')}`,
  NOMI_IN_PIU[i % NOMI_IN_PIU.length],
  COGNOMI_IN_PIU[(i * 7 + Math.floor(i / NOMI_IN_PIU.length) * 3) % COGNOMI_IN_PIU.length],
// La foto di af-49 è passata a Elisa Conti (l'atleta solo centro, 05/12/2026): una foto
// non si ripete (demoRitratti.test.js), e una nuova andava scaricata.
]).filter(([id]) => id !== 'af-49')
// Sei settimane tipo; ogni quarto atleta ha un buco nei prossimi giorni (da programmare).
const SETTIMANE_TIPO = [
  ['w-leggero', 'w-corsa2', 'w-medio', null, 'w-gym', 'w-completo2', null],
  ['w-forte', 'w-corsa', 'w-gym', 'w-completo', null, 'w-lungo', null],
  ['w-medio', null, 'w-corsa2', 'w-medio', 'w-gym', null, 'w-corsa2'],
  ['w-corsa', 'w-gym', null, 'w-corsa2', 'w-medio', null, 'w-libero'],
  [null, 'w-medio', 'w-gym', null, 'w-corsa', 'w-leggero', null],
  ['w-lungo', 'w-gym', 'w-corsa2', null, 'w-medio', 'w-libero', null],
]
const pianoInPiu = () => Object.fromEntries(atletiInPiu().map(([id], i) => {
  const piano = [...SETTIMANE_TIPO[i % SETTIMANE_TIPO.length]]
  if (i % 4 === 0) { piano[(i + 1) % 7] = null; piano[(i + 2) % 7] = null }
  return [id, piano]
}))

const A = (id, name, surname, extra = {}) => ({
  id, name, surname, birth_date: '1995-04-12', weight: '74', height: '178',
  photo_url: ritratto(id), notes: '', instagram_url: null, strava_url: null, deleted_at: null,
  ...extra,
})

const atleti = () => [
  A(COACH, 'Federico', 'Leo'),                               // il coach, nascosto dalla rubrica
  A('coach-nuovo', 'Nuovo', 'Coach', { photo_url: null }),                        // il coach iscritto da solo, non ancora abilitato all'IA (registrazione aperta)
  A('at-libero', 'Lia', 'Libera', { photo_url: null }),                           // l'atleta iscritta da sola: nessun coach, nessun codice, nessun centro
  A('coach-demo', 'Coach', 'Demo'),                          // il coach finto (VITE_DEMO_RUOLO=coach): fuori dalle rubriche, ma ProtectedRoute vuole la riga
  A('at-marco', 'Marco', 'Rossi'),                           // → salto di carico su un workout pesante
  A('at-luca', 'Luca', 'Bianchi'),                           // → seduta dura il giorno prima/dopo
  A('at-giulia', 'Giulia', 'Neri'),                          // → bias: segna 8 dove il coach prevede 6
  A('at-andrea', 'Andrea', 'Conti'),                         // → aderenza bassa
  A('at-sara', 'Sara', 'Villa'),                             // → ha già un allenamento oggi
  A('at-paolo', 'Paolo', 'Ferri'),                           // → storico insufficiente
  A('at-chiara', 'Chiara', 'Fabbri',
    { notes: `[PAUSA: ${giorno(-13)}]\nCi risentiamo dopo le vacanze` }), // → in pausa
  A('at-elena', 'Elena', 'Moretti'),                         // → nessun avviso (il silenzio)
  A('at-davide', 'Davide', 'Ricci'),                         // → rientro dopo 9 giorni
  A('at-sofia', 'Sofia', 'Greco'),                           // → atleta nuova, nessuna seduta
  A('at-elisa', 'Elisa', 'Conti'),                           // → solo centro (CrossFit Demo), nessun coach personal
  A('at-test', 'Tommaso', 'Prova', { photo_url: null, notes: '[TEST]\n' }), // → atleta test (chip «Test», fuori dai numeri)
  ...atletiInPiu().map(([id, nome, cognome]) => A(id, nome, cognome)),
]

// ── le assegnazioni ─────────────────────────────────────────────────────────

let seq = 0
const AW = (athlete_id, workout_id, completed_date, stato, rpe, testo) => ({
  id: `aw-${++seq}`, athlete_id, workout_id, completed_date,
  status: stato,
  notes: stato === 'completed' && rpe != null
    ? `[RPE: ${rpe}/10]\n${testo || ''}`
    : (testo || ''),
  voice_note_url: null,
})

/** Tre sedute a settimana, per le quattro settimane prima di questa. */
const regolare = (atleta, workout, rpe, quante = 3, settimane = [-4, -3, -2, -1]) => {
  const fuori = []
  const giorni = [0, 2, 4].slice(0, quante)
  for (const s of settimane) for (const g of giorni)
    fuori.push(AW(atleta, workout, nellaSettimana(s, g), 'completed', rpe))
  return fuori
}

// ── Le note che diventano dati («Dalle note», 09/10/2026) ───────────────────
// Qui non c'è un'IA: le «risposte» sono scritte a mano (PROPOSTE_DEMO) e poi
// passano da `validaEstrazione`, la stessa regola del server. Così la demo non
// mostra niente che la funzione vera scarterebbe, e un test lo verifica
// (src/__tests__/demoNoteEstratte.test.js).
const ELENA_1 = 'Wall balls da 9kg chiuse in 0:58 ogni minuto, bella seduta'
const ELENA_2 = 'Wall balls in 0:54, meglio di due settimane fa'
const ELENA_3 = 'Wall balls in 0:50! Burpees broad jump ridotti a 8 per il fiato'
const GIULIA_1 = 'Troppo dura, saltati gli ultimi burpees broad jump'
const GIULIA_2 = 'Giusta oggi, tutto fatto'
const GIULIA_3 = 'Burpees broad jump saltati di nuovo, settimana pesante al lavoro'
const LUCA_1 = 'Stanco morto, ma chiusa'
const LUCA_2 = 'Motivazione alta oggi'
const LUCA_3 = 'Gambe a pezzi dopo il viaggio di ieri'

export const PROPOSTE_DEMO = {
  [ELENA_1]: {
    risultati: [
      { esercizio: 'Wall Balls', misura: 'tempo', grezzo: '0:58', citazione: 'Wall balls da 9kg chiuse in 0:58' },
      { esercizio: 'Wall Balls', misura: 'kg', grezzo: '9kg', citazione: 'Wall balls da 9kg' },
    ],
    sensazioni: { seduta: { difficolta: 'giusta', citazioni: ['bella seduta'] } },
  },
  [ELENA_2]: { risultati: [{ esercizio: 'Wall Balls', misura: 'tempo', grezzo: '0:54', citazione: 'Wall balls in 0:54' }] },
  [ELENA_3]: {
    risultati: [{ esercizio: 'Wall Balls', misura: 'tempo', grezzo: '0:50', citazione: 'Wall balls in 0:50' }],
    sensazioni: { modifiche: [{ tipo: 'ridotto', esercizio: 'Burpees Broad Jump', citazione: 'Burpees broad jump ridotti a 8' }] },
  },
  [GIULIA_1]: {
    sensazioni: { seduta: { difficolta: 'troppo_dura', citazioni: ['Troppo dura'] },
      modifiche: [{ tipo: 'saltato', esercizio: 'Burpees Broad Jump', citazione: 'saltati gli ultimi burpees broad jump' }] },
  },
  [GIULIA_2]: { sensazioni: { seduta: { difficolta: 'giusta', citazioni: ['Giusta oggi'] } } },
  [GIULIA_3]: {
    stato: [{ fattore: 'lavoro', segno: -1, citazione: 'settimana pesante al lavoro' }],
    sensazioni: { modifiche: [{ tipo: 'saltato', esercizio: 'Burpees Broad Jump', citazione: 'Burpees broad jump saltati di nuovo' }] },
  },
  'Più dura di quanto sembrava': { sensazioni: { seduta: { difficolta: 'troppo_dura', citazioni: ['Più dura di quanto sembrava'] } } },
  [LUCA_1]: { stato: [{ fattore: 'stanchezza', segno: -1, citazione: 'Stanco morto' }] },
  [LUCA_2]: { stato: [{ fattore: 'motivazione', segno: 1, citazione: 'Motivazione alta' }] },
  [LUCA_3]: { stato: [
    { fattore: 'stanchezza', segno: -1, citazione: 'Gambe a pezzi' },
    { fattore: 'viaggio', segno: -1, citazione: 'dopo il viaggio di ieri' },
  ] },
  // Un giudizio su UN pezzo, non sulla seduta (sensazioni su due livelli, VERSIONE 3).
  'Sled pesantissimo': { sensazioni: { parti: [{ parte: 'sled', difficolta: 'troppo_dura', citazione: 'Sled pesantissimo' }] } },
  // Note che non dicono niente da estrarre: diventano estratti VUOTI, come
  // farebbe la funzione, e la copertura le conta come analizzate.
  'Tutto liscio': {},
  'Bene il ritmo': {},
  'Poi mi sono fermato': {},
}

/** Aggiunge un testo alla nota della seduta `indice` di una serie `regolare`. */
const conNote = (lista, testi) => {
  for (const [indice, testo] of Object.entries(testi)) lista[indice] = { ...lista[indice], notes: lista[indice].notes + testo }
  return lista
}

/** Gli estratti di tutte le note scritte, come li salverebbe `estrai-note`. */
const noteEstratte = (aws, ws) => aws
  .filter(a => a.status === 'completed' && testoPulito(a.notes))
  .map(a => {
    const testo = testoPulito(a.notes)
    const w = ws.find(x => x.id === (a.workout_lezione || a.workout_id))
    return {
      athlete_workout_id: a.id, athlete_id: a.athlete_id, data: a.completed_date,
      impronta: impronta(testo), versione: VERSIONE_ESTRAZIONE,
      estrazione: validaEstrazione(PROPOSTE_DEMO[testo] ?? {}, testo, eserciziDelWorkout(w?.sections)),
      creato_at: new Date().toISOString(),
    }
  })

const assegnazioni = () => conSettimanaPiena([
  // Marco: leggero e costante. Un workout massimale gli fa saltare il carico.
  // I 50 in più: due atleti su tre con due settimane di sedute fatte (gli altri appena arrivati).
  ...atletiInPiu().filter((_, i) => i % 3 !== 2)
    .flatMap(([id], i) => regolare(id, ['w-medio', 'w-corsa2', 'w-gym'][i % 3], 5 + (i % 4), 2, [-2, -1])),
  ...regolare('at-marco', 'w-leggero', 4),
  AW('at-marco', 'w-leggero', nellaSettimana(0, 0), 'completed', 4, 'Tutto liscio'),

  // Luca: pesante e costante, settimana seguita. Ha una seduta dura ieri.
  // Le note di Luca: stanco due volte, una motivato (sezione «Dalle note»).
  ...conNote(regolare('at-luca', 'w-forte', 8), { 3: LUCA_2, 9: LUCA_1 }),
  AW('at-luca', 'w-forte', nellaSettimana(0, 0), 'completed', 8, LUCA_3),
  AW('at-luca', 'w-completo', giorno(-1), 'completed', 8, 'Sled pesantissimo'),

  // Giulia: il coach prevede 6, lei segna 8. È il bias.
  // Le note di Giulia: troppo dura, e i burpees saltati due volte.
  ...conNote(regolare('at-giulia', 'w-medio', 8, 2), { 0: GIULIA_1, 2: GIULIA_2, 4: GIULIA_3 }),
  AW('at-giulia', 'w-medio', nellaSettimana(0, 0), 'completed', 8, 'Più dura di quanto sembrava'),

  // Andrea: due assegnati questa settimana, nessuno chiuso → aderenza bassa.
  // ⚠️ La seduta di domenica scorsa serve a NON farlo risultare «fermo»: il
  // rientro precede l'aderenza nell'ordine degli avvisi, e senza di essa la
  // riga direbbe un'altra cosa.
  ...regolare('at-andrea', 'w-medio', 6, 2),
  AW('at-andrea', 'w-medio', nellaSettimana(-1, 6), 'completed', 6),
  AW('at-andrea', 'w-medio', nellaSettimana(0, 0), 'pending'),
  AW('at-andrea', 'w-medio', nellaSettimana(0, 1), 'pending'),

  // Sara: ha già qualcosa OGGI, e qualcosa DOPO.
  // ⚠️ Il pending fra due giorni serve al recap post-allenamento: è l'unico
  // atleta su cui si vede la scheda «il prossimo» nella forma «assegnato».
  // Senza, chiudendo l'allenamento di oggi il recap cadrebbe sempre sul
  // ripiego «lo decidi tu», e quel ramo non sarebbe mai provato.
  ...regolare('at-sara', 'w-forte', 8),
  AW('at-sara', 'w-forte', nellaSettimana(0, 0), 'completed', 8),
  AW('at-sara', 'w-corsa', giorno(0), 'pending'),
  // Team: la sfida aperta (ts-3) è oggi, da fare per Sara e già fatta da Luca,
  // così in `demo:atleta` si prova il risultato dal foglio RPE.
  AW('at-sara', 'w-scarico', giorno(0), 'pending'),
  AW('at-luca', 'w-scarico', giorno(0), 'completed', 6),
  // Una corsa di ieri, già chiusa: l'attività Garmin di `attivitaGarmin` le si abbina.
  AW('at-sara', 'w-corsa', giorno(-1), 'completed', null),
  AW('at-sara', 'w-medio', giorno(2), 'pending'),
  // Corse chiuse nelle settimane scorse (martedì e giovedì, giorni liberi dello
  // storico regolare): servono alle scarpe, che sommano i km degli allenamenti.
  AW('at-sara', 'w-corsa2', nellaSettimana(-4, 1), 'completed', 5),
  AW('at-sara', 'w-corsa', nellaSettimana(-3, 1), 'completed', 7),
  AW('at-sara', 'w-corsa2', nellaSettimana(-2, 1), 'completed', 5),
  AW('at-sara', 'w-corsa', nellaSettimana(-2, 3), 'completed', 7),
  AW('at-sara', 'w-corsa2', nellaSettimana(-1, 1), 'completed', 5),
  AW('at-sara', 'w-gara-torino', giorno(-3), 'pending'),

  // Paolo: due sole sedute, tutte nella stessa settimana.
  AW('at-paolo', 'w-medio', giorno(-4), 'completed', 7),
  AW('at-paolo', 'w-medio', giorno(-3), 'completed', 7, 'Bene il ritmo'),

  // Chiara: in pausa, con lo storico di prima.
  ...regolare('at-chiara', 'w-leggero', 5, 2, [-4, -3]),

  // Elena: tutto in ordine. Non deve comparire nessun avviso.
  // Le note di Elena: tre tempi sulle wall balls, sempre meglio.
  ...conNote(regolare('at-elena', 'w-lungo', 8), { 0: ELENA_1, 6: ELENA_2 }),
  AW('at-elena', 'w-lungo', nellaSettimana(0, 0), 'completed', 8, ELENA_3),

  // Davide: fermo da nove giorni.
  ...regolare('at-davide', 'w-forte', 7, 3, [-4, -3]),
  AW('at-davide', 'w-forte', giorno(-9), 'completed', 7, 'Poi mi sono fermato'),
  AW('at-davide', 'w-medio', giorno(-2), 'pending'),

  // Sofia: appena arrivata, niente storico. Un assegnato la settimana prossima.
  // ⚠️ E uno OGGI: è l'unico modo di provare il ramo «primo allenamento di
  // sempre» del recap, che è anche quello che un utente nuovo vede per primo.
  AW('at-sofia', 'w-leggero', giorno(0), 'pending'),
  AW('at-sofia', 'w-leggero', nellaSettimana(1, 1), 'pending'),

  // Qualcosa già programmato per la settimana prossima, così «copertura» vive.
  AW('at-marco', 'w-medio', nellaSettimana(1, 1), 'pending'),
  AW('at-luca', 'w-lungo', nellaSettimana(1, 2), 'pending'),

  // La gara in calendario: quattro atleti sulla stessa gara, e una seconda.
  AW('at-marco', 'w-gara', giorno(30), 'pending'),
  AW('at-luca', 'w-gara', giorno(30), 'pending'),
  AW('at-giulia', 'w-gara', giorno(30), 'pending'),
  AW('at-sara', 'w-gara', giorno(30), 'pending'),
  AW('at-andrea', 'w-gara-mezza', giorno(46), 'pending'),

])

/** Aggiunge la settimana piena senza raddoppiare un giorno già assegnato. */
const conSettimanaPiena = (base) => {
  const presi = new Set(base.map(a => `${a.athlete_id}|${a.completed_date}`))
  return [...base, ...settimanaPiena()
    .filter(x => !presi.has(`${x.atleta}|${x.data}`))
    .map(x => AW(x.atleta, x.workout, x.data, 'pending'))]
}

/**
 * La settimana piena (14/10/2026, Home coach): da OGGI ai sei giorni dopo,
 * un programma vero per ogni atleta seguito — così la griglia della Home e del
 * calendario team non è fatta di «+». Solo sedute DA FARE: il passato resta
 * quello scritto sopra, che regge gli scenari delle altre schermate (Davide
 * fermo, Andrea con aderenza bassa, Paolo con poco storico).
 * Il piano è per giorno della settimana (0 = lunedì); `null` è riposo, e un
 * giorno già assegnato sopra non si raddoppia. Chiara è in pausa: niente.
 */
const PIANO = {
  'at-marco': ['w-leggero', 'w-corsa2', 'w-medio', null, 'w-gym', 'w-completo2', null],
  'at-luca': ['w-forte', 'w-corsa', 'w-gym', 'w-completo', null, 'w-lungo', null],
  'at-giulia': ['w-medio', null, 'w-corsa2', 'w-medio', 'w-gym', null, 'w-corsa2'],
  'at-andrea': ['w-medio', 'w-medio', 'w-corsa', null, 'w-corsa2', null, 'w-corsa2'],
  'at-sara': ['w-forte', 'w-corsa', 'w-medio', 'w-gym', null, 'w-completo', null],
  'at-paolo': [null, 'w-medio', null, 'w-gym', null, 'w-leggero', null],
  'at-elena': ['w-lungo', 'w-gym', 'w-corsa2', null, 'w-medio', 'w-libero', null],
  'at-davide': ['w-forte', null, 'w-leggero', 'w-corsa2', null, 'w-gym', null],
  'at-sofia': ['w-leggero', null, 'w-leggero', 'w-libero', null, 'w-corsa2', null],
}
const settimanaPiena = () => {
  const fuori = []
  for (let scarto = 0; scarto < 7; scarto++) {
    const data = giorno(scarto)
    const settimana = (new Date(`${data}T12:00:00`).getDay() + 6) % 7
    for (const [atleta, piano] of Object.entries({ ...PIANO, ...pianoInPiu() })) {
      const workout = piano[settimana]
      if (workout) fuori.push({ atleta, workout, data })
    }
  }
  return fuori
}

// ── il resto ────────────────────────────────────────────────────────────────
// 🔴 Funzioni, non costanti (15/12/2026): con `new Date()` e `giorno()` dentro
// erano chiamate a livello di modulo, e notifiche, codici e record (con «Giulia
// Neri», «Marco Rossi») finivano nel sito e nell'app per gli Store.

const notifications = () => [
  { id: 'n1', user_id: COACH, title: 'Allenamento completato',
    message: 'Giulia Neri ha completato «Hyrox medio · soglia»', route: '/athletes/at-giulia',
    is_read: false, created_at: new Date(Date.now() - 3600000).toISOString() },
  { id: 'n2', user_id: COACH, title: 'Nuova nota',
    message: 'Marco Rossi ha lasciato una nota', route: '/athletes/at-marco',
    is_read: false, created_at: new Date(Date.now() - 7200000).toISOString() },
  { id: 'n3', user_id: COACH, title: 'Allenamento completato',
    message: 'Elena Moretti ha completato «Hyrox lungo · endurance»', route: '/athletes/at-elena',
    is_read: true, created_at: new Date(Date.now() - 86400000).toISOString() },
  { id: 'n4', user_id: 'at-giulia', title: 'Invito in un team',
    message: 'Coach Demo ti invita in «Doppia Hyrox Milano»', route: '/team/invito/t-doppia',
    is_read: false, created_at: new Date(Date.now() - 2 * 86400000).toISOString() },
]

const invitation_codes = () => [
  { id: 'i1', code: 'PUSH-2026-AAA', is_active: true, created_by: COACH,
    used_by: null, used_by_email: null, used_at: null, created_at: new Date().toISOString() },
  { id: 'i2', code: 'PUSH-2026-BBB', is_active: true, created_by: COACH,
    used_by: null, used_by_email: null, used_at: null, created_at: new Date().toISOString() },
  { id: 'i4', code: 'NUOVO001', is_active: true, created_by: 'coach-nuovo',
    used_by: null, used_by_email: null, used_at: null, created_at: new Date().toISOString() },
  { id: 'i5', code: 'COACH001', is_active: true, created_by: COACH,
    used_by: null, used_by_email: null, used_at: null, created_at: new Date().toISOString() },
  { id: 'i3', code: 'PUSH-2026-CCC', is_active: false, created_by: COACH,
    used_by: 'at-sofia', used_by_email: 'sofia@esempio.invalid',
    used_at: giorno(-20), created_at: new Date(Date.now() - 30 * 86400000).toISOString() },
]

const personal_records = () => [
  { id: 'p1', athlete_id: 'at-marco', exercise: '1 km', value: '3:42', date: giorno(-20) },
  { id: 'p2', athlete_id: 'at-marco', exercise: 'Sled Push 50m', value: '38"', date: giorno(-40) },
  { id: 'p3', athlete_id: 'at-luca', exercise: '5 km', value: '19:10', date: giorno(-12) },
]

// «Come stai oggi» (13/10/2026): cinque settimane di risposte, un giorno sì e
// uno no. Luca peggiora (dorme poco, stress che sale) — è il caso che il coach
// deve vedere in Analisi. Sara non ha risposto oggi: in `demo:atleta` la
// domanda compare prima di «Avvia allenamento».
const come_stai = () => {
  const profili = {
    'at-marco': (i) => ({ sonno: 4, energia: 4 + (i % 2), dolori: 3 + (i % 3 === 0 ? 1 : 0), stress: 4 }),
    'at-luca': (i) => ({ sonno: Math.max(1, 4 - Math.floor(i / 5)), energia: Math.max(2, 4 - Math.floor(i / 6)), dolori: 3, stress: Math.max(1, 4 - Math.floor(i / 4)) }),
    'at-giulia': (i) => ({ sonno: 3 + (i % 2), energia: 4, dolori: 2 + (i % 2), stress: 3 }),
    'at-elena': () => ({ sonno: 5, energia: 4, dolori: 4, stress: 5 }),
  }
  const righe = []
  for (const [athlete_id, valori] of Object.entries(profili)) {
    for (let i = 0; i < 18; i++) {
      // i = 0 è la risposta più vecchia: Luca peggiora andando verso oggi.
      righe.push({ id: `cs-${athlete_id}-${i}`, athlete_id, giorno: giorno(-(35 - i * 2)), ...valori(i) })
    }
  }
  // Oggi (14/10/2026, Home coach): Sara arriva alle ripetute dopo una notte
  // pessima — è il riquadro rosso di «Oggi» — e Sofia sta bene.
  righe.push({ id: 'cs-oggi-sara', athlete_id: 'at-sara', giorno: giorno(0), sonno: 1, energia: 2, dolori: 3, stress: 3 })
  righe.push({ id: 'cs-oggi-sofia', athlete_id: 'at-sofia', giorno: giorno(0), sonno: 4, energia: 4, dolori: 5, stress: 4 })
  // Settimana piena: quasi tutti rispondono. Giulia ha dormito poco ma oggi ha
  // un allenamento leggero — è l'avviso arancione, non il riquadro rosso.
  righe.push({ id: 'cs-oggi-marco', athlete_id: 'at-marco', giorno: giorno(0), sonno: 4, energia: 5, dolori: 4, stress: 4 })
  righe.push({ id: 'cs-oggi-luca', athlete_id: 'at-luca', giorno: giorno(0), sonno: 3, energia: 3, dolori: 3, stress: 3 })
  righe.push({ id: 'cs-oggi-giulia', athlete_id: 'at-giulia', giorno: giorno(0), sonno: 2, energia: 3, dolori: 4, stress: 3 })
  righe.push({ id: 'cs-oggi-elena', athlete_id: 'at-elena', giorno: giorno(0), sonno: 5, energia: 5, dolori: 4, stress: 5 })
  righe.push({ id: 'cs-oggi-paolo', athlete_id: 'at-paolo', giorno: giorno(0), sonno: 4, energia: 4, dolori: 4, stress: 3 })
  return righe
}

// «Dal coach» (15/10/2026): quattro messaggi con date relative a oggi. L'utente
// demo risulta iscritto 20 giorni fa (`created_at` in supabaseDemo.js): l'avviso
// di 30 giorni fa è PRECEDENTE all'iscrizione e non fissato, quindi la bacheca
// dell'atleta lo nasconde (il fissato resta visibile a tutti).
const fa = (giorni, ore = 0) => new Date(Date.now() - (giorni * 24 + ore) * 3600000).toISOString()
const messaggi_coach = () => [
  { id: 'mc-1', testo: 'Benvenuti nella bacheca «Dal coach»: qui trovate gli avvisi per tutti. Le gare del mese sono in calendario, controllate sempre l\'orario di ritrovo.', fissato: true, autore: COACH, creato_at: fa(28), modificato_at: null },
  { id: 'mc-2', testo: 'Avviso di una volta: la palestra resta chiusa per lavori fino a fine mese. Gli allenamenti si fanno all\'aperto.', fissato: false, autore: COACH, creato_at: fa(30), modificato_at: null },
  { id: 'mc-3', testo: 'Questa settimana si cambia: lunedì ripetute corte, giovedì lungo lento. Dormite, mangiate, e scrivetemi se qualcosa non torna.', fissato: false, autore: COACH, creato_at: fa(6), modificato_at: null },
  { id: 'mc-4', testo: 'Ottimo lavoro a tutti nella simulazione di sabato. Domani riposo vero: niente corsetta «per sicurezza».', fissato: false, autore: COACH, creato_at: fa(0, 5), modificato_at: fa(0, 2) },
]

// «Gruppi di atleti» del coach (16/11/2026): solo una scorciatoia per assegnare.
// `at-sparito` non esiste più: l'app deve ignorarlo senza contarlo.
const gruppi_atleti = () => [
  { id: 'ga-1', coach: COACH, nome: 'Hyrox martedì', atleti: ['at-marco', 'at-luca', 'at-giulia', 'at-sparito'], creato_at: fa(12), modificato_at: null },
  { id: 'ga-2', coach: COACH, nome: 'Doppie Milano', atleti: ['at-sara', 'at-elena'], creato_at: fa(5), modificato_at: null },
]

// «Scheletri» (16/12/2026): le settimane tipo del coach. Sette giorni, indice 0 = lunedì;
// ogni seduta ha `sections` nel formato di un workout (CLAUDE.md §5) senza `id` interni.
const passoSk = (type, duration, pace, intensity) => ({ type, duration, pace, paceMin: pace, paceMax: '-', intensity, notes: '' })
const sedutaCorsa = (nome, intensity, steps) => ({ nome, sections: { category: 'Running', intensity, steps }, coachNotes: '' })
const scheletri = () => [
  { id: 'sk-1', coach: COACH, nome: 'Corsa 6 giorni', creato_at: fa(7), modificato_at: fa(7), giorni: [
    { sedute: [sedutaCorsa('Facile', '4', [passoSk('run', '40 min', 'Z2', '4')])] },
    { sedute: [sedutaCorsa('Ripetute 400', '8', [passoSk('warmup', '15 min', 'Z2', '4'),
      { type: 'repeat', rounds: '8', runDuration: '400m', runPace: 'Z4', runIntensity: '8', recDuration: '1 min', recPace: 'Camminata', recIntensity: '3', notes: '' },
      passoSk('cooldown', '10 min', 'Z1', '3')])] },
    { sedute: [sedutaCorsa('Facile', '4', [passoSk('run', '45 min', 'Z2', '4')]),
      sedutaCorsa('Allunghi', '6', [passoSk('run', '20 min', 'Libero', '5')])] },
    { sedute: [sedutaCorsa('Soglia', '7', [passoSk('warmup', '15 min', 'Z2', '4'), passoSk('run', '25 min', 'Z3', '7'), passoSk('cooldown', '10 min', 'Z1', '3')])] },
    { sedute: [] },
    { sedute: [sedutaCorsa('Rigenerante', '3', [passoSk('run', '30 min', 'Z1', '3')])] },
    { sedute: [sedutaCorsa('Lungo', '6', [passoSk('run', '16 km', 'Z2', '5')])] },
  ] },
  { id: 'sk-2', coach: COACH, nome: 'Ibrido 5 giorni', creato_at: fa(4), modificato_at: fa(4), giorni: [
    { sedute: [sedutaCorsa('Facile', '4', [passoSk('run', '40 min', 'Z2', '4')])] },
    { sedute: [{ nome: 'EMOM e Wall Balls', coachNotes: '', sections: { category: 'Hyrox', intensity: '8', blocks: [
      { type: 'WarmUp', params: { duration: '8:00' }, notes: '', exercises: [] },
      { type: 'EMOM', params: { interval: '1:00', rounds: '10' }, notes: '',
        exercises: [{ name: 'Wall Balls', reps: '12', meters: '-', kg: '9', intensity: '7', notes: '' }] },
    ] } }] },
    { sedute: [] },
    { sedute: [{ nome: 'Forza gambe', coachNotes: '', sections: { category: 'Gym', intensity: '7', gym: [
      { fase: 'principale', serie: '4', recupero: '2:00', note: '',
        esercizi: [{ name: 'Squat con bilanciere', reps: '8', kg: '80 kg', rir: '2', notes: '' }] },
    ] } }] },
    { sedute: [sedutaCorsa('Ripetute 1 km', '8', [passoSk('warmup', '15 min', 'Z2', '4'),
      { type: 'repeat', rounds: '5', runDuration: '1 km', runPace: 'Z4', runIntensity: '8', recDuration: '2 min', recPace: 'Camminata', recIntensity: '3', notes: '' },
      passoSk('cooldown', '10 min', 'Z1', '3')])] },
    { sedute: [{ nome: 'Simulazione Hyrox', coachNotes: '', sections: { category: 'Hyrox', intensity: '9', blocks: [
      { type: 'For Time', params: { timecap: '40:00' }, notes: '',
        exercises: [{ name: 'Wall Balls', reps: '30', meters: '-', kg: '9', intensity: '8', notes: '' }, { name: 'Burpees', reps: '20', meters: '-', kg: '', intensity: '8', notes: '' }] },
    ] } }] },
    { sedute: [] },
  ] },
]

// «Modelli di blocco» del coach: UN blocco, UNA fase o UN gruppo (CLAUDE.md §5),
// senza nessun `id` interno e i gruppi Gym senza `fase`.
const modelli_blocco = () => [
  { id: 'mb-1', coach: COACH, categoria: 'Hyrox', nome: 'EMOM 10′ Wall Balls e Burpees',
    contenuto: { type: 'EMOM', params: { interval: '1:00', rounds: '10' }, notes: '',
      exercises: [
        { name: 'Wall Balls', reps: '12', meters: '-', kg: '9', intensity: '7', notes: '' },
        { name: 'Burpees', reps: '8', meters: '-', kg: '', intensity: '8', notes: '' },
      ] },
    creato_at: fa(20), modificato_at: null },
  { id: 'mb-2', coach: COACH, categoria: 'Hyrox', nome: 'Riscaldamento 8 minuti',
    contenuto: { type: 'WarmUp', params: { duration: '8:00' }, notes: 'Progressivo, senza arrivare a fiato corto.', exercises: [] },
    creato_at: fa(18), modificato_at: null },
  { id: 'mb-3', coach: COACH, categoria: 'Running', nome: 'Ripetute 8 × 400m',
    contenuto: { type: 'repeat', rounds: '8', runDuration: '400m', runPace: 'Z4', runIntensity: '8',
      recDuration: '1 min', recPace: 'Camminata', recIntensity: '3', notes: '' },
    creato_at: fa(15), modificato_at: null },
  { id: 'mb-4', coach: COACH, categoria: 'Running', nome: 'Riscaldamento 15 min',
    contenuto: { type: 'warmup', duration: '15 min', pace: 'Z2', intensity: '4', notes: '' },
    creato_at: fa(15), modificato_at: null },
  { id: 'mb-5', coach: COACH, categoria: 'Gym', nome: 'Squat 4 × 8',
    contenuto: { serie: '4', recupero: '2:00', note: '',
      esercizi: [{ name: 'Squat con bilanciere', reps: '8', kg: '80 kg', rir: '2', notes: '' }] },
    creato_at: fa(10), modificato_at: null },
  { id: 'mb-6', coach: COACH, categoria: 'Gym', nome: 'Superserie panca e rematore',
    contenuto: { serie: '3', recupero: '1:30', note: '',
      esercizi: [
        { name: 'Panca piana con bilanciere', reps: '10', kg: '60 kg', notes: '' },
        { name: 'Rematore con bilanciere', reps: '10', kg: '50 kg', notes: '' },
      ] },
    creato_at: fa(9), modificato_at: null },
  // «Allenamenti tipo» (16/12/2026): più fasi insieme, stessa tabella, `tipo: 'allenamento'`.
  { id: 'mt-1', coach: COACH, categoria: 'Running', nome: 'Progressivo 10 km',
    contenuto: { tipo: 'allenamento', pezzi: [
      { type: 'run', duration: '8 km', pace: 'Libero', paceMin: 'Libero', paceMax: '-', intensity: '4', notes: '' },
      { type: 'run', duration: '2 km', pace: 'Z3 - Z4', paceMin: 'Z3', paceMax: 'Z4', intensity: '7', notes: '' },
    ] },
    creato_at: fa(8), modificato_at: null },
  { id: 'mt-2', coach: COACH, categoria: 'Hyrox', nome: 'Riscaldamento + EMOM 10′ + Cash Out',
    contenuto: { tipo: 'allenamento', pezzi: [
      { type: 'WarmUp', params: { duration: '8:00' }, notes: '', exercises: [] },
      { type: 'EMOM', params: { interval: '1:00', rounds: '10' }, notes: '',
        exercises: [{ name: 'Wall Balls', reps: '12', meters: '-', kg: '9', intensity: '7', notes: '' }] },
      { type: 'Cash Out', params: { rounds: '1' }, notes: '',
        exercises: [{ name: 'SkiErg', reps: '-', meters: '500m', intensity: '8', notes: '' }] },
    ] },
    creato_at: fa(7), modificato_at: null },
  { id: 'mt-3', coach: COACH, categoria: 'Gym', nome: 'Giorno gambe',
    contenuto: { tipo: 'allenamento', pezzi: [
      { fase: 'riscaldamento', serie: '2', recupero: '0:45', note: '',
        esercizi: [{ name: 'Squat a corpo libero', reps: '15', kg: '', notes: '' }] },
      { fase: 'principale', serie: '4', recupero: '2:00', note: '',
        esercizi: [{ name: 'Squat con bilanciere', reps: '8', kg: '80 kg', rir: '2', notes: '' }] },
      { fase: 'defaticamento', serie: '1', recupero: '', note: '',
        esercizi: [{ name: 'Stretching quadricipiti', durata: '1:00', notes: '' }] },
    ] },
    creato_at: fa(6), modificato_at: null },
]

/** Chi è staff (D1 dello spec multi-coach) e il coach finto dell'ambiente di prova. */
export const COACH_DEMO = { id: 'coach-demo', email: 'coach.demo@fleofit.it' }
/** Un coach iscritto da solo, ancora NON abilitato all'IA (staff.abilitato_il vuoto). */
export const COACH_NUOVO = { id: 'coach-nuovo', email: 'coach.nuovo@fleofit.it' }
const staff = () => [
  { email: 'coaching@federicoleo.it', ruolo: 'admin' },
  { email: 'alessandro.patrone@hotmail.it', ruolo: 'admin' },
  { email: 'federico.leo88@gmail.com', ruolo: 'admin' },
  { email: 'admin@pushfit.it', ruolo: 'admin' },
  // Dal 10/12/2026 il revisore Apple è un coach (tools/admin-pushfit.sql).
  { email: 'demo@fleofit.it', ruolo: 'coach' },
  { email: 'federico_leo@hotmail.it', ruolo: 'coach' },
  { email: COACH_DEMO.email, ruolo: 'coach' },
].map(r => ({ ...r, abilitato_il: fa(60), creato_at: fa(60) })).concat([
  { email: COACH_NUOVO.email, ruolo: 'coach', abilitato_il: null, creato_at: fa(2) },
])
// Al coach finto tre atleti. ⚠️ Il filtro RLS NON esiste nel finto database:
// serve a vedere l'interfaccia del coach, non la sicurezza.
const coach_atleti = () => [
  ...['at-sara', 'at-luca', 'at-giulia'].map(athlete_id => ({ athlete_id, coach_id: COACH_DEMO.id, creato_at: fa(60) })),
  // Gli atleti personal iscritti anche al centro restano col loro coach (in
  // produzione ogni atleta personal ha la sua riga): senza, la demo atleta li
  // tratterebbe da «solo centro». Elisa no: è lei la «solo centro».
  ...['at-marco', 'at-chiara', 'at-andrea', 'at-paolo'].map(athlete_id => ({ athlete_id, coach_id: COACH, creato_at: fa(60) })),
]

// «Team» (06/11/2026): un team INVENTATO del coach finto. Sara e Luca sono
// dentro (testa a testa: una vittoria a testa), Giulia ha l'invito in attesa
// (`DEMO_ATLETA=at-giulia npm run demo:atleta`). Due sfide chiuse e una aperta.
const team = () => [
  { id: 't-doppia', nome: 'Doppia Hyrox Milano', coach_id: COACH_DEMO.id, evento_id: 'w-gara',
    classifica_visibile: true, creato_il: fa(20), chiuso_il: null },
]
const team_membri = () => [
  { team_id: 't-doppia', atleta_id: 'at-sara', stato: 'dentro', invitato_il: fa(20), risposto_il: fa(19) },
  { team_id: 't-doppia', atleta_id: 'at-luca', stato: 'dentro', invitato_il: fa(20), risposto_il: fa(20, -2) },
  { team_id: 't-doppia', atleta_id: 'at-giulia', stato: 'invitato', invitato_il: fa(2), risposto_il: null },
]
const team_sfide = () => [
  { id: 'ts-1', team_id: 't-doppia', workout_id: 'w-completo', metrica: 'tempo', verso: 'minore', data: giorno(-6), chiusa_il: fa(5) },
  { id: 'ts-2', team_id: 't-doppia', workout_id: 'w-medio', metrica: 'ripetizioni', verso: 'maggiore', data: giorno(-5), chiusa_il: fa(4) },
  { id: 'ts-3', team_id: 't-doppia', workout_id: 'w-scarico', metrica: 'kg', verso: 'maggiore', data: giorno(0), chiusa_il: null },
]
const team_risultati = () => [
  { sfida_id: 'ts-1', atleta_id: 'at-sara', valore: 4210, fonte: 'manuale', inserito_il: fa(6) },
  { sfida_id: 'ts-1', atleta_id: 'at-luca', valore: 4385, fonte: 'manuale', inserito_il: fa(6) },
  { sfida_id: 'ts-2', atleta_id: 'at-sara', valore: 142, fonte: 'manuale', inserito_il: fa(5) },
  { sfida_id: 'ts-2', atleta_id: 'at-luca', valore: 156, fonte: 'manuale', inserito_il: fa(5) },
  { sfida_id: 'ts-3', atleta_id: 'at-luca', valore: 3200, fonte: 'manuale', inserito_il: fa(1) },
]

// «Scarpe da corsa» (02/11/2026): catalogo e scarpe INVENTATI. Sara (l'atleta di
// `demo:atleta`) ne ha tre: la principale `ok`, una `quasi` (km di partenza alti)
// e una ritirata. Sofia, atleta nuova, ne ha una scritta a mano e nessun uso.
// I km non si salvano: si calcolano da km_iniziali + usi (kmScarpe.js).
const scarpe_catalogo = () => [
  ['Nike', 'Pegasus 41', 'allenamento'], ['Nike', 'Vaporfly 3', 'gara'],
  ['Adidas', 'Adizero Boston 12', 'allenamento'], ['Asics', 'Novablast 4', 'allenamento'],
  ['Asics', 'Gel-Nimbus 26', 'ammortizzata'], ['Hoka', 'Clifton 10', 'allenamento'],
  ['Hoka', 'Speedgoat 6', 'trail'], ['Saucony', 'Endorphin Speed 4', 'allenamento'],
  ['Brooks', 'Ghost 17', 'allenamento'], ['New Balance', 'Fresh Foam X 1080v14', 'ammortizzata'],
  ['On', 'Cloudmonster 2', 'ammortizzata'], ['Puma', 'Deviate Nitro 3', 'allenamento'],
].map(([marca, modello, tipo], i) => ({
  id: `cat-${i + 1}`, marca, modello, tipo, drop_mm: null, creato_da: null, creato_at: fa(90),
})).map((c) => {
  // Solo le colonne del catalogo (non slug/fonti/fonte_foto). La foto c'è dove esiste la PNG
  // in tools/scarpe/foto; per gli altri modelli resta null e l'app mostra il disegno.
  const sc = schedeScarpe.find(x => x.marca === c.marca && x.modello === c.modello)
  if (!sc) return { ...c, foto_url: null }
  const { slug, ...colonne } = sc
  delete colonne.fonti
  delete colonne.fonte_foto
  const foto = FOTO_SCARPE.includes(slug) ? `/tools/scarpe/foto/${slug}.png` : null
  // ⏳ PROVA 3D: per ora il modello 3D c'è solo per la Saucony (tools/scarpe/3d).
  const modello3d = slug === 'saucony-endorphin-speed-4' ? `/tools/scarpe/3d/${slug}.glb` : null
  return { ...c, ...colonne, marca: c.marca, modello: c.modello, foto_url: foto, modello_3d_url: modello3d }
})

const scarpe_atleta = () => {
  const dal = (id, athlete_id, cat, extra) => {
    const c = scarpe_catalogo().find(x => x.id === cat)
    return {
      id, athlete_id, catalogo_id: cat, marca: c?.marca ?? null, modello: c?.modello ?? null,
      km_iniziali: 0, soglia_km: 700, principale: false, ritirata_at: null, creato_at: fa(60), ...extra,
    }
  }
  return [
    dal('sc-sara-1', 'at-sara', 'cat-6', { km_iniziali: 120, principale: true, creato_at: fa(50) }),         // Hoka Clifton 10 → ok
    dal('sc-sara-2', 'at-sara', 'cat-1', { km_iniziali: 548, creato_at: fa(40) }),                          // Nike Pegasus 41 → quasi
    dal('sc-sara-3', 'at-sara', 'cat-4', { km_iniziali: 705, ritirata_at: fa(20), creato_at: fa(80) }),     // Asics Novablast 4 → ritirata, oltre soglia
    { id: 'sc-sofia-1', athlete_id: 'at-sofia', catalogo_id: null, marca: 'Karhu', modello: 'Fusion 3.5',
      km_iniziali: 0, soglia_km: 700, principale: true, ritirata_at: null, creato_at: fa(5) },
  ]
}

// Gli usi: le corse completate di Sara, la più vecchia con la scarpa ritirata, le
// due più recenti con la principale (compresa quella di ieri, con l'orologio), le
// altre con la «quasi». Si pesca per data così non dipende dagli id.
const scarpe_uso = (aws) => {
  const corse = aws
    .filter(a => a.athlete_id === 'at-sara' && a.status === 'completed' && ['w-corsa', 'w-corsa2'].includes(a.workout_id))
    .sort((a, b) => a.completed_date.localeCompare(b.completed_date))
  const scarpaDi = (i) => (i === 0 ? 'sc-sara-3' : i >= corse.length - 2 ? 'sc-sara-1' : 'sc-sara-2')
  return corse.map((a, i) => ({ athlete_workout_id: a.id, scarpa_id: scarpaDi(i) }))
}

// «Da Garmin» (Fase 1, 28/10/2026): due attività INVENTATE per Sara, quella del
// `demo:atleta` di default. Una abbinata da sola alla corsa di ieri (card «Da
// Garmin» nella scheda) e una libera in un sabato senza allenamento (voce grigia
// nel calendario, con «Abbina a…»). Nessun dato vero.
// Dal 01/12/2026 hanno anche `dati.dettagli` («La corsa nel dettaglio»): durata,
// distanza e medie vengono dagli stessi campioni inventati dei dettagli
// (src/demoCorsa.json), così i numeri della card e del foglio tornano fra loro.
// La corsa di ieri era stata mandata all'orologio (`garmin_invii`), quindi porta
// il programma giro per giro: «Programma e realtà».
// ⚠️ Il sabato è il primo, andando indietro, senza niente di Sara in calendario:
// il sabato della settimana scorsa, di martedì, è il giorno della gara di Torino
// (`giorno(-3)`), e la voce «libera» finiva accanto a un evento.
const sabatoLibero = (aws) => [nellaSettimana(-1, 5), nellaSettimana(-2, 5)]
  .find(g => !aws.some(a => a.athlete_id === 'at-sara' && a.completed_date === g))

const datiCorsa = (c, extra) => ({
  dispositivo: 'Forerunner 265', fc_media: c.fc_media, fc_max: c.fc_max, velocita_media_ms: c.velocita_media_ms,
  cadenza_media: c.cadenza_media, dislivello_m: c.dislivello_m, ...extra, manuale: false, dettagli: c.dettagli,
})

const corsaDiIeriDi = (aws) =>
  aws.find(a => a.athlete_id === 'at-sara' && a.workout_id === 'w-corsa' && a.completed_date === giorno(-1))


// ── Corse per l'ANALISI DELLA CORSA nel Report (21/12/2026) ────────────────
// Cinque atleti (non Sofia «atleta nuova», non Paolo «storico insufficiente»), ~60
// settimane, INVENTATE e deterministiche (seme dall'id) e indipendenti dal giorno
// della settimana in cui si apre la demo. Righe libere (`athlete_workout_id: null`,
// id `gac-…`). Una corsa su quattro è un medio (un tratto alla FC di `soglia`), le
// altre sono facili: senza corse dure la soglia non si stima, e lo stato non c'è.
// Marco e Giulia corrono OGNI giorno negli ultimi 10 giorni: `spinta` dice quanto è
// lunga ogni corsa rispetto al solito, ogni quanti giorni è dura e di quanti battiti
// sale la FC (Marco «in carico», Giulia «troppo carico», fra −23 e −31); Elena è ferma da 14
// giorni («fresco»); Luca e Sara sono in equilibrio. Sara non ha corse nella settimana corrente e nella scorsa (la
// «PROVA RECAP» resta com'era) né nei giorni già occupati; tre sue corse portano
// programma e giri. ⚠️ Dentro una funzione, mai costanti di modulo (`sorveglia-demo`).
const corseAnalisi = (occupati, vietato) => {
  const seme = (id) => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
  const rand = (id) => { let x = seme(id) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 } }
  const profili = {
    'at-sara': { passo: 345, soglia: 168, km: 9 },
    'at-marco': { passo: 320, soglia: 172, km: 10, spinta: { km: 0.95, dura: 3, fc: 7 } },
    'at-luca': { passo: 360, soglia: 166, km: 8 },
    'at-giulia': { passo: 335, soglia: 174, km: 9, spinta: { km: 1.3, dura: 2, fc: 13 } },
    'at-elena': { passo: 375, soglia: 164, km: 10, ferma: true },
  }
  const primoSara = nellaSettimana(-1, 0)   // da qui in poi Sara non ha corse nuove
  const righe = []
  for (const [atleta, pr] of Object.entries(profili)) {
    const r = rand(atleta)
    let n = 0
    for (let delta = 420; delta >= 1; delta--) {
      const data = giorno(-delta)
      // il sabato libero di Sara (ga-2) resta l'unica voce libera di quel giorno, per tutti
      if (data === vietato || occupati.has(`${atleta}|${data}`)) continue
      if (atleta === 'at-sara' && data >= primoSara) continue
      const carica = delta <= 10 ? pr.spinta : null
      if (pr.ferma && delta <= 14) continue
      const dow = new Date(`${data}T12:00:00`).getDay()
      const fisso = [2, 4, 6, 0].includes(dow)
      const tira = r()   // sempre estratto: la sequenza non dipende dal ramo
      if (!carica && !(fisso && tira < 0.8)) continue
      const migliora = 1 - (420 - delta) * 0.00015
      const lunga = dow === 0 ? 1.5 : 1
      const km = Math.max(8, Math.round(pr.km * lunga * (carica ? carica.km : 1) * (0.8 + r() * 0.4) * 10) / 10)
      // Una corsa su quattro è un medio: due km facili, il tratto alla soglia, l'ultimo facile.
      const dura = carica ? delta % carica.dura === 0 : (n + 1) % 4 === 0
      const lento = pr.passo * migliora * (dow === 0 ? 1.04 : 1) * (0.97 + r() * 0.06)
      const facile = pr.soglia * 0.85 + (carica ? carica.fc : 0) + (r() * 6 - 3)
      const deriva = dow === 0 ? 16 : 8   // nel lungo della domenica la FC sale di più
      const nParz = Math.floor(km)
      const parziali = Array.from({ length: nParz }, (_, i) => {
        const tirato = dura && i >= 2 && i < nParz - 1
        const p = Math.round(lento * (tirato ? 0.86 : 1) * (0.98 + r() * 0.04) * (1 + i * 0.002))
        return { km: i + 1, tempo_s: p, passo_s: p, fc: Math.round(tirato ? pr.soglia - 2 + r() * 4 : facile - 4 + (i / Math.max(1, nParz - 1)) * deriva + r() * 3) }
      })
      const corsi = parziali.reduce((t, p) => t + p.tempo_s, 0)
      const fc = Math.round(parziali.reduce((t, p) => t + p.fc * p.tempo_s, 0) / corsi)
      const passo = corsi / nParz
      const base = {
        athlete_id: atleta, creato_at: new Date().toISOString(), id: `gac-${atleta.slice(3)}-${++n}`,
        garmin_id: `demo-ac-${atleta.slice(3)}-${n}`, giorno: data, inizio: `${data}T17:30:00Z`,
        tipo: 'RUNNING', durata_s: Math.round(km * passo), distanza_m: Math.round(km * 1000), athlete_workout_id: null, abbinamento: null,
      }
      const dettagli = { versione: 1, parziali, giri: [], serie: null, forma: null }
      righe.push({ ...base, dati: { dispositivo: 'Forerunner 265', manuale: false, fc_media: fc, fc_max: dura ? Math.round(pr.soglia * 1.08 + r() * 3) : fc + 12, dettagli } })
    }
  }
  // Tre corse di Sara con il programma chiesto e i giri fatti («Programma e realtà»).
  const programma = [
    { tipo: 'riscaldamento', obiettivo: 'zona', zona: 1 },
    { tipo: 'corsa', obiettivo: 'passo', lento_s: 330, veloce_s: 320 },
    { tipo: 'recupero', obiettivo: 'libero', etichetta: 'Camminata' },
    { tipo: 'corsa', obiettivo: 'passo', lento_s: 330, veloce_s: 320 },
    { tipo: 'defaticamento', obiettivo: 'zona', zona: 1 },
  ]
  const passi = [400, 325, 600, 322, 410]
  const durate = [600, 480, 120, 480, 480]
  const conProgramma = righe.filter(x => x.athlete_id === 'at-sara').slice(-14).filter((_, i) => i % 5 === 0)
  for (const x of conProgramma) {
    x.dati.dettagli = {
      ...x.dati.dettagli,
      programma,
      giri: programma.map((_, i) => ({ n: i + 1, distanza_m: Math.round(durate[i] / passi[i] * 1000), tempo_s: durate[i], passo_s: passi[i], fc: 130 + i * 6 })),
    }
  }
  return righe
}

const garmin_attivita = (aws) => {
  const corsaDiIeri = corsaDiIeriDi(aws)
  const sabato = sabatoLibero(aws)
  const base = { athlete_id: 'at-sara', creato_at: new Date().toISOString() }
  const { ripetute, libera } = demoCorsa
  // PROVA RECAP (16/12/2026): una settimana intera di Sara dall'orologio, INVENTATA.
  const trova = (w, data) => aws.find(a => a.athlete_id === 'at-sara' && a.workout_id === w && a.completed_date === data)
  const dati = (x) => ({ dispositivo: 'Forerunner 265', manuale: false, ...x })
  const prova = [
    // settimana scorsa: lun forte, mar corsa, mer forte (SENZA orologio), ven forte, dom corsa libera
    [nellaSettimana(-1, 0), 'w-forte', 'HYROX', 3780, null, dati({ fc_media: 156, fc_max: 181, calorie: 720 })],
    // (la corsa del martedì ce l'ha già l'Apple Watch: apple_attivita più sotto)
    [nellaSettimana(-1, 4), 'w-forte', 'HYROX', 4260, null, dati({ fc_media: 161, fc_max: 186, calorie: 810 })],
    [nellaSettimana(-1, 6), null, 'RUNNING', 3780, 12100, dati({ fc_media: 143, fc_max: 158, velocita_media_ms: 12100 / 3780, cadenza_media: 170, dislivello_m: 120, calorie: 690 })],
    // questa settimana: lun forte
    [nellaSettimana(0, 0), 'w-forte', 'HYROX', 3960, null, dati({ fc_media: 158, fc_max: 183, calorie: 760 })],
  ].map(([g, w, tipo, durata_s, distanza_m, d], i) => ({
    ...base, id: `ga-p${i}`, garmin_id: `demo-p${i}`, giorno: g, inizio: `${g}T17:30:00Z`, tipo, durata_s, distanza_m,
    dati: d, athlete_workout_id: w ? (trova(w, g)?.id ?? null) : null, abbinamento: w ? 'auto' : null,
  }))
  return [
    { ...base, id: 'ga-1', garmin_id: 'demo-1', giorno: giorno(-1), inizio: `${giorno(-1)}T07:10:00Z`,
      tipo: 'RUNNING', durata_s: ripetute.durata_s, distanza_m: ripetute.distanza_m,
      dati: datiCorsa(ripetute, { calorie: 590 }),
      athlete_workout_id: corsaDiIeri?.id ?? null, abbinamento: 'auto' },
    { ...base, id: 'ga-2', garmin_id: 'demo-2', giorno: sabato, inizio: `${sabato}T08:30:00Z`,
      tipo: 'RUNNING', durata_s: libera.durata_s, distanza_m: libera.distanza_m,
      dati: datiCorsa(libera, { calorie: 380 }),
      athlete_workout_id: null, abbinamento: null },
    ...prova,
    ...corseAnalisi(new Set([
      ...aws.filter(a => a.athlete_id === 'at-sara' && a.completed_date).map(a => `at-sara|${a.completed_date}`),
      ...[giorno(-1), sabato, ...prova.map(p => p.giorno)].map(g => `at-sara|${g}`),
    ]), sabato),
  ]
}

// «Apple Watch» (03/12/2026): due attività INVENTATE per Sara in `apple_attivita`.
// Una abbinata da sola alla sua corsa completata più recente prima di ieri (card
// «Da Apple Watch» nella scheda, km sulla scarpa); l'altra è il DOPPIONE della
// corsa Garmin di ieri (`doppioneDi`, partita 2 minuti dopo): non deve comparire
// da nessuna parte, ed è qui per provarlo. Nessun dato vero.
const corsaAppleDi = (aws) => aws
  .filter(a => a.athlete_id === 'at-sara' && a.status === 'completed' && ['w-corsa', 'w-corsa2'].includes(a.workout_id)
    && a.completed_date < giorno(-1))
  .sort((x, y) => y.completed_date.localeCompare(x.completed_date))[0]

const apple_attivita = (aws) => {
  const corsa = corsaAppleDi(aws)
  const base = { athlete_id: 'at-sara', ricevuto_at: new Date().toISOString() }
  const righe = [
    { ...base, apple_id: 'b6f3c2a0-0d1e-4c55-9a77-1f0e2d3c4b5a', giorno: giorno(-1), inizio: `${giorno(-1)}T07:12:00Z`,
      tipo: 'RUNNING', durata_s: demoCorsa.ripetute.durata_s, distanza_m: demoCorsa.ripetute.distanza_m,
      dati: { calorie: 580, fc_media: 151, dispositivo: 'Apple Watch', doppioneDi: 'demo-1' },
      athlete_workout_id: null, abbinamento: null },
  ]
  // Tappa 2: i numeri e i dettagli vengono dai campioni inventati della corsa
  // «libera» (demoCorsa.json), senza giri: l'Apple Watch non ha il tasto lap.
  const c = demoCorsa.libera
  if (corsa) righe.push({ ...base, apple_id: '5d1a9e3b-7c42-4f08-8b6e-2a9c0e4d7f13', giorno: corsa.completed_date,
    inizio: `${corsa.completed_date}T18:05:00Z`, tipo: 'RUNNING', durata_s: c.durata_s, distanza_m: c.distanza_m,
    dati: { calorie: 410, fc_media: c.fc_media, fc_max: c.fc_max, velocita_media_ms: c.velocita_media_ms,
      cadenza_media: c.cadenza_media, dislivello_m: c.dislivello_m, tipoApple: 'running', indoor: false,
      dispositivo: 'Apple Watch', dettagli: { ...c.dettagli, giri: [] } },
    athlete_workout_id: corsa.id, abbinamento: 'auto' })
  return righe
}

// La corsa di ieri mandata all'orologio (Fase 3): la riga «Sull'orologio» della
// scheda e il programma dei dettagli. La firma è quella del workout «Ripetute
// 6×800» com'è andato a Garmin (calcolata dal generatore di demoCorsa.json).
const garmin_invii = (aws) => {
  const corsaDiIeri = corsaDiIeriDi(aws)
  if (!corsaDiIeri) return []
  return [{
    athlete_workout_id: corsaDiIeri.id, athlete_id: 'at-sara', garmin_workout_id: 'demo-w-1',
    garmin_schedule_id: 'demo-s-1', data: giorno(-1), stato: 'inviato', errore: null,
    firma: demoCorsa.ripetute.firma, aggiornato_at: fa(2),
  }]
}

// «Recupero» (Fase 2, 29/10/2026): 35 giorni INVENTATI per Sara, normali, poi le
// ultime 3 notti storte (HRV -15%, sonno 5 h 30', FC a riposo +6) che finiscono
// IERI: così nella demo si vedono la card «Recupero» e i segnali in «Da guardare».
// Le date sono relative a oggi, quindi il segnale c'è a ogni azzeramento.
const garmin_giornate = () => {
  const righe = []
  for (let i = 38; i >= 1; i--) {
    const storta = i <= 3
    const v = (i * 7) % 5 - 2 // piccola variazione, senza caso
    righe.push({
      athlete_id: 'at-sara', giorno: giorno(-i), aggiornato_at: new Date().toISOString(),
      giornata: { passi: 8200 + v * 400, calorie: 520, minuti_intensi: 34, fc_riposo: storta ? 58 : 52 + (v > 0 ? 1 : 0), stress_medio: 31, body_battery_carica: 62, body_battery_scarica: 58 },
      sonno: { ore: storta ? 5.5 : 7.4 + v * 0.1, profondo_min: 70, leggero_min: 230, rem_min: 95, sveglio_min: 20, punteggio: storta ? 58 : 81, qualita: storta ? 'POOR' : 'GOOD' },
      hrv: { media_notte: storta ? 51 : 60 + v, picco_5min: storta ? 74 : 88 },
    })
  }
  return righe
}

// «Apple Watch» tappa 3 (03/12/2026): 30 giorni INVENTATI di recupero per Giulia,
// che nella demo ha solo l'Apple Watch: la card «Recupero» dice «da Apple Watch».
// Valori nella norma (niente segnali), l'HRV è SDNN, più basso di quello Garmin.
// Niente Body Battery né stress: l'Apple Watch non li misura.
const apple_giornate = () => {
  const righe = []
  for (let i = 30; i >= 1; i--) {
    const v = (i * 3) % 5 - 2
    righe.push({
      athlete_id: 'at-giulia', giorno: giorno(-i), aggiornato_at: new Date().toISOString(),
      giornata: { passi: 9400 + v * 300, calorie: 480 + v * 10, minuti_esercizio: 38 + v, fc_riposo: 55 + (v > 0 ? 1 : 0) },
      sonno: { ore: 7.1 + v * 0.1, profondo_min: 62, leggero_min: 250, rem_min: 98, sveglio_min: 18 },
      hrv: { media_notte: 44 + v },
    })
  }
  return righe
}

/** Il database iniziale. Chiamata a ogni azzeramento, così le date si rifanno. */
export function semi() {
  // Una volta sola: gli id delle assegnazioni avanzano a ogni chiamata, e gli
  // estratti devono puntare a QUESTE.
  const aws = assegnazioni()
  const ws = workouts()
  // Il Centro (05/12/2026): l'utente della demo è titolare di «CrossFit Demo».
  const centro = centroSemi({ coach: COACH, coachDemo: COACH_DEMO.id, sezioniWod: emom(20, 7), creatoIl: fa(40) })
  const d = {
    __versione: VERSIONE_SEME,
    athletes: atleti().map(a => ({ ...a })),
    workouts: [...ws, ...centro.workouts].map(w => ({ ...w })),
    athlete_workouts: aws.map(a => ({ ...a })),
    note_estratte: noteEstratte(aws, ws),
    notifications: notifications().map(n => ({ ...n })),
    invitation_codes: invitation_codes().map(c => ({ ...c })),
    personal_records: personal_records().map(p => ({ ...p })),
    come_stai: come_stai(),
    garmin_attivita: garmin_attivita(aws),
    apple_attivita: apple_attivita(aws),
    garmin_giornate: garmin_giornate(),
    apple_giornate: apple_giornate(),
    garmin_invii: garmin_invii(aws),
    messaggi_coach: messaggi_coach(),
    modelli_blocco: modelli_blocco(),
    gruppi_atleti: gruppi_atleti(),
    scheletri: scheletri(),
    // Template del PDF (pdf_coach): i workout finti non hanno `creato_da`, quindi il PDF
    // usa la riga di chi esporta.
    // Le regole del report (prova 16/12/2026): vuota, il coach parte dai valori iniziali.
    regole_coach: [],
    pdf_coach: [
      { coach_id: COACH, nome_firma: 'Federico Leo', note_finali: 'Per dubbi scrivimi su WhatsApp.\nRicordati di mandarmi l\'RPE dopo la seduta.', aggiornato_at: fa(3) },
      { coach_id: COACH_DEMO.id, nome_firma: 'Coach Demo', note_finali: null, aggiornato_at: fa(3) },
    ],
    scarpe_catalogo: scarpe_catalogo(),
    scarpe_atleta: scarpe_atleta(),
    scarpe_uso: scarpe_uso(aws),
    // Nella demo Scarpe, Team e la corsa nel dettaglio di Garmin sono accesi: l'interruttore
    // vero (funzioni_app) parte spento. Con VITE_DEMO_SPENTE=1 (gli screenshot dell'App Store)
    // restano spenti come nell'app inviata. `prepara_workout` dal 09/12/2026 (prepara-workout.md).
    // Il centro è SEMPRE spento anche qui (decisione del committente, 14/12/2026: spento in
    // produzione, se ne riparlerà): per riaccenderlo in demo basta rimetterlo nella lista.
    funzioni_app: [
      ...['scarpe', 'team', 'corsa_garmin', 'medaglie', 'prepara_workout', 'registrazione_aperta', 'challenge', 'scheletri', 'analisi_corsa'].map((nome) => ({ nome, stato: import.meta.env.VITE_DEMO_SPENTE ? 'spenta' : 'tutti', aggiornato_at: fa(1) })),
      { nome: 'centro', stato: 'spenta', aggiornato_at: fa(1) },
    ],
    centri: centro.centri,
    centro_membri: centro.centro_membri,
    centro_classi: centro.centro_classi,
    centro_lezioni: centro.centro_lezioni,
    centro_prenotazioni: centro.centro_prenotazioni,
    centro_inviti: centro.centro_inviti,
    centro_chiusure: centro.centro_chiusure,
    ...challengeSemi(fa, giorno),
    team: team(),
    team_membri: team_membri(),
    team_sfide: team_sfide(),
    team_risultati: team_risultati(),
    staff: staff(),
    coach_atleti: coach_atleti(),
    push_subscriptions: [],
    tv_sessions: [],
  }
  // Le righe delle lezioni prenotate (i trigger del database); quelle passate risultano fatte.
  righeLezioniDemo(d)
  // Le corse libere dell'analisi di Sara non cadono mai in un giorno con una sua assegnazione,
  // lezioni del centro comprese (nascono solo qui, dopo il seme delle assegnazioni).
  const giorniSara = new Set(d.athlete_workouts.filter(r => r.athlete_id === 'at-sara').map(r => r.completed_date))
  d.garmin_attivita = d.garmin_attivita.filter(g => !(g.id.startsWith('gac-sara-') && giorniSara.has(g.giorno)))
  // Qualcuna resta «prenotata e non segnata» (una su sei, sempre le stesse), e
  // fatica e note cambiano un po': il profilo dell'iscritto ha qualcosa da mostrare.
  const NOTE_LEZIONE = ['', 'Bella tirata', '', 'Spalle stanche sui burpees', '', 'Ho scalato il peso al wall ball']
  let n = 0
  for (const r of d.athlete_workouts) {
    if (!r.lezione_id || r.completed_date >= oggiRoma()) continue
    n += 1
    if (n % 6 === 0 && r.athlete_id !== 'at-elisa') continue
    const testo = NOTE_LEZIONE[n % NOTE_LEZIONE.length]
    r.status = 'completed'
    r.notes = `[RPE: ${6 + (n % 4)}/10]${testo ? ` ${testo}` : ''}`
  }
  // Anche le note delle lezioni passano da «estrai-note», come nel database vero.
  d.note_estratte.push(...noteEstratte(d.athlete_workouts.filter(r => r.lezione_id), d.workouts))
  return d
}
