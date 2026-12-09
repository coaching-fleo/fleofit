# Giri esatti dal file FIT di Garmin — piano

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Checkbox `- [ ]`.

**Goal:** i giri e i passi di «Vedi la corsa» identici a Garmin Connect (scheda «Ripetute»), presi dal
file FIT dell'orologio invece che ricostruiti dai campioni.

**Perché (09/12/2026):** il Push `activityDetails` dà di ogni giro solo `startTimeInSeconds` (secondo
intero). `calcolaGiri` ricostruisce tempo e distanza dai campioni: il totale torna (2718 s contro
2717,8) ma i confini cadono ~1,5 s dopo (3:45 contro 3:43.7, recuperi 1:29 contro 1:30.0). E i
passi si indovinano dal ritmo (`passiDaGiri`). Il FIT ha, giro per giro, `totalTimerTime` e
`totalDistance` esatti, `intensity` (warmup/active/rest/recovery/cooldown) e `wktStepIndex`
(il passo dell'allenamento eseguito).

**Architecture:** il webhook riceve la notifica `activityFiles` (Activity API, «Activity Files» da
accendere nel portale), scarica il FIT da `callbackURL` col token dell'atleta, lo decodifica con
`@garmin/fitsdk`, tiene SOLO i giri (niente GPS, niente campioni) e li scrive in
`garmin_attivita.dati.dettagli.giri` con `giri_fonte: 'fit'`. Il Push `activityDetails` non li
sovrascrive più. L'app raggruppa per `step` quando c'è, se no resta `passiDaGiri`.

**Tech Stack:** Deno Edge Function, `npm:@garmin/fitsdk@21.223.0` (licenza FIT di Garmin: uso
interno nel nostro software, nessuna ridistribuzione), Vitest.

## Global Constraints
- Schema congelato: niente migrazioni. Tutto in `dati.dettagli` (jsonb esistente).
- Dal FIT si salvano solo i giri: mai coordinate, mai campioni, mai il file.
- Il webhook risponde sempre 200 subito; il download gira in sottofondo; ogni voce col suo try/catch.
- 🔒 Nei log solo id e conteggi, mai `callbackURL` (contiene un token).
- Tutto resta dietro l'interruttore `corsa_garmin`.

## Review Focus
- FIT che arriva PRIMA di `activityDetails`: la riga c'è (o la crea il riepilogo); i giri FIT restano quando arrivano i dettagli.
- `activityDetails` che arriva DOPO il FIT: non deve rimettere i giri ricostruiti.
- Corsa libera (nessun allenamento sull'orologio): `wktStepIndex` assente → giri esatti, passi indovinati dal ritmo.
- File non FIT (TCX/GPX) o non corsa: si salta senza errore.
- Download fallito (token scaduto, 404/410): log e niente altro; restano i giri ricostruiti.

---

### Task 1: dal FIT ai giri (server, puro)
**Files:** Create `supabase/functions/_shared/giriFit.ts`, test `src/lib/__tests__/giriFit.test.js`
**Interfaces:**
- `giriDaLap(laps: LapFit[]): Giro[]` — puro. `LapFit` = `{ totalTimerTime?, totalDistance?, avgHeartRate?, intensity?, wktStepIndex? }`.
  Giro = `{ n, distanza_m (intero), tempo_s (1 decimale), passo_s (intero), fc|null, tipo?, step? }`.
  `tipo` da `intensity`: warmup→riscaldamento, active/interval→corsa, rest/recovery→recupero, cooldown→defaticamento.
  `step` = `wktStepIndex` se numero. Un giro con tempo ≤ 0 si salta.
- `decodificaGiri(bytes: Uint8Array): Giro[] | null` — `Decoder` dell'SDK, `lapMesgs`; `null` se non è un FIT valido o non ha giri.
- [ ] Test: giri esatti (223.7 s → 223.7, 1000.4 m → 1000), tipi, step; FIT vero costruito con l'`Encoder` dell'SDK (devDependency) e decodificato; byte a caso → `null`.
- [ ] Vederlo fallire, implementare, vederlo passare.

### Task 2: notifica `activityFiles` nel webhook
**Files:** Create `supabase/functions/_shared/fileGarmin.ts` (lettura notifica), `supabase/functions/garmin-webhook/fileFit.ts` (download e salvataggio); Modify `garmin-webhook/index.ts`, `garmin-webhook/dettagli.ts`, `_shared/garmin.ts`
**Interfaces:**
- `leggiFileAttivita(corpo): FileAttivita[]` — voci di `corpo.activityFiles` con `fileType === 'FIT'`: `{ garminUserId, garmin_id (summaryId/activityId come leggiAttivita), callbackURL }`.
- `scaricaFile(access: string, url: string): Promise<Uint8Array>` in `_shared/garmin.ts` (Bearer, `ErroreGarmin` se non ok).
- `gestisciFileFit(admin, voci)`: collegamento attivo → `accessValido` → scarica → `decodificaGiri` → se la riga esiste: `dettagli = { versione: 1, ...dettagliEsistenti, giri, giri_fonte: 'fit' }`; se la riga non c'è: si salta (log), il riepilogo arriva dopo e il FIT si perde (limite noto).
- `dettagli.ts`: se `fresca.dati.dettagli.giri_fonte === 'fit'`, tiene `giri` e `giri_fonte` esistenti; il `programma` si calcola sul numero di passi FIT.
- [ ] Test di `leggiFileAttivita` (nomi dei campi, TCX scartato) e della fusione in `dettagli.ts` (estratta in funzione pura `tieniGiriFit(vecchi, nuovi)` in `_shared/giriFit.ts`).

### Task 3: l'app usa i passi esatti
**Files:** Modify `src/lib/passiCorsa.js`, `src/components/corsa/TabellaPassi.jsx`, `src/components/corsa/TabellaGiri.jsx`
**Interfaces:** `passiDaGiri(giri)`: se TUTTI i giri hanno `step` e `tipo`, raggruppa i giri consecutivi con lo stesso `step` (numera le `corsa`), senza `null` per «non sembra ripetute» (basta ≥ 2 passi); altrimenti l'euristica di oggi. Ritorna anche `esatti: true` per cambiare la nota sotto la tabella («Passi dell'allenamento sull'orologio»). Tempi con il decimale («3:43.7») quando `tempo_s` non è intero.
- [ ] Test: giri FIT del 09/12 → stessi numeri di Garmin Connect (riscaldamento 9:49.4 · 2,00 km · 4:55).

### Task 4: memoria e passi manuali
- `docs/memoria/garmin.md`: sezione «Giri dal file FIT», limiti, DA VERIFICARE (nomi campi `activityFiles`, scadenza `callbackURL`).
- Passi del committente: accendere «Activity Files» (FIT) nel portale Garmin con lo stesso indirizzo del webhook; deploy di `garmin-webhook`.
