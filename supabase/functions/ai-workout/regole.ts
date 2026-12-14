// Le regole pure di `ai-workout`: niente import Deno, si provano con vitest
// (src/lib/__tests__/aiWorkoutServer.test.js).

import { ESERCIZI_GYM_AMMESSI, ESERCIZI_HYROX_AMMESSI } from './eserciziAmmessi.ts'

/** Vero se un fallimento di Gemini merita la riserva: quota, server pieno, modello ritirato. */
export const daRipiegare = (stato: number) => stato === 429 || stato === 404 || stato >= 500

/**
 * Il messaggio per l'app, dallo stato di Gemini.
 * ⚠️ Fino al 09/10/2026 l'app riceveva il corpo dell'errore di Google così
 * com'era: a quota finita un JSON di mille caratteri che usciva dall'avviso.
 */
export function messaggioErrore(stato: number): string {
  if (stato === 429) return "Le richieste gratuite all'IA per oggi sono finite (429)."
  if (stato >= 500) return "I server dell'IA sono sovraccarichi (503). Riprova fra qualche istante."
  return `L'IA non ha risposto (${stato}).`
}

/** La richiesta a Groq per i blocchi Hyrox (`richiestaGroq` per le altre categorie). */
export const richiestaBlocchiGroq = (prompt: string, modello: string) => richiestaGroq(prompt, modello, 'Hyrox')

/** I blocchi da un testo JSON: un array, oppure un oggetto con `blocks`. Altrimenti null. */
export const blocchiDaTesto = (testo: string) => risultatoDaTesto(testo, 'Hyrox') as unknown[] | null

/**
 * Oltre questa lunghezza i blocchi attuali non si mandano all'IA: un workout
 * vero ne occupa qualche migliaio di caratteri, e un corpo enorme vuol dire
 * una richiesta lenta che brucia la quota gratuita.
 */
export const LUNGHEZZA_MASSIMA_BLOCCHI = 30000

/**
 * La parte del prompt che trasforma la generazione in una MODIFICA (12/10/2026).
 *
 * Senza blocchi attuali torna `null` e la funzione genera come prima, in coda.
 * Con i blocchi, l'IA riceve l'allenamento intero e deve restituirlo INTERO,
 * cambiato solo dove la richiesta lo chiede: il client sostituisce la lista.
 * 🔴 «Intero» non è pedanteria: se l'IA restituisse solo il blocco toccato, il
 * client cancellerebbe tutti gli altri.
 */
export function istruzioniModifica(attuali: unknown, categoria = 'Hyrox'): string | null {
  const c = CATEGORIE_IA[categoria] ?? CATEGORIE_IA.Hyrox
  if (c.testo) {
    // Custom: l'allenamento è una descrizione, non una lista.
    if (typeof attuali !== 'string' || !attuali.trim() || attuali.length > LUNGHEZZA_MASSIMA_BLOCCHI) return null
    return `
MODALITÀ MODIFICA. Il coach ha GIÀ scritto questa descrizione:
"""
${attuali}
"""

La sua richiesta è una MODIFICA di questa descrizione (cambiare, togliere, aggiungere parti).
- Restituisci la descrizione COMPLETA dopo la modifica.
- Tutto ciò che la richiesta non tocca resta IDENTICO, parola per parola.
`
  }
  if (!Array.isArray(attuali) || attuali.length === 0) return null
  const json = JSON.stringify(attuali)
  if (json.length > LUNGHEZZA_MASSIMA_BLOCCHI) return null
  const parti = c.parti
  return `
MODALITÀ MODIFICA. Il coach ha GIÀ questo allenamento nel builder (JSON):
${json}

La sua richiesta è una MODIFICA di questo allenamento (cambiare, togliere, aggiungere,
spostare, sostituire ${parti} o esercizi), oppure un'aggiunta.
- Restituisci l'allenamento COMPLETO dopo la modifica: l'intero elenco di ${parti}, comprese le parti che non cambiano.
- Tutto ciò che la richiesta non tocca resta IDENTICO: stesso elenco di ${parti} nello stesso ordine,
  stessi esercizi, stessi campi e valori (reps, meters, kg, box, ergoPace, speed, exTime, intensity,
  intervals, poi, incremento, aumento, timecap, notes, params, duration, pace, serie, recupero, durata, rir, cadenza, dettaglio). Non aggiungere, togliere o riscrivere campi di tua iniziativa.
- Se la richiesta nomina un esercizio che compare più volte ("le corse", "i run", "la slitta"),
  cambiali TUTTI. Se ne indica uno solo ("la terza corsa", "l'ultimo run", "la prima slitta"),
  cambia solo quello, contando nell'ordine degli esercizi.
- Se la richiesta aggiunge qualcosa senza dire dove, mettilo in fondo.
- Se la richiesta indica una parte per posizione ("il secondo", "l'ultimo") contali nell'ordine dell'array.
`
}

// ─── LE CATEGORIE (12/10/2026) ─────────────────────────────────────────────
//
// Richiesta del committente: «Genera con IA» su TUTTE le categorie del
// builder, comprese quelle che verranno. Fino ad allora la funzione sapeva
// scrivere solo blocchi Hyrox.
//
// 🔴 Una categoria nuova in `CATEGORIE` di CreateWorkout.jsx va aggiunta QUI
// (e in src/lib/iaCategorie.js): src/lib/__tests__/iaCategorie.test.js
// fallisce finché una delle due manca.
//
// `chiave` è dove sta il risultato nel JSON del modello e nella risposta
// all'app; `testo` vuol dire che il risultato è una stringa e non un array.

