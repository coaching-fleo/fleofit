# Compleanno, avviso al coach e «Il tuo 2026» — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** auguri di compleanno firmati dal coach, avviso al coach la sera prima, resoconto «Il tuo <anno>» condivisibile come story.

**Architecture:** le due notifiche sono logica pura in `supabase/functions/send-reminders/compleanno.ts` (provata da Vitest come `testi.ts`) chiamata dai giri `morning`/`evening` di `index.ts`. Il resoconto è logica pura in `src/lib/annoAtleta.js` più una card in Home atleta e una schermata con condivisione story che riusa il meccanismo di `StoriaUI`/`recapStoria`.

**Tech Stack:** Deno Edge Function (TS), React 19, Vitest, date-fns, html-to-image (pigro).

**Spec:** `docs/superpowers/specs/2026-12-14-compleanno-e-anno-design.md`

## Global Constraints
- Nessuna migrazione, nessun cron nuovo (schema congelato, CLAUDE.md 0-bis).
- Data «oggi» del server in Europe/Rome: `oggiRoma()` di `send-reminders/centro.ts`.
- Testi notifiche senza emoji. Titolo auguri: `Buon compleanno, <nome>!`; corpo: `Oggi si festeggia. — <firma>`; firma di riserva `PUSHFIT`.
- Avviso coach: `Domani <Nome Cognome> compie <N> anni` (senza età: `Domani <Nome Cognome> compie gli anni`); più atleti: `Domani compiono gli anni: A, B e C`.
- Push resoconto: titolo `Il tuo <anno> con PUSHFIT è pronto`, corpo `Guarda com'è andato il tuo anno e condividilo.`, rotta `/?anno=<anno>`, solo il 31/12.
- Soglia resoconto: almeno 5 allenamenti completati nell'anno (`MINIMO_ANNO = 5`). Finestra card: dal 28/12 al 07/01 compresi.
- RPE solo con `rpeDichiarato`; mai zeri mostrati; `html-to-image` solo con `import()` pigro.
- Chiave dispositivo: `pushfit_anno_visto_<uid>` (valore: l'anno chiuso), aggiunta alla lista §8 di CLAUDE.md. Lettura/scrittura con `leggiJson`/`scriviJson`.
- Nuova modale/foglio: stile di quelle esistenti, `createPortal`, X con `aria-label="Chiudi"`.

## Review Focus
- `birth_date` null, vuota o malformata: l'atleta si salta, niente crash del giro mattutino (test in Task 1).
- Nato il 29/02 in anno non bisestile: auguri il 28/02, non il 01/03 (Task 1).
- Atleta cancellato (`deleted_at` non null) o staff: nessuna notifica (Task 1 + filtro in Task 2).
- Un errore nel blocco compleanni non deve fermare i promemoria: `try/catch` come per le scadenze del centro (Task 2).
- Anno a cavallo: il 03/01/2027 la card mostra il 2026, non il 2027 (Task 3).

---

### Task 1: logica pura delle notifiche di compleanno

**Files:**
- Create: `supabase/functions/send-reminders/compleanno.ts`
- Test: `src/lib/__tests__/compleanno.test.js` (importa il `.ts` come fa `testiNotifiche.test.js`)

**Interfaces — Produces:**
- `compieOggi(birthDate: string | null, giorno: string /* yyyy-MM-dd */): boolean`
- `etaA(birthDate: string, giorno: string): number | null` — null se anno < 1900 o età fuori 5–100
- `testoAuguri(nome: string | null, firma: string | null): { title: string; bodyMsg: string }` — nome mancante → `Buon compleanno!`
- `testoAvvisoCoach(atleti: { nome: string; eta: number | null }[]): { title: string; bodyMsg: string }` — title `Compleanni di domani`
- `giornoDopo(giorno: string): string`

- [ ] **Step 1: test che falliscono** — casi: `compieOggi('1995-04-12','2027-04-12')` true; `('1995-04-12','2027-04-13')` false; `('2000-02-29','2027-02-28')` true; `('2000-02-29','2028-02-28')` false; `('2000-02-29','2028-02-29')` true; `(null,…)`/`('')`/`('abc')` false. `etaA('1995-04-12','2026-04-12') === 31`; `etaA('1800-01-01',…) === null`. `testoAuguri('Marco','Federico')` → `{ title:'Buon compleanno, Marco!', bodyMsg:'Oggi si festeggia. — Federico' }`; `testoAuguri('Marco', null).bodyMsg` termina con `— PUSHFIT`. `testoAvvisoCoach([{nome:'Marco Rossi',eta:29}]).bodyMsg === 'Domani Marco Rossi compie 29 anni'`; con `eta:null` → `'Domani Marco Rossi compie gli anni'`; con tre → `'Domani compiono gli anni: A, B e C'`. `giornoDopo('2026-12-31') === '2027-01-01'`. Nessun testo contiene emoji (regex `\p{Extended_Pictographic}`).
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/compleanno.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** scrivere `compleanno.ts` (solo stringhe, niente `Date` locali: si confrontano `MM-dd`).
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5:** commit `compleanno.ts` e il test, per nome.

### Task 2: i due giri in `send-reminders`

**Files:** Modify `supabase/functions/send-reminders/index.ts`; Modify `docs/memoria/database.md` (righe `morning`/`evening`).

**Interfaces — Consumes:** Task 1; `oggiRoma` (centro.ts); `idStaff`, `primoCoachDi`, `nomeDi`, `nomeCompleto` (`_shared/staff.ts`); `sendPush` già in index.

- [ ] **Step 1:** in `morning`, subito dopo il blocco scadenze del centro e prima del filtro staff, un blocco `try/catch` proprio: legge `athletes` (`id, name, surname, birth_date`) con `deleted_at is null` e `birth_date not null`, filtra con `compieOggi(…, oggiRoma())`, esclude gli id di `idStaff(…).tutti`; per ognuno firma = `nomeDi(primoCoachDi(id))`; inserisce in `notifications` (rotta `/`) e manda `sendPush` a tutti i suoi dispositivi. Log `Compleanni: N auguri.`
- [ ] **Step 2:** in `evening`, stesso schema con `giornoDopo(oggiRoma())`: raggruppa per coach con `coach_atleti` (`coach_id, athlete_id`), una notifica per coach con `testoAvvisoCoach`; rotta `/athletes/<id>` se uno, `/athletes` se più. Atleti senza coach: niente. Il blocco sta prima del `return` «Nessun dispositivo» così parte anche se i dispositivi atleti mancano.
- [ ] **Step 3:** il 31/12 (`oggiRoma().endsWith('-12-31')`), nel giro `morning`, push resoconto (testi in Global Constraints, funzione `testoAnno(anno)` aggiunta a `compleanno.ts` con il suo test) agli atleti con almeno 5 `athlete_workouts` `status='completed'`, `lezione_id is null`, `completed_date` nell'anno: un'unica select `athlete_id` e conteggio in memoria.
- [ ] **Step 4:** `deno check supabase/functions/send-reminders/index.ts` → nessun errore; `npm test` → verde.
- [ ] **Step 5:** commit per nome. Il deploy della funzione lo decide il committente (tocca anche la web app): dirlo, non farlo.

### Task 3: logica pura del resoconto

**Files:** Create `src/lib/annoAtleta.js`; Test `src/lib/__tests__/annoAtleta.test.js`.

**Interfaces — Produces:**
- `MINIMO_ANNO = 5`
- `compieOggiLocale(birthDate: string|null, oggi: Date): boolean` — stessa regola del 29/02 di `compieOggi` (Task 1; il `.ts` della funzione non entra nel bundle web), stessi casi di test
- `annoDaMostrare(oggi: Date): number | null` — 28–31/12 → anno corrente; 01–07/01 → anno precedente; altrimenti null
- `resocontoAnno(righe, anno): null | { anno, allenamenti, minuti, km|null, categoria|null, meseMigliore: { mese: number /*0-11*/, quanti }|null, rpeMedio: number|null }` — `righe` = `athlete_workouts` con `workouts(sections, title)`; conta solo `status==='completed'` con `completed_date` nell'anno; null sotto `MINIMO_ANNO`; minuti con `durataWorkout`; km con `kmAllenamento(sections)`, null se 0; categoria con il conteggio di `sections.category` (escluso `Event`); rpe media arrotondata a 1 decimale con `rpeDichiarato`, null se nessuno.

- [ ] **Step 1: test** — `annoDaMostrare(new Date(2026,11,28)) === 2026`, `(2027,0,3) === 2026`, `(2027,0,8) === null`, `(2026,11,27) === null`. Quattro completati → null; cinque → `allenamenti: 5`. Righe `pending` e di un altro anno ignorate. Nessun RPE → `rpeMedio === null`; RPE 6 e 8 → 7. Nessuna corsa → `km === null`. Mese migliore con due mesi pari: il primo nell'anno.
- [ ] **Step 2:** FAIL. **Step 3:** implementare. **Step 4:** PASS. **Step 5:** commit.

### Task 4: card compleanno e card/schermata «Il tuo anno» in Home atleta

**Files:** Create `src/components/CardCompleanno.jsx`, `src/components/CardAnno.jsx`, `src/components/ResocontoAnno.jsx` (foglio a schermo intero con la story e «Condividi»); Modify `src/pages/Home.jsx` (ramo atleta: query anno solo quando `annoDaMostrare` non è null, `?anno=` apre il foglio), `src/components/HomeAtletaUI.jsx` (dove mettere le card); Test `src/components/__tests__/CardAnno.test.jsx`; Modify `CLAUDE.md` §8 (chiave), `docs/memoria/home-atleta.md`.

**Interfaces — Consumes:** Task 3 (`annoDaMostrare`, `resocontoAnno`, `compieOggiLocale`).

- [ ] **Step 1: test** — `CardAnno` con resoconto mostra «Il tuo 2026» e il numero di allenamenti; con `km null` non mostra la cella km; la X scrive `pushfit_anno_visto_<uid>` = 2026 e la card sparisce; con la chiave già a 2026 non si monta.
- [ ] **Step 2:** FAIL. **Step 3:** implementare: card nel design system §6 (card `rounded-3xl`, accento brand); `ResocontoAnno` genera l'immagine con `import('html-to-image')` e condivide come `StoriaUI` (leggere lì come passa a `Share`/download); `CardCompleanno` chiudibile solo per la sessione.
- [ ] **Step 4:** PASS; `npm test`; `npm run build` → avvio sotto 700 KB (plugin `sorvegliaAvvio`).
- [ ] **Step 5:** verifica nel browser con `npm run demo:atleta` (data finta: un atleta demo con compleanno oggi in `demoSemi.js` solo se serve, e oggi spostato con parametro di prova, non nel codice di produzione).
- [ ] **Step 6:** commit per nome.
