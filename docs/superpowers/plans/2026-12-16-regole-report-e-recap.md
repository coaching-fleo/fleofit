# Regole del report decise dal coach — piano (fase 1, copia di prova)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** il coach imposta le soglie delle indicazioni del report e le spegne; report atleta, report squadra e Analisi le usano. Più lo script SQL della tabella `regole_coach`.

**Architecture:** un oggetto `regole` (JS, camelCase) passato come parametro facoltativo alle funzioni pure di `reportSettimanale.js` e `reportAtleta.js`, con `REGOLE_PREDEFINITE` come ripiego: i test di oggi restano verdi. Lettura e salvataggio in un modulo db sul modello di `templatePdf.js`; un hook le dà alle pagine; un foglio sul modello di `FoglioPdf.jsx` le cambia.

**Tech Stack:** React 19, Vitest, Supabase (in demo: `supabaseDemo.js`).

**Spec:** `docs/superpowers/specs/2026-12-16-regole-report-e-recap-design.md`

## Global Constraints

- **Si lavora in `../fleofit-app-prove-recap`** (worktree staccato, porta 5221, voce `prove-recap`). **Nessun commit lì**: è una proposta. Nell'app vera si porta dopo la scelta del committente.
- Valori iniziali e limiti: esattamente la tabella «Le regole» dello spec (1,5 · 0,8 · 15 · 80 · 50 · 1,5 · 21; limiti 1,1–2,5 / 0,5–0,95 / 5–30 / 50–100 / 20–80 / 0,5–3 / 7–56). Vincoli `acwrBasso < acwrAlto`, `aderenzaBassa < aderenzaAlta`.
- Spegnibili: `scarica`, `carica`, `piuLeggero`, `piuDuro`, `meno`, `trascurati`, `rpe`. Mai `fermo`, `vuota`, `ripeti`.
- Italiano nell'interfaccia; nessun `alert()`; modali con `createPortal`, stile di `CARTA_MODALE` (quello del modal dei feedback); X con `aria-label="Chiudi"` e bottone «Annulla» (tasto indietro Android).
- localStorage solo con `leggiJson`/`scriviJson` di `src/lib/offlineQueue.js`.
- Nessuna emoji.

## Review Focus

1. Riga del db con un valore fuori limite o `null` (dato vecchio, scritto a mano) → quel valore torna all'iniziale, gli altri restano. Test in Task 1.
2. Tabella non ancora applicata (errore `42P01`/`PGRST205`) → report con le regole iniziali, foglio che dice «non si possono ancora salvare». Test in Task 3.
3. Spegnere `piuLeggero` deve togliere anche il verdetto «scarica» da RPE nel report squadra, ma NON quello da carico. Test in Task 2.
4. Il coach alza `acwrAlto` a 2,0: un atleta a 1,7× non è più «Da scaricare» né riceve «Togli circa…». Test in Task 2.
5. Aderenze incrociate dall'interfaccia (bassa portata sopra alta) → lo stepper non lo permette. Test in Task 1 (`normalizzaRegole` lo rifiuta) e limiti dinamici in Task 4.

---

### Task 1: `regoleReport.js`, le regole come dato

**Files:**
- Create: `src/lib/regoleReport.js`
- Test: `src/lib/__tests__/regoleReport.test.js`

**Interfaces:**
- Produces:
  - `REGOLE_PREDEFINITE = { acwrAlto: 1.5, acwrBasso: 0.8, aumentoMassimo: 15, aderenzaAlta: 80, aderenzaBassa: 50, scartoRpe: 1.5, giorniTrascurato: 21, spente: [] }`
  - `LIMITI = { acwrAlto: { min: 1.1, max: 2.5, passo: 0.1 }, … }` (tutti e sette, dallo spec)
  - `SPEGNIBILI` (array delle sette chiavi)
  - `COLONNE = { acwrAlto: 'acwr_alto', … }`
  - `normalizzaRegole(riga) -> regole` (accetta sia la riga snake_case del db sia un oggetto camelCase; valore non numerico o fuori limite → iniziale; coppia incrociata → tutte e due iniziali; `spente` filtrata su `SPEGNIBILI`)
  - `rigaDaRegole(regole) -> object` (snake_case + `spente`)
  - `attiva(regole, chiave) -> boolean`
  - `uguali(a, b) -> boolean` (per «Ripristina» e «nessuna modifica»)