type CategoriaIA = {
  chiave: string
  testo?: boolean
  /** Come si chiamano le parti dell'allenamento, per il prompt di modifica. */
  parti: string
  istruzioni: string
}

// ─── LA SIMULAZIONE HYROX (07/12/2026) ────────────────────────────────────
//
// Richiesta del committente: «creami una simulazione di Hyrox» deve dare la
// gara intera, in ordine, senza doverla dettare stazione per stazione.
// I dati stanno qui e il testo per l'IA si genera da qui, così il test
// (iaCategorie.test.js) controlla ordine, distanze e pesi.
// Pesi in kg, slitta compresa; Farmers Carry = il peso di UN attrezzo.
// Valori approvati dal committente il 07/12/2026.

export const SIMULAZIONE_HYROX = [
  { name: 'SkiErg', campo: 'meters', valore: '1000m', quanto: '1000m' },
  { name: 'Sled Push', campo: 'meters', valore: '50m', quanto: '50m' },
  { name: 'Sled Pull', campo: 'meters', valore: '50m', quanto: '50m' },
  { name: 'Burpees Broad Jumps', campo: 'meters', valore: '80m', quanto: '80m' },
  { name: 'Rowing', campo: 'meters', valore: '1000m', quanto: '1000m' },
  { name: 'Farmers Carry', campo: 'meters', valore: '200m', quanto: '200m' },
  { name: 'Sandbag Lunges', campo: 'meters', valore: '100m', quanto: '100m' },
  { name: 'Wall Balls', campo: 'reps', valore: '100', quanto: '100 reps' },
] as const

export const PESI_SIMULAZIONE: Record<string, Record<string, string>> = {
  'Open uomo': { 'Sled Push': '152', 'Sled Pull': '103', 'Farmers Carry': '24', 'Sandbag Lunges': '20', 'Wall Balls': '6' },
  'Open donna': { 'Sled Push': '102', 'Sled Pull': '78', 'Farmers Carry': '16', 'Sandbag Lunges': '10', 'Wall Balls': '4' },
  'Pro uomo': { 'Sled Push': '202', 'Sled Pull': '153', 'Farmers Carry': '32', 'Sandbag Lunges': '30', 'Wall Balls': '9' },
  'Pro donna': { 'Sled Push': '152', 'Sled Pull': '103', 'Farmers Carry': '24', 'Sandbag Lunges': '20', 'Wall Balls': '6' },
}

const ISTRUZIONI_SIMULAZIONE = `
SIMULAZIONE HYROX: se la richiesta dice "simulazione", "simulazione gara", "Hyrox completo",
"gara completa", "race sim" o simili, scrivi la GARA HYROX in UN SOLO blocco "For Time",
con "params": { "timecap": "120:00" } se il tempo non è detto (niente "rounds").
Gli esercizi sono 16, in QUEST'ORDINE ESATTO, una corsa prima di ogni stazione:
${SIMULAZIONE_HYROX.map((s, i) => `${i + 1}. Run 1000m → ${s.name} ${s.quanto}`).join('\n')}
Ogni corsa è { "name": "Run", "meters": "1000m" }. Le stazioni usano "meters", tranne
Wall Balls che usa "reps": "100". Scrivi ogni esercizio una volta, nell'ordine.

PESI ("kg", stringa senza unità) secondo la categoria detta dal coach; se non la dice, Open uomo:
${Object.entries(PESI_SIMULAZIONE).map(([cat, pesi]) => `- ${cat}: ${Object.entries(pesi).map(([n, kg]) => `${n} ${kg}`).join(', ')}`).join('\n')}
Sled Push e Sled Pull: il peso comprende la slitta. Farmers Carry: "kg" è il peso di UN
kettlebell, e nelle "notes" scrivi "2 kettlebell". SkiErg, Burpees Broad Jumps, Rowing e Run non hanno "kg".

SIMULAZIONE PARZIALE: "mezza simulazione" = le prime 4 coppie corsa + stazione; "seconda metà"
o "ultime 4 stazioni" = le coppie dalla 5 alla 8; "dalla stazione X alla Y" = quelle coppie.
Se cambia la lunghezza delle corse ("corse da 500", "run da 800 metri") cambia TUTTE le corse.
Se dice altre distanze o ripetizioni di una stazione ("wall ball 75", "slitta 25 metri") usa quelle.

INTENSITÀ nella simulazione: corse "7", stazioni "8", Wall Balls "9".
`

