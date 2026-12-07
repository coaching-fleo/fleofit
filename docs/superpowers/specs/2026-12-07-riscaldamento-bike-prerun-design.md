# Riscaldamento della corsa: Bike e Pre-run — design

> Approvato dal committente il 07/12/2026 («Sì, approvo»). Cambiamento piccolo.

## Perché
Alcuni coach hanno chiesto di poter scrivere, nei workout di **Corsa**, un riscaldamento
iniziale **in bici** e un **warm up pre-run** (andature, mobilità). Oggi il Riscaldamento
è solo corsa: tempo o distanza più un passo in min/km.

## Obiettivi
- La fase Riscaldamento della Corsa si può fare in tre modi: **Corsa** (oggi, predefinito),
  **Bike**, **Pre-run**.
- La bici è **solo** un riscaldamento iniziale (parole del committente): niente fasi bike
  nel corpo della seduta.
- Pre-run è una **fase a tempo con note** (scelta A), non una lista di esercizi.

## Non obiettivi
- Nessun blocco bike nelle ripetute, nel recupero o nel defaticamento.
- Nessuna libreria di esercizi di andature (era la scelta B, scartata).
- Nessuna migrazione: tutto vive in `workouts.sections` (schema congelato, §0-bis).

## Anti-obiettivi
- Le app già sugli Store non devono mostrare una fase vuota o senza titolo.
- I minuti in bici non devono diventare km di corsa (statistiche, scarpe).

## Approcci considerati
1. **Due tipi nuovi** (`type: 'bike'`, `type: 'prerun'`) — scartato: le app vecchie li
   mostrano senza titolo né durata (`getTypeLabel` torna `''`, la scheda non ha un ramo).
2. **Un campo `modo` sul Riscaldamento** — **scelto**: la fase resta `type: 'warmup'`,
   le app vecchie la mostrano come «Riscaldamento · 10 min @ Z2».

## Il formato
```jsonc
{ "id": 0.1, "type": "warmup", "modo": "bike" | "prerun",   // assente = corsa
  "duration": "10 min",          // bike e pre-run: SOLO tempo
  "pace": "Z2", "paceMin": "Z2", "paceMax": "-",            // bike: Libero o Z1–Z5; pre-run: vuoto
  "intensity": "3", "notes": "skip A, calciata, mobilità anche" }
```
Cambiando modo verso bike o pre-run, una durata a distanza e un passo in `/km` si
azzerano (al tempo predefinito); tornando a Corsa restano quelli che ci sono.

## Dove si vede
- **Builder** (`CreateWorkout.jsx`, `RunningStepRow`, foglio misure): selettore
  Corsa · Bike · Pre-run solo sulla fase Riscaldamento; per bike il «quanto» offre solo il
  tempo e il «passo» solo Libero/Z1–Z5; per pre-run niente passo.
- **Etichetta**: «Riscaldamento · Bike», «Riscaldamento · Pre-run» ovunque compaia il nome
  della fase (scheda, timer, TV, PDF, story/recap, anteprima, calendario, archivio).
- **Km** (`statistiche.js`, `kmScarpe.js` e simili): bike e pre-run non contano.
- **Durata stimata**: contano, col loro tempo.
- **Garmin** (`workoutGarmin.ts`): WARMUP a tempo, senza obiettivo di passo.
- **IA** (`ai-workout/regole.ts`, `blocchiIA.js`) e **«Da un testo scritto»**
  (`leggiWorkout.js`): riconoscono i due modi (es. «10' cyclette» → Bike).
- **Modelli di blocco**: il campo `modo` si salva e si rilegge con la fase.

## Lasciato a chi costruisce
- L'aspetto esatto del selettore (riusare il toggle segmentato del design system).
- Un'icona per la bici se lucide ne ha una adatta (`Bike`).
- Quali file leggono le fasi e vanno toccati: l'elenco sopra è il punto di partenza,
  il controllo va fatto con `grep` su `steps` e `'warmup'`.