- [ ] **Step 1: test** — `normalizzaRegole(null)` è uguale a `REGOLE_PREDEFINITE`; `normalizzaRegole({ acwr_alto: 2, spente: ['meno', 'fermo'] })` → `acwrAlto: 2`, `spente: ['meno']`; `{ acwr_alto: 0.2 }` → `acwrAlto: 1.5`; `{ acwr_alto: '1.8' }` → 1.8 (numeric arriva come stringa da PostgREST); `{ aderenza_bassa: 85, aderenza_alta: 80 }` → 50 e 80; `rigaDaRegole(normalizzaRegole(x))` ha le colonne dello spec; `attiva(REGOLE_PREDEFINITE, 'meno') === true`, false se in `spente`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/regoleReport.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** implementa.
- [ ] **Step 4:** stesso comando → PASS.

### Task 2: le soglie diventano parametri

**Files:**
- Modify: `src/lib/reportSettimanale.js` (`verdettoAtleta`, `reportSettimanale`)
- Modify: `src/lib/reportAtleta.js` (`correzioneVolume`, `proposteDi`, `movimentiTrascurati`, `reportAtleta`)
- Test: `src/lib/__tests__/regoleReportCalcolo.test.js` (nuovo; i test esistenti non si toccano)

**Interfaces:**
- Consumes: Task 1.
- Produces: `verdettoAtleta(m, regole = REGOLE_PREDEFINITE)`; `reportSettimanale(atleti, ass, { oggi, scarto, regole })`; `correzioneVolume(acwr, regole = REGOLE_PREDEFINITE)`; `proposteDi({ …, regole })`; `movimentiTrascurati(movimenti, soglia = regole.giorniTrascurato)`; `reportAtleta(righe, { oggi, scarto, regole })` che restituisce anche `regole` (quelle usate).

Corrispondenza spente → verdetto: `scarica` toglie il ramo carico alto; `piuLeggero` il ramo RPE alto; `meno` il ramo aderenza; `carica` il ramo carico basso; `piuDuro` il ramo RPE basso. Ramo tolto = si prosegue ai successivi (alla fine `linea`). Le frasi che citano soglie («Oltre il X%…») usano i valori di `regole`.