const ISTRUZIONI_HYROX = `
Traduci questo workout dettato a voce in un array JSON compatibile con l'app di fitness.
Tipi di blocco ammessi: "WarmUp", "Cash In", "ON/OFF", "EMOM", "AMRAP", "For Time", "Interval", "Rest", "Cash Out".
Devi restituire ESCLUSIVAMENTE la struttura JSON.

INTENSITÀ: ogni esercizio DEVE avere il campo "intensity", una stringa con un intero da "1" a "10" (scala RPE).
- Se l'utente la dice (es. "a intensità 8", "RPE 7", "al massimo", "facile"), usa quella.
- Se non la dice, stimala tu dal contesto: riscaldamento e Cash In leggeri 3-5, lavoro centrale 6-8,
  For Time / AMRAP brevi o "all out" 8-10, defaticamento e Cash Out 3-5.
- Non mettere mai "intensity" sull'esercizio "Rest".

NOMI DEGLI ESERCIZI: gli ergometri si scrivono ESATTAMENTE così, senza spazi o varianti:
"SkiErg", "Rowing", "Assault Bike", "Echo Bike", "TrueForm Runner", "Curve Treadmill"
(mai "Ski Erg", "Ski", "Row", "Rower", "Air Bike"). Per un ergometro usa "meters": in metri
(es. "500m") oppure in CALORIE, scritte "N cal" nello stesso campo (es. "meters": "15 cal"), quando
l'utente parla di calorie ("20 cal di bike", "15 calorie al row") o quando su bike e Echo Bike le
calorie sono la misura naturale. Mai metri e calorie insieme. Se c'è un passo, "ergoPace"
(es. "2:00 /500m").
Le stazioni Hyrox si scrivono "Sled Push", "Sled Pull", "Burpees Broad Jumps", "Farmers Carry",
"Sandbag Lunges", "Wall Balls", "Run".

ALTEZZA DELLA BOX: "Box Jump" e "Burpees Box Jump" (burpee seguito dal salto sulla box) hanno il
campo "box" = l'altezza della box in centimetri, stringa senza unità ("50", "60", "75"; gli standard
sono 50, 60 e 75). Mettilo solo se l'utente dice l'altezza (es. "box jump da 60", "box a 75 cm");
altrimenti non scriverlo. "box" esiste solo su questi due esercizi, e non usare "kg" per l'altezza.
Esempio: { "name": "Burpees Box Jump", "reps": "10", "box": "60", "intensity": "8" }

STAZIONI CONTINUE NEGLI EMOM: in un EMOM ogni esercizio vale UN intervallo, nell'ordine.
Se l'utente dice che un esercizio occupa più intervalli di fila (es. "minuti 2-3 sled push",
"dal minuto 4 al 6 rowing", "sled push per due minuti"), scrivi quell'esercizio UNA SOLA VOLTA
con il campo "intervals" = quanti intervalli dura, come stringa ("2", "3"…, massimo "5").
- NON ripetere l'esercizio in più righe: due righe uguali sono due esercizi separati.
- Senza indicazioni di più minuti non mettere "intervals" (vale 1).
- "intervals" esiste solo nei blocchi "EMOM".
- "rounds" dell'EMOM resta il numero TOTALE di intervalli (minuti), stazioni lunghe comprese.

NEL TEMPO CHE RESTA (EMOM e ON/OFF): se l'utente dice di fare un numero fisso di un esercizio e,
nel tempo che resta dell'intervallo (o dell'ON), un altro esercizio (es. "20 burpees e nel tempo
che resta wall ball", "15 kettlebell swing, poi max double unders fino al minuto"), scrivi UNA SOLA
riga con il primo esercizio e il campo "poi" = il secondo esercizio, con "reps": "Max" se non è
indicata una quantità (oppure "meters" se è a distanza).
Esempio: { "name": "Burpees", "reps": "20", "intensity": "8", "poi": { "name": "Wall Balls", "reps": "Max", "kg": "6" } }
- NON scrivere il secondo esercizio come riga separata: varrebbe un intervallo suo.
- "poi" esiste solo nei blocchi "EMOM" e "ON/OFF", ha solo name, reps/meters/exTime, kg, ergoPace.

ON/OFF: "rounds" sono i GIRI DEL CIRCUITO, non gli intervalli. Ogni giro fa TUTTI gli esercizi
del blocco, un ON + un OFF ciascuno: con 7 esercizi e "rounds": "4" sono 28 intervalli.
Esempio: "50 on 10 off, 4 giri di 7 esercizi" → "params": { "on": "0:50", "off": "0:10", "rounds": "4" }.
- Nell'ON/OFF si lavora per TUTTO l'ON: ogni esercizio ha "reps": "Max" (o "meters": "Max" per
  ergometri, corsa e distanze), A MENO CHE l'utente non dica un numero ("12 burpees", "200 m di row").
  Non inventare ripetizioni o metri che l'utente non ha detto.
  Esempio: { "name": "Burpees", "reps": "Max", "intensity": "8" }, { "name": "Rowing", "meters": "Max", "intensity": "7" }

FOR TIME: è sempre a TEMPO (time cap): "params": { "timecap": "20:00" } (stringa m:ss). Se il tempo
non è detto, usa "20:00". Se la richiesta dice quante volte ripetere gli esercizi ("4 giri", "3 rounds
for time", "RFT x5"), aggiungi "rounds" = quel numero: "params": { "timecap": "20:00", "rounds": "4" },
e scrivi gli esercizi UNA volta sola. Senza un numero di giri detto, non scrivere "rounds".
Con "incremento" non scrivere mai "rounds".

INCREMENTO A OGNI GIRO (solo "For Time" e "AMRAP"): si lavora per un tempo fisso; finito il giro
di esercizi si ricomincia dal primo con le quantità aumentate, fino allo scadere del tempo
(es. "for time 20 minuti: 200 metri di ski e 20 wall ball, ogni giro +100 metri e +10 ripetizioni").
NON è un numero di giri: non scrivere i giri successivi, scrivi SOLO il primo giro.
- Sul blocco metti "incremento": true.
- Ogni esercizio che sale ha "aumento" = di quanto sale a ogni giro, stringa intera nella sua unità:
  metri se l'esercizio è in "meters" a metri, calorie se è in "meters" a calorie ("20 cal" → "aumento": "5"),
  ripetizioni se è in "reps" ("100", "10"; negativo se scende).
  Un esercizio che resta uguale non ha "aumento".
- Il tempo è quello del blocco: "timecap" nel "For Time", "duration" nell'"AMRAP".
Esempio: { "type": "For Time", "incremento": true, "params": { "timecap": "20:00" },
  "exercises": [
    { "name": "SkiErg", "meters": "200m", "intensity": "8", "aumento": "100" },
    { "name": "Wall Balls", "reps": "20", "kg": "6", "intensity": "8", "aumento": "10" } ] }
${ISTRUZIONI_SIMULAZIONE}
Esempio di struttura richiesta:
[
  {
    "type": "EMOM",
    "params": { "interval": "1:00", "rounds": "12" },
    "exercises": [
      { "name": "Burpees", "reps": "15", "intensity": "8" },
      { "name": "Sled Push", "meters": "50m", "kg": "100", "intensity": "8", "intervals": "2" },
      { "name": "Rowing", "meters": "250m", "intensity": "7" }
    ]
  }
]
`

