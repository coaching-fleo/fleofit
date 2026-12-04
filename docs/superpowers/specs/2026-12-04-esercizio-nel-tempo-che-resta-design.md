# «Nel tempo che resta»: due esercizi sulla stessa riga (EMOM e ON/OFF)

Approvato dal committente il 04/12/2026.

## Perché
Nell'EMOM e nell'ON/OFF il coach programma spesso «20 burpees e nel tempo che
resta del minuto un altro esercizio». Oggi ogni riga vale un intervallo (un
minuto dell'EMOM, una fase ON) e porta un esercizio solo: non c'è modo di dirlo.

## Cosa si vede
Una riga sola: **«20 Burpees + Max Wall Balls»** — in builder, scheda, PDF, TV
e nel compito della fase del timer.

## Obiettivi
- Solo in **EMOM** e **ON/OFF**.
- Il secondo esercizio si sceglie dallo stesso elenco; la quantità parte da
  **Max** ma può essere ripetizioni o metri.
- Si cambia e si toglie aprendo la riga (regola 5-ter).
- «Genera con IA» lo conosce (regola 5-bis).

## Non obiettivi
- «Da un testo scritto» (`leggiWorkout`) e il conteggio movimenti dei report.
- Più di un esercizio «di riempimento» per riga.

## Anti-obiettivi
- Timer, durata del blocco, numerazione delle stazioni non cambiano di un
  secondo: la riga resta UN intervallo (o i suoi `intervals` nell'EMOM).

## Approcci
1. **Campo `poi` dentro l'esercizio** (scelto): un oggetto esercizio
   (`{ name, reps | meters, kg, ergoPace… }`, `reps` default `"Max"`). Le app
   vecchie lo ignorano: vedono solo il primo esercizio, ma tempi giusti.
2. Due righe legate da un flag sulla seconda: scartato, le app sugli Store le
   leggerebbero come due intervalli separati (timer sbagliato).
3. Testo libero nelle note: scartato, non è un esercizio vero (niente picker,
   niente IA, niente TV).

## Il dato
`exercise.poi = { id, name, reps: "Max" | "10" | "-", meters: "200m" | "-", kg, ergoPace }`
Vale solo in EMOM e ON/OFF: fuori (anche dopo «Cambia tipo di blocco») si
ignora e si toglie al salvataggio/conversione. Niente migrazioni (jsonb).
Logica pura in `src/lib/tempoCheResta.js` (testo «A + B», validità, pulizia).

## Lasciato a chi costruisce
Posizione esatta del comando «+ Nel tempo che resta» nel foglio
dell'esercizio, riuso del picker esistente, test dove servono.
