// Dati DIMOSTRATIVI della landing /benvenuto. Non vengono dal database e non
// descrivono atleti veri: servono a far vedere i tipi di blocco, la corsa e la TV al lavoro.
// I nomi dei blocchi e il formato dei parametri sono quelli dell'app (CLAUDE.md §5).

export const COLORI = {
  hyrox: '#f1c517',
  corsa: '#0094C6',
  gym: '#14B8A6',
  ia: '#a855f7',
  riposo: '#4ade80',
}

// I nove blocchi Hyrox del builder, come li mostra la scheda dell'app: durata, parametro,
// due esercizi [nome, misura, intensità] e la forma nel tempo, a segmenti
// [durata relativa, 'lavoro' | 'riposo' | 'giro' | 'cap'].
const alterna = (n, lavoro, riposo) => Array.from({ length: n * 2 }, (_, i) => (i % 2 ? [riposo, 'riposo'] : [lavoro, 'lavoro']))
export const TIPI_BLOCCO = [
  { tipo: 'WarmUp', durata: '5:00', param: '', spiega: 'Si scalda il motore, a ritmo libero.', esercizi: [['Run', '600 m · Z2', 3], ['Rowing', '400 m · Z2', 3]], forma: [[1, 'riposo']] },
  { tipo: 'Cash In', durata: '7:00', param: '2 round · rec 1:00', spiega: 'Un pacchetto da chiudere prima del blocco centrale.', esercizi: [['SkiErg', '500 m', 7], ['Burpees Broad Jump', '10 reps', 7]], forma: [[3, 'lavoro'], [1, 'riposo'], [3, 'lavoro']] },
  { tipo: 'ON/OFF', durata: '8:00', param: '0:40 / 0:20 × 8', spiega: 'Lavoro e pausa fissi, la stazione cambia a ogni round.', esercizi: [['Wall Balls', 'Max reps · 9 kg', 8], ['Rowing', 'Max metri', 8]], forma: alterna(8, 2, 1) },
  { tipo: 'EMOM', durata: '12:00', param: 'ogni 1:00 × 12', spiega: 'Allo scoccare del minuto si riparte: quel che avanza è recupero.', esercizi: [['Wall Balls', '15 reps · 9 kg', 8], ['Burpees Broad Jump', '8 reps', 8]], forma: alterna(12, 2, 1) },
  { tipo: 'AMRAP', durata: '15:00', param: '2 esercizi', spiega: 'Più giri possibile prima che scada il tempo.', esercizi: [['Farmers Carry', '100 m · 24 kg', 8], ['SkiErg', '250 m', 8]], forma: Array.from({ length: 6 }, () => [1, 'giro']) },
  { tipo: 'For Time', durata: '12:00', param: 'time cap 12:00', spiega: 'Il prima possibile, entro il time cap.', esercizi: [['Sled Push', '50 m · 125 kg', 9], ['Wall Balls', '50 reps · 9 kg', 9]], forma: [[9, 'lavoro'], [3, 'cap']] },
  { tipo: 'Interval', durata: '12:30', param: '5 × 1:30 · rec 1:00', spiega: 'Ogni esercizio ha il suo tempo, poi si recupera.', esercizi: [['Rowing', '1:30 · 1:55 /500m', 8], ['SkiErg', '1:30 · 2:00 /500m', 8]], forma: alterna(5, 3, 2) },
  { tipo: 'Rest', durata: '2:00', param: '', spiega: 'Una pausa vera, dentro la scheda.', esercizi: [], forma: [[1, 'riposo']] },
  { tipo: 'Cash Out', durata: '4:00', param: '1 round', spiega: 'L\'ultima cosa da chiudere, a fatica alta.', esercizi: [['Rowing', '500 m', 9], ['Burpees Broad Jump', '10 reps', 9]], forma: [[1, 'lavoro']] },
]

// La ripetuta libera «3 × (4′ Z3 + 3′ Z2)» fra riscaldamento e defaticamento:
// [minuti, zona 1–5].
export const PROFILO_CORSA = [
  [12, 2], [4, 3], [3, 2], [4, 3], [3, 2], [4, 3], [3, 2], [6, 1],
]

// Il timer guidato del blocco ON/OFF: lavoro 40 s, pausa 20 s, otto round.
export const STAZIONI = [
  ['20 Wall Balls', '9 kg'],
  ['250 m SkiErg', '2:00 /500m'],
  ['10 Burpee broad jump', ''],
  ['25 m Sled push', '102 kg'],
]