const ISTRUZIONI_CORSA = `
Traduci questo allenamento di CORSA dettato a voce in un array JSON di FASI, compatibile con l'app di fitness.
Devi restituire ESCLUSIVAMENTE la struttura JSON.

Tipi di fase ammessi ("type"): "warmup" (riscaldamento), "run" (corsa), "recover" (recupero),
"cooldown" (defaticamento), "repeat" (ripetute).

FASE SEMPLICE (warmup, run, recover, cooldown):
- "duration": un tempo ("10 min", "30 sec") OPPURE una distanza ("400m", "5 km", "1.5 km").
- "pace": un ritmo "m:ss /km" (da "2:00 /km" a "10:00 /km") oppure una zona fra
  "Libero", "Camminata", "Da fermo", "Z1", "Z2", "Z3", "Z4", "Z5", "All out", "Gara".
  "Da fermo" è la pausa senza correre né camminare ("recupero da fermo", "pausa ferma").
- "paceMax": solo se il ritmo è una forbice (es. 4:30-4:40 → "pace": "4:30 /km", "paceMax": "4:40 /km").
- "intensity": stringa con un intero da "1" a "10".
- "notes": facoltativo.

RISCALDAMENTO IN BICI O PRE-RUN: "modo" vale solo sul "warmup" (mai sulle altre fasi).
- "modo": "bike" se il riscaldamento si fa in bici o cyclette: "duration" SOLO a tempo
  ("10 min"), "pace" solo una zona fra "Libero", "Z1", "Z2", "Z3", "Z4", "Z5".
- "modo": "prerun" per andature, skip, mobilità, attivazione prima di correre: "duration" SOLO a
  tempo, niente "pace", gli esercizi scritti in "notes".
- Un riscaldamento di corsa normale non ha "modo".

RIPETUTE ("type": "repeat"), es. "8 x 400 metri a 3:45 recupero 1 minuto":
- "rounds": quante volte ("8").
- "runDuration", "runPace", "runPaceMax", "runIntensity": il tratto veloce, stesse regole di sopra.
- "recDuration", "recPace", "recPaceMax", "recIntensity": il recupero. Se l'utente non dice il
  recupero, "recDuration" resta "" (non inventarlo).
- "parti": SEMPRE, tutti i tratti di UNA ripetizione in ordine, anche più di due e anche senza
  recupero: es. "3 volte 4 minuti in Z3 e 3 minuti in Z2" → due tratti di corsa.
  Ogni tratto: { "tipo": "run" | "recover", "duration", "pace", "paceMax", "intensity" }.
  "run*" e "rec*" restano comunque i primi due tratti (il secondo anche se è una corsa).

ALLUNGHI (es. "6 allunghi da 80 metri", "strides", "4 allunghi progressivi"): sono RIPETUTE con in più
"allunghi": true, mai un "type" nuovo. Tratti brevi e svelti, di solito 60-150 metri (o 15-25 secondi)
a "Z5" con intensità 8, e il ritorno camminando o di corsa lenta. Se l'utente non dice il recupero,
metti come secondo tratto { "tipo": "recover", "duration": "1 min", "pace": "Camminata", "intensity": "2" }.
Se non dice quante volte, "rounds" è "6". "allunghi": true va SOLO su "type": "repeat"; delle ripetute
normali (400m, 1000m, a ritmo) non sono allunghi.

INTENSITÀ: se l'utente non la dice, stimala: riscaldamento e defaticamento 3-4, corsa lenta/Z2 4-5,
medio/soglia 6-7, ripetute veloci 8-9, all out 10, recuperi 2-3.
Non inventare fasi che l'utente non ha chiesto, salvo riscaldamento e defaticamento quando chiede
un allenamento completo senza dettagliarlo.

Esempio di struttura richiesta:
[
  { "type": "warmup", "duration": "15 min", "pace": "Z1", "intensity": "3" },
  { "type": "repeat", "rounds": "8", "runDuration": "400m", "runPace": "3:45 /km", "runIntensity": "8",
    "recDuration": "1 min", "recPace": "Da fermo", "recIntensity": "2",
    "parti": [
      { "tipo": "run", "duration": "400m", "pace": "3:45 /km", "intensity": "8" },
      { "tipo": "recover", "duration": "1 min", "pace": "Da fermo", "intensity": "2" }
    ] },
  { "type": "repeat", "allunghi": true, "rounds": "6", "runDuration": "80m", "runPace": "Z5", "runIntensity": "8",
    "recDuration": "1 min", "recPace": "Camminata", "recIntensity": "2",
    "parti": [
      { "tipo": "run", "duration": "80m", "pace": "Z5", "intensity": "8" },
      { "tipo": "recover", "duration": "1 min", "pace": "Camminata", "intensity": "2" }
    ] },
  { "type": "run", "duration": "5 km", "pace": "4:30 /km", "paceMax": "4:40 /km", "intensity": "6" },
  { "type": "cooldown", "duration": "10 min", "pace": "Libero", "intensity": "3" }
]
`