- [ ] **Step 1: test** — con misure `{ acwr: 1.7, percentuale: 100, assegnati: 3, completati: 3 }`: verdetto predefinito `scarica`; con `acwrAlto: 2` → `linea`; `correzioneVolume(1.7, { …, acwrAlto: 2 })` → `null`. Misure con `scartoRpe: 2`: `spente: ['piuLeggero']` → non `scarica`; misure con `acwr: 1.7` e `spente: ['piuLeggero']` → ancora `scarica`. `correzioneVolume(0.5, { …, aumentoMassimo: 10 })` → 10 e la frase di `proposteDi` contiene «Oltre il 10%». `proposteDi` con `spente: ['trascurati']` non ha la voce `trascurati`. `movimentiTrascurati` con soglia 14 include un movimento a 15 giorni.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/regoleReportCalcolo.test.js` → FAIL.
- [ ] **Step 3:** implementa.
- [ ] **Step 4:** `npx vitest run src/lib` → tutto PASS (anche `reportSettimanale.test.js`, `reportAtleta.test.js`, `analisi.test.js` invariati).

### Task 3: lettura e salvataggio, hook, demo

**Files:**
- Create: `src/lib/regoleReportDb.js`, `src/useRegoleReport.js`
- Modify: `src/demoSemi.js` (tabella `regole_coach` vuota nel seme: il coach demo parte dalle iniziali; `VERSIONE_SEME` 45)
- Test: `src/lib/__tests__/regoleReportDb.test.js` (con `src/test/fintoSupabase.js`)

**Interfaces:**
- Produces:
  - `leggiRegole(supabase, uid) -> Promise<{ regole, manca: boolean, errore: boolean }>` — `.from('regole_coach').select('*').eq('coach', uid).maybeSingle()`; riga assente → predefinite; `42P01`/`PGRST205` → predefinite e `manca: true`; altro errore → predefinite e `errore: true`.
  - `salvaRegole(supabase, uid, regole) -> Promise<{ errore: string|null }>` — upsert `{ coach: uid, ...rigaDaRegole(regole), aggiornato_at }` con `onConflict: 'coach'`; tabella mancante → `errore` che dice che le regole non si possono ancora salvare.
  - `useRegoleReport() -> { regole, manca, salva(regole) }` — uid da `useAuth`; parte da `pushfit_regole_report_<uid>` (o predefinite), poi legge; dopo una lettura riuscita o un salvataggio riscrive la chiave.

- [ ] **Step 1: test** — riga `{ acwr_alto: '1.8' }` → `regole.acwrAlto === 1.8`; nessuna riga → predefinite, `manca: false`; errore `{ code: '42P01' }` → `manca: true`; `salvaRegole` manda le colonne snake_case e `coach`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implementa. **Step 4:** run → PASS.

### Task 4: il foglio, il bottone e Impostazioni

**Files:**
- Create: `src/components/FoglioRegoleReport.jsx`
- Modify: `src/components/ReportAtletaUI.jsx` (`ProposteSettimana` riceve `onRegole`, bottone «Regole» in testata della card)
- Modify: `src/pages/AthleteReport.jsx`, `src/pages/WeeklyReport.jsx`, `src/pages/Analisi.jsx` (usano `useRegoleReport` e passano `regole`; Analisi la fascia ACWR)
- Modify: `src/pages/Settings.jsx` (sezione «Solo coach»: riga «Regole del report», dettaglio «Valori iniziali» o «Personalizzate»)
- Modify: `src/lib/indietroAndroid.js` solo se serve (la X «Chiudi» e «Annulla» bastano)
- Test: `src/components/__tests__/FoglioRegoleReport.test.jsx`

**Interfaces:**
- Consumes: Task 1 e 3.
- Produces: `FoglioRegoleReport({ regole, manca, onSalva, onChiudi })` — `onSalva(regole) -> Promise<{ errore }>`; con errore resta aperto e lo mostra (come `FoglioPdf`).

Contenuto: titolo «Regole del report», sottotitolo «Valgono per tutti i tuoi atleti, in report e Analisi». Una riga per regola con la frase dello spec, il numero in grassetto e uno stepper −/+ sui `LIMITI`; per `aderenzaBassa` il massimo è `aderenzaAlta − 5`, per `aderenzaAlta` il minimo `aderenzaBassa + 5`, idem per l'ACWR (passo 0,05). Sotto, «Indicazioni accese»: un interruttore per ogni spegnibile con il titolo dell'indicazione. Nota fissa: «La previsione del builder usa ancora i valori iniziali.» In fondo «Ripristina i valori iniziali» (disabilitato se `uguali`), «Annulla», «Salva». Con `manca` un avviso al posto di «Salva».

- [ ] **Step 1: test** — il «+» di `acwrAlto` porta 1,5 a 1,6 e «Salva» chiama `onSalva` con `acwrAlto: 1.6`; il «+» di `aderenzaBassa` è disabilitato a 75 con `aderenzaAlta` 80; spegnere «Togli volume» manda `spente: ['scarica']`; «Ripristina» riporta le iniziali; con `manca` non c'è «Salva».
- [ ] **Step 2:** run → FAIL. **Step 3:** implementa e collega le pagine. **Step 4:** `npx vitest run` → PASS.

### Task 5: lo script SQL

**Files:**
- Create: `supabase/schema/regole_coach_2026-12-16.sql`, `supabase/schema/regole_coach_2026-12-16_indietro.sql`

Tabella e policy come nello spec (modello: `modelli_blocco_2026-10-16.sql`); `check` su `spente <@ array['scarica','carica','piuLeggero','piuDuro','meno','trascurati','rpe']`; commento in testa con «trentunesima eccezione, sì del 16/12/2026, da applicare a mano dopo aver controllato che l'URL sia del progetto riyqtcssllupakjtoehj»; in fondo la query di verifica (`pg_policies`). L'indietro: `drop table public.regole_coach;`.

- [ ] **Step 1:** scrivi i due file. **Step 2:** rilettura contro lo spec (colonne, limiti, policy). Nessuna esecuzione: la applica il committente.

### Task 6: verifica nella copia

- [ ] `npx vitest run` nella copia → tutto PASS.
- [ ] Preview `prove-recap`, `/report/at-sara` a 375 px: bottone «Regole», foglio, cambio di `acwrAlto` e di un interruttore, il report cambia dopo «Salva»; report squadra coerente; Impostazioni mostra la riga. Console senza errori.
- [ ] Screenshot al committente.

---

**Fase 2 (dopo la scelta, non in questo piano):** portare Recap e regole nell'app (`app`), test del Recap, `docs/memoria/report.md`, `CLAUDE.md` §0-bis (trentunesima eccezione) e §4, backup notturno (`regole_coach:coach` in `db-backup.yml`), chiave locale in §8.