const ISTRUZIONI_GYM = `
Traduci questo allenamento in PALESTRA (scheda con esercizi, serie, ripetizioni e carichi) dettato a voce
in un array JSON di GRUPPI, compatibile con l'app di fitness. Devi restituire ESCLUSIVAMENTE la struttura JSON.

Un GRUPPO è un esercizio singolo oppure più esercizi fatti di fila senza pausa (superserie, triserie, circuito).
Campi del gruppo:
- "fase": "riscaldamento", "principale" oppure "defaticamento".
- "serie": quante serie (per un gruppo con più esercizi: quanti giri), stringa ("4").
- "recupero": il recupero dopo ogni serie o giro, "m:ss" ("1:30", "0:45", "2:00"). "" se non c'è.
- "note": facoltativo.
- "esercizi": array di uno o più esercizi.

Campi dell'esercizio:
- "name": il nome in ITALIANO come si scrive su una scheda, generico e senza marchi
  (es. "Panca piana con bilanciere", "Panca inclinata con manubri", "Lat machine avanti", "Pulley basso",
  "Rematore con manubrio", "Squat con bilanciere", "Leg press", "Leg extension", "Leg curl sdraiato",
  "Stacco rumeno", "Hip thrust con bilanciere", "Military press", "Alzate laterali con manubri",
  "Curl con manubri", "Curl a martello", "Push down con corda", "French press con bilanciere EZ",
  "Croci ai cavi", "Chest press", "Trazioni alla sbarra", "Calf raise in piedi", "Crunch", "Plank",
  "Tapis roulant", "Cyclette", "Ellittica", "Vogatore", "Stretching", "Mobilità articolare").
- "reps": le ripetizioni come stringa: "10", un intervallo "8-12", oppure "Max" (a cedimento).
- "durata": SOLO per esercizi a tempo (plank, cardio, stretching, mobilità), "m:ss" ("0:30", "10:00"). Senza "reps".
- "kg": il carico come stringa con l'unità ("60 kg"). "" per corpo libero o se non detto.
- "rir": facoltativo, ripetizioni in riserva ("2").
- "cadenza": facoltativo ("3-1-1-0").
- "notes": facoltativo.
- "dettaglio": SOLO se le serie sono diverse fra loro (piramidale, serie di riscaldamento, drop set), e solo in
  un gruppo con UN esercizio: un array di serie { "tipo": "normale"|"riscaldamento"|"drop"|"cedimento",
  "reps": "12", "kg": "60 kg" }. In quel caso "serie" è il numero di righe del dettaglio.

Non inventare carichi che l'utente non ha detto: lascia "kg" vuoto. Se non dice le ripetizioni di un esercizio a
ripetizioni, usa "10". Se non dice serie, usa "3" nella parte principale e "1" nel riscaldamento e defaticamento.
Se non dice il recupero, usa "1:30" nella parte principale e "" altrove. Aggiungi riscaldamento e defaticamento
solo se l'utente li chiede o chiede una seduta completa.

Esempio di struttura richiesta:
[
  { "fase": "riscaldamento", "serie": "1", "recupero": "", "esercizi": [ { "name": "Tapis roulant", "durata": "10:00" } ] },
  { "fase": "principale", "serie": "4", "recupero": "2:00", "esercizi": [ { "name": "Panca piana con bilanciere", "reps": "8", "kg": "70 kg", "rir": "2" } ] },
  { "fase": "principale", "serie": "3", "recupero": "1:30", "esercizi": [
      { "name": "Push down con corda", "reps": "12", "kg": "25 kg" },
      { "name": "French press con bilanciere EZ", "reps": "10", "kg": "20 kg" } ] },
  { "fase": "principale", "serie": "4", "recupero": "1:30", "esercizi": [ { "name": "Squat con bilanciere", "dettaglio": [
      { "tipo": "riscaldamento", "reps": "10", "kg": "40 kg" }, { "tipo": "normale", "reps": "8", "kg": "80 kg" },
      { "tipo": "normale", "reps": "6", "kg": "90 kg" }, { "tipo": "drop", "reps": "10", "kg": "60 kg" } ] } ] }
]
`

const ISTRUZIONI_CUSTOM = `
Scrivi la DESCRIZIONE di un allenamento a partire da quello che il coach detta a voce.
La descrizione la legge l'atleta: italiano chiaro, in seconda persona, una riga per esercizio o parte
(riscaldamento, parte centrale, defaticamento), con serie, ripetizioni, tempi, carichi e recuperi
quando il coach li dice. Niente markdown (niente asterischi né cancelletti), niente saluti né
introduzioni. Non inventare numeri che il coach non ha detto.
Restituisci ESCLUSIVAMENTE un oggetto JSON della forma {"testo": "..."}, con gli a capo come \\n.
`

export const CATEGORIE_IA: Record<string, CategoriaIA> = {
  Hyrox: { chiave: 'blocks', parti: 'blocchi', istruzioni: ISTRUZIONI_HYROX },
  Running: { chiave: 'steps', parti: 'fasi', istruzioni: ISTRUZIONI_CORSA },
  Gym: { chiave: 'gym', parti: 'gruppi', istruzioni: ISTRUZIONI_GYM },
  Custom: { chiave: 'testo', testo: true, parti: 'descrizione', istruzioni: ISTRUZIONI_CUSTOM },
}

/**
 * La categoria di una richiesta. Senza `categoria` è Hyrox: è quello che
 * mandava l'app fino al 12/10/2026, e un'app vecchia deve continuare a
 * ricevere blocchi. Una categoria sconosciuta torna `null`: meglio un errore
 * che dei blocchi Hyrox dentro un allenamento che non li sa mostrare.
 */
export function categoriaIA(nome: unknown): string | null {
  if (nome === undefined || nome === null || nome === '') return 'Hyrox'
  return typeof nome === 'string' && Object.hasOwn(CATEGORIE_IA, nome) ? nome : null
}

/** Il prompt intero: le istruzioni della categoria, l'eventuale modifica e il testo del coach. */
export function promptCategoria(categoria: string, prompt: string, attuali?: unknown): string {
  const c = CATEGORIE_IA[categoria]
  const modifica = istruzioniModifica(attuali, categoria)
  return `${c.istruzioni}
${modifica ?? ''}
Testo dettato dall'utente: "${prompt}"
`
}

/** Il risultato di una categoria da un testo JSON. Altrimenti null. */
export function risultatoDaTesto(testo: string, categoria: string): unknown[] | string | null {
  const c = CATEGORIE_IA[categoria]
  try {
    const pulito = String(testo || '').replace(/```json/gi, '').replace(/```/g, '').trim()
    const dati = JSON.parse(pulito)
    if (c.testo) {
      const t = typeof dati === 'string' ? dati : dati?.[c.chiave]
      return typeof t === 'string' && t.trim() ? t.trim() : null
    }
    if (Array.isArray(dati)) return dati
    if (dati && Array.isArray(dati[c.chiave])) return dati[c.chiave]
    return null
  } catch {
    return null
  }
}

/** La richiesta a Groq per una categoria: stesso prompt, risposta in JSON. */
export function richiestaGroq(prompt: string, modello: string, categoria: string) {
  const c = CATEGORIE_IA[categoria]
  const forma = c.testo
    ? `{"${c.chiave}": "..."}, con il testo dentro "${c.chiave}"`
    : `{"${c.chiave}": [ ... ]}, con l'array dentro "${c.chiave}"`
  return {
    model: modello,
    temperature: 0.2,
    // La modalità JSON di Groq vuole un OGGETTO, non un array.
    response_format: { type: 'json_object' },
    messages: [{ role: 'user', content: `${prompt}\n\nRestituisci un oggetto JSON della forma ${forma}.` }],
  }
}

// ─── LA MODALITÀ «MOSSE» (06/12/2026) ──────────────────────────────────────
//
// «Duplica settimana con IA»: il coach dice a parole cosa cambiare nella
// settimana copiata, e l'IA NON riscrive i workout: restituisce un elenco di
// mosse piccole che l'app applica una per una (src/lib/mosseSettimana.js, che
// è il contratto di questo formato) scartando quelle che non si possono fare.

/** Oltre questo numero le mosse si tagliano (e `mosseDaTesto` dice quante): «+10% su tutta la settimana» ne vuole una per campo. */
export const MASSIMO_MOSSE = 200

/** Oltre questa lunghezza la settimana non si manda all'IA (come i blocchi attuali). */
export const LUNGHEZZA_MASSIMA_SETTIMANA = 60000

export function promptMosse(settimana: unknown, frase: string): string {
  return `
Sei l'assistente di un coach. Ha COPIATO una settimana di allenamenti e ti dice a parole cosa cambiare.
NON riscrivere i workout: restituisci un elenco di MOSSE, piccole e precise, che l'app applicherà sulla copia.
Rispondi ESCLUSIVAMENTE con un oggetto JSON della forma {"mosse": [ ... ]}, senza testo attorno.

LA SETTIMANA (JSON): un elenco di workout, ognuno { "giorno", "seduta"?, "categoria", "contenuto" }. "giorno" va da 0
(lunedì) a 6 (domenica); "categoria" è "Hyrox", "Running" o "Gym"; "contenuto" è l'elenco delle parti del workout, senza id.
Se in un giorno c'è più di un workout hanno "seduta" 0, 1, 2… nell'ordine:
${JSON.stringify(settimana)}

COME CI SI RIFERISCE A UNA COSA (indici che partono da 0, sempre riferiti alla settimana qui sopra, mai a come
diventa dopo le tue mosse):
- "giorno": il giorno 0..6.
- "seduta": se il workout su cui agisci ha "seduta" nel JSON qui sopra, copia quel numero identico in ogni mossa su quel
  workout (0 = il primo del giorno). Se nel JSON non c'è, non scriverla: quel giorno ha un solo workout.
- "blocco": la posizione dell'elemento dentro "contenuto" di quel workout (0 = il primo elemento di "contenuto"). Per
  "Hyrox" è un blocco, per "Running" una fase, per "Gym" un gruppo.
- "esercizio": la posizione dell'esercizio dentro quell'elemento di "contenuto": in "exercises" per "Hyrox", in
  "esercizi" per "Gym". In una RIPETUTA ("type": "repeat") di "Running" è la posizione del TRATTO di una ripetizione,
  nell'ordine di "parti" (0 = il primo, di solito la corsa veloce, 1 = il secondo, di solito il recupero): serve per
  durata, ritmo e intensità del tratto.

LE MOSSE (usa solo queste cinque):
1. { "tipo": "valore", "giorno", "seduta"?, "blocco", "esercizio"?, "campo", "percento"?, "valore"? }
   Cambia UN numero. "campo" è il nome del campo come compare nel JSON della settimana (es. "reps", "meters", "kg",
   "intensity", "ergoPace", "speed", "exTime", "rounds", "duration", "pace", "recupero", "serie", "rir", "notes").
   Nei parametri di un blocco Hyrox (senza "esercizio") "campo" è uno di "duration", "on", "off", "interval", "rounds",
   "rest", "timecap". Senza "esercizio" in una fase singola di corsa il campo è della fase stessa.
   - Per una variazione in PERCENTUALE ("+10%", "alza del 20%", "meno 15%") scrivi "percento" (10, 20, -15): è il numero
     con segno. NON calcolare tu il valore nuovo: lo calcola l'app. Mai scrivere insieme "percento" e "valore".
   - Per un valore detto per intero ("intensità 8", "recupero 2:00", "ritmo 4:10 /km") scrivi "valore" come stringa.
   - Le ZONE (Z1-Z5, Libero, Camminata, Da fermo, All out, Gara) e "Max" non si cambiano in percentuale: si cambiano
     solo con un "valore" esplicito, e solo se il coach lo dice.
2. { "tipo": "esercizio", "giorno", "seduta"?, "blocco", "esercizio", "nome" }
   Sostituisce un esercizio con un altro ("la slitta diventa burpees"). "nome" è SOLO uno dei nomi ammessi qui sotto,
   scritto identico. Non vale per la corsa.
3. { "tipo": "tipo", "giorno", "seduta"?, "blocco", "nuovo" }
   Cambia il tipo del blocco o della fase. Hyrox: "WarmUp", "Cash In", "ON/OFF", "EMOM", "AMRAP", "For Time", "Interval",
   "Rest", "Cash Out". Running: "warmup", "run", "recover", "cooldown", "repeat". Gym: la fase del gruppo,
   "riscaldamento", "principale", "defaticamento".
4. { "tipo": "aggiungi", "giorno", "seduta"?, "blocco"?, "dopo"?, "elemento" }
   Aggiunge qualcosa. Con "blocco" aggiunge un ESERCIZIO (o, in una ripetuta di corsa, un TRATTO) a quel blocco; senza
   "blocco" aggiunge un blocco, una fase o un gruppo intero. "dopo" è la posizione dopo cui metterlo (-1 = in testa);
   senza "dopo" va in fondo. "elemento" ha lo stesso formato dei workout della settimana qui sopra, senza id:
   - blocco Hyrox: { "type": <tipo>, "params": {...}, "exercises": [ { "name", "reps" | "meters", "kg", "intensity" } ] }
   - fase di corsa: { "type": <tipo>, "duration", "pace", "intensity" }; ripetuta: "rounds" e "parti": [ { "tipo": "run" | "recover", "duration", "pace", "intensity" } ]; allunghi: una ripetuta con in più "allunghi": true
   - gruppo Gym: { "fase": <fase>, "serie", "recupero", "esercizi": [ { "name", "reps" | "durata", "kg" } ] }
   - tratto di ripetuta (con "blocco"): { "tipo": "run" | "recover", "duration", "pace", "intensity" }
   Quello che aggiungi DEVE dire il suo tipo: "type" per un blocco o una fase, "fase" per un gruppo Gym, "tipo" per un
   tratto. Un tipo mancante o sconosciuto fa scartare la mossa.
5. { "tipo": "togli", "giorno", "seduta"?, "blocco", "esercizio"? }
   Toglie un blocco, una fase o un gruppo; con "esercizio" toglie solo quell'esercizio (o quel tratto).

REGOLE
- NON inventare workout né giorni: agisci solo su giorni e workout che esistono nella settimana qui sopra. Se la
  richiesta parla di un giorno senza workout, non fare niente per quel giorno.
- Una richiesta generale ("+10% di intensità in tutta la settimana") vale per ogni elemento che ha quel campo: una mossa
  "valore" per ciascuno, nel giorno e nel blocco giusti. Salta quelli che il campo non ce l'hanno.
- Fai solo ciò che il coach chiede: niente mosse di tua iniziativa. Se non c'è niente da fare, rispondi {"mosse": []}.
- I campi facoltativi che non servono si omettono (oppure si scrivono null).
- Al massimo ${MASSIMO_MOSSE} mosse; se la richiesta ne vorrebbe di più, scegli le più importanti.
- Ciò che l'app non può fare viene scartato e comunicato al coach: non ti serve aggirarlo.

NOMI DEGLI ESERCIZI AMMESSI (per le mosse "esercizio" e "aggiungi"; scrivi il nome ESATTAMENTE come sta qui, mai uno diverso):
Hyrox: ${ESERCIZI_HYROX_AMMESSI.join(', ')}.
Gym: ${ESERCIZI_GYM_AMMESSI.join(', ')}.

Richiesta del coach: "${frase}"
`
}

/**
 * Le mosse da un testo JSON: `{ "mosse": [...] }` o un array. Voci non oggetto
 * scartate; oltre MASSIMO_MOSSE si taglia e `troncate` dice quante sono state
 * tagliate (0 se nessuna), così l'app può avvisare il coach. Illeggibile → null.
 */
export function mosseDaTesto(testo: unknown): { mosse: Record<string, unknown>[]; troncate: number } | null {
  try {
    const pulito = String(testo || '').replace(/```json/gi, '').replace(/```/g, '').trim()
    const dati = JSON.parse(pulito)
    const lista = Array.isArray(dati) ? dati : Array.isArray(dati?.mosse) ? dati.mosse : null
    if (!lista) return null
    const oggetti = lista.filter((m: unknown) => m && typeof m === 'object' && !Array.isArray(m))
    return { mosse: oggetti.slice(0, MASSIMO_MOSSE), troncate: Math.max(0, oggetti.length - MASSIMO_MOSSE) }
  } catch {
    return null
  }
}

/** La richiesta a Groq per le mosse: stesso prompt, risposta in JSON (oggetto, come vuole la modalità JSON). */
export function richiestaMosseGroq(prompt: string, modello: string) {
  return {
    model: modello,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [{ role: 'user', content: `${prompt}\n\nRestituisci un oggetto JSON della forma {"mosse": [ ... ]}, con le mosse dentro "mosse".` }],
  }
}

// ──────────────────────────────────────────────────────────────────────────
// «Prepara più workout con IA» (08/12/2026): una frase del coach (scritta o
// detta) diventa fino a 7 workout, ciascuno col suo giorno e la sua categoria.
// Il contenuto ha lo stesso formato della chiave della categoria (blocks,
// steps, gym, testo), quindi ogni categoria nuova entra da sola da CATEGORIE_IA.

/** Oltre questo numero i workout si tagliano (e `piuDaTesto` dice quanti). */
export const MASSIMO_WORKOUT_PIU = 7

/** Oltre questa lunghezza la richiesta non si manda all'IA. */
export const LUNGHEZZA_MASSIMA_FRASE = 4000

const GIORNI_SETTIMANA = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato']

/** Il giorno della settimana, in italiano, di una data yyyy-MM-dd. */
function giornoDellaSettimana(data: string): string {
  const [a, m, g] = data.split('-').map(Number)
  return GIORNI_SETTIMANA[new Date(Date.UTC(a, m - 1, g)).getUTCDay()] ?? ''
}

export function promptPiu(frase: string, oggi: string): string {
  const categorie = Object.entries(CATEGORIE_IA)
    .map(([nome, c]) => `=== Categoria "${nome}": il campo "contenuto" ha la forma di "${c.chiave}" ===\n${c.istruzioni}`)
    .join('\n')
  const formaContenuto = Object.entries(CATEGORIE_IA)
    .map(([nome, c]) => (c.testo ? `per ${nome}: {"${c.chiave}":"…"}` : `per ${nome}: un array (${c.chiave})`))
    .join('; ')
  return `
Sei l'assistente di un coach. Il coach descrive a parole UNO O PIÙ allenamenti, ciascuno per un giorno.
Prepara un workout per ognuno, scegliendo la categoria giusta fra ${Object.keys(CATEGORIE_IA).join(', ')}.
Oggi è ${giornoDellaSettimana(oggi)} ${oggi} (yyyy-MM-dd).

Per ogni categoria, ecco come si scrive il suo contenuto:
${categorie}
Le indicazioni di formato dentro ogni categoria valgono solo per il campo "contenuto": la risposta resta l'oggetto JSON descritto in fondo.

REGOLE
- Copia alla lettera numeri, esercizi, pesi e tempi che il coach ha detto; completa solo quello che manca.
- In "aggiunte" elenca, una riga ciascuna, ogni cosa che hai aggiunto tu e che il coach non ha detto.
- Un giorno della settimana nominato (es. «martedì») è il PROSSIMO da oggi, oggi escluso.
- Se il coach non dice il giorno, scegli tu le date dal giorno dopo oggi, distribuite su giorni diversi, e metti "giornoDaIA": true; altrimenti false.
- Mai più di ${MASSIMO_WORKOUT_PIU} workout. Ciò che non riesci a capire o a fare va in "nonCapito", una riga ciascuna.
- "frase" è il pezzo della richiesta da cui nasce quel workout.

FORMATO DI RISPOSTA: ESCLUSIVAMENTE un oggetto JSON
{"workout":[{"data":"yyyy-MM-dd","categoria":"${Object.keys(CATEGORIE_IA).join('|')}","titolo":"","frase":"<pezzo della richiesta>","contenuto":<${formaContenuto}>,"aggiunte":["…"],"giornoDaIA":false}],"nonCapito":["…"]}

Richiesta del coach: "${frase}"
`
}

/**
 * I workout da un testo JSON `{ "workout": [...], "nonCapito": [...] }`.
 * Oltre MASSIMO_WORKOUT_PIU si taglia e `troncati` dice quanti. Illeggibile → null.
 * Le voci che non sono oggetti non spariscono in silenzio: si contano in
 * `nonCapito` («N workout illeggibili», 09/12/2026).
 */
export function piuDaTesto(testo: unknown): { workout: Record<string, unknown>[]; nonCapito: string[]; troncati: number } | null {
  try {
    const pulito = String(testo || '').replace(/```json/gi, '').replace(/```/g, '').trim()
    const dati = JSON.parse(pulito)
    if (!Array.isArray(dati?.workout)) return null
    const oggetti = dati.workout.filter((w: unknown) => w && typeof w === 'object' && !Array.isArray(w))
    const nonCapito = Array.isArray(dati.nonCapito) ? dati.nonCapito.filter((s: unknown) => typeof s === 'string') : []
    const illeggibili = dati.workout.length - oggetti.length
    if (illeggibili > 0) nonCapito.push(`${illeggibili} workout ${illeggibili === 1 ? 'illeggibile' : 'illeggibili'}`)
    return { workout: oggetti.slice(0, MASSIMO_WORKOUT_PIU), nonCapito, troncati: Math.max(0, oggetti.length - MASSIMO_WORKOUT_PIU) }
  } catch {
    return null
  }
}

/** La richiesta a Groq per «più workout»: stesso prompt, risposta in JSON. */
export function richiestaPiuGroq(prompt: string, modello: string) {
  return {
    model: modello,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [{ role: 'user', content: `${prompt}\n\nRestituisci un oggetto JSON della forma {"workout": [ ... ], "nonCapito": [ ... ]}.` }],
  }
}
