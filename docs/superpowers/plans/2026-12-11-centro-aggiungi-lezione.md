# Centro: il «+» nel giorno e il mese per spostarsi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dalla settimana del box (Home e pagina del box) si aggiunge una lezione col «+» del giorno, singola o ogni settimana, e ci si sposta lontano con un mese piccolo.

**Architecture:** si costruisce **sopra** il piano `2026-12-11-centro-orario-guidato.md`: i suoi Task 2 (letture/scritture) e Task 5 (`FoglioLezioneSingola`, bottoni nella settimana) devono essere **già fatti** e la migrazione `centro_orario_2026-12-11.sql` applicata. Qui si cambia la forma del «Aggiungi lezione» del Task 5, si dà al foglio la scelta della ricorrenza, si aggiunge il mese. Nessuna migrazione nuova.

**Esecuzione:** nativa (scelta del committente, 11/12/2026): un task dopo l'altro nella stessa sessione, un revisore sull'intero lavoro alla fine.

**Tech Stack:** React 19, Vitest + Testing Library, Tailwind 4, date-fns.

**Spec:** `docs/superpowers/specs/2026-12-11-centro-aggiungi-lezione-design.md` (con `docs/memoria/centro.md` e la spec dell'orario guidato).

## Global Constraints

- **Prima di iniziare**: `grep -n "creaLezioneSingola\|leggiChiusure" src/lib/centroDb.js` deve trovare tutte e due, ed esistere `src/components/centro/FoglioLezioneSingola.jsx`. Se no: fermarsi, manca l'altro piano.
- Si lavora su `app`; commit con i file per nome; nessun push su `main`.
- Il «+» e il foglio compaiono solo se `leggiChiusure` → `disponibile: true` (la stessa condizione del Task 5 dell'altro piano).
- Giorni in Italia (`oggiRoma()`), settimana da lunedì; giorni classe 1 = lun … 7 = dom.
- Fogli in `CorniceFoglio`, X con `aria-label="Chiudi"`. Aptica solo da `src/lib/aptica.js`. Errori con `mostraErrore`.
- Testi esatti: `+ Aggiungi lezione` (riquadro del giorno vuoto); `aria-label` del «+» piccolo `Aggiungi lezione, {etichetta del giorno}`; scelta `Solo questo giorno` / `Ogni {lunedì…domenica}`; riga di Classi `Le lezioni di un giorno solo le aggiungi dal calendario, col +.`
- Ogni test nuovo si vede fallire rompendo apposta il codice che copre. `npm test` e `npx eslint <file toccati>` puliti a fine task.

## Review Focus

1. **Oggi, con le lezioni di oggi già passate**: il «+» c'è (si può aggiungere una lezione stasera); un'ora già passata la ferma `validaLezioneSingola` → test in Task 1.
2. **«Ogni martedì» scelto su un martedì con una lezione singola alla stessa ora**: si crea la classe, nessun blocco lato app (doppione accettato, lo vede il coach) → nessun test, solo nota.
3. **Settimana con «Seleziona» acceso**: niente «+» né riquadro → test in Task 2.
4. **Database vecchio** (`disponibile: false`): «Nessuna lezione» come oggi, nessun «+» → test in Task 2.
5. **Mese su un mese con giorni passati**: si possono toccare (portano alla loro settimana), ma senza pallino giallo (le lezioni passate non sono assegnabili) → test in Task 3.

---

### Task 1: La scelta della ricorrenza nel foglio

**Files:**
- Modify: `src/components/centro/FoglioLezioneSingola.jsx`, `src/components/centro/SettimanaCentro.jsx` (passa `onClasseCreata` = rileggi classi e lezioni)
- Test: `src/components/centro/__tests__/FoglioLezioneSingola.test.jsx`

**Interfaces:**
- Consumes: `creaLezioneSingola`, `validaLezioneSingola` (altro piano, Task 2), `salvaClasse({ centro_id, nome, giorni, ora, durata_min, posti })` e `validaClasse` (esistenti).
- Produces: `FoglioLezioneSingola({ centroId, data, laterale, onCreata, onChiudi })` invariato nelle props; `onCreata({ tipo: 'singola' | 'classe' })`.
- `giornoClasse(data: 'yyyy-MM-dd') → 1..7` in `src/lib/centroSettimana.js` (lun = 1), e `nomeGiorno(n) → 'lunedì'…'domenica'`.

- [ ] **Step 1: Test**:
  - `giornoClasse('2026-12-14')` → 1, `giornoClasse('2026-12-20')` → 7; `nomeGiorno(2)` → `'martedì'`.
  - Foglio per `2026-12-15`: due scelte `Solo questo giorno` (premuta, `aria-pressed="true"`) e `Ogni martedì`.
  - Salva con `Solo questo giorno` → `creaLezioneSingola` con `{ centroId: 'c1', data: '2026-12-15', ora: '18:00', nome: 'WOD', durata_min: 60, posti: 12 }`, `salvaClasse` mai chiamata, `onCreata({ tipo: 'singola' })`.
  - Salva con `Ogni martedì` → `salvaClasse` con `{ centro_id: 'c1', nome: 'WOD', giorni: [2], ora: '18:00', durata_min: 60, posti: 12 }`, `creaLezioneSingola` mai, `onCreata({ tipo: 'classe' })`.
  - Oggi con ora già passata e `Solo questo giorno` → errore `Quest'ora è già passata`, nessuna chiamata. Con `Ogni …` la stessa ora è ammessa (vale dalle settimane dopo).
- [ ] **Step 2: Run** `npx vitest run src/components/centro/__tests__/FoglioLezioneSingola.test.jsx src/lib/__tests__/centroSettimana.test.js` → FAIL.
- [ ] **Step 3: Implementare**: toggle segmentato (stile del §6 di CLAUDE.md) sotto i campi; con `classe` valida con `validaClasse`, con `singola` con `validaLezioneSingola`. In `SettimanaCentro`, dopo `onCreata` di tutti e due i tipi si rileggono classi e lezioni nello stesso modo in cui il Task 5 dell'altro piano lo fa dopo una lezione singola (anche la singola è una classe: senza rilettura la lezione nuova si chiamerebbe «Lezione»).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** «Centro: dal + una lezione singola o ogni settimana».

---

### Task 2: Il «+» nel giorno

**Files:**
- Modify: `src/components/centro/SettimanaUI.jsx`
- Test: `src/components/centro/__tests__/SettimanaCentro.test.jsx`

**Interfaces:**
- Consumes: la prop che il Task 5 dell'altro piano ha dato a `SettimanaUI` per «Aggiungi lezione» (es. `onAggiungi(g)`), e la disponibilità delle funzioni nuove.
- Il bottone piccolo «Aggiungi lezione» sotto le lezioni (Task 5) **si toglie**; resta «Chiudi giorno».

- [ ] **Step 1: Test** (oggi `2026-12-11`):
  - Il `2026-12-12` senza lezioni mostra il bottone `+ Aggiungi lezione` (riquadro `border-dashed`) e non il testo `Nessuna lezione`; il tocco apre il foglio con la data `2026-12-12`.
  - Il `2026-12-11` con una lezione: bottone `Aggiungi lezione, ven 11 dic` (il «+» piccolo nella testata).
  - Un giorno passato senza lezioni: `Nessuna lezione`, nessun bottone.
  - Con `Seleziona` acceso: nessuno dei due.
  - Con `leggiChiusure` → `disponibile: false`: `Nessuna lezione`, nessun bottone.
  - Un giorno chiuso (tutto il box): niente «+» (prima si riapre).
- [ ] **Step 2: Run** `npx vitest run src/components/centro/__tests__/SettimanaCentro.test.jsx` → FAIL.
- [ ] **Step 3: Implementare**: riquadro `h-12 rounded-2xl border border-dashed border-[#333] text-gray-400` con icona `Plus`; «+» piccolo `w-8 h-8 rounded-full bg-white/[.07]` accanto a «Workout del giorno» (su desktop nella stessa colonna, senza cambiare l'altezza fissa della testata).
- [ ] **Step 4: Run** → PASS. Controllo nel browser (`npm run demo`, Home del box su 1440 e su 375): le lezioni partono ancora alla stessa riga in tutte e sette le colonne.
- [ ] **Step 5: Commit** «Centro: il + nel giorno della settimana».

---

### Task 3: Il mese per spostarsi

**Files:**
- Create: `src/components/centro/MeseCentro.jsx`
- Modify: `src/components/centro/SettimanaUI.jsx` (le date «1 – 7 dic» diventano un bottone, `aria-label="Scegli la settimana"`), `src/components/centro/SettimanaCentro.jsx`, `src/lib/centroSettimana.js`
- Test: `src/lib/__tests__/centroSettimana.test.js`, `src/components/centro/__tests__/MeseCentro.test.jsx`

**Interfaces:**
- `pallini(lezioni, chiusure, adesso) → Map<'yyyy-MM-dd', 'da-fare' | 'chiuso'>` in `centroSettimana.js`: `chiuso` se una chiusura di tutto il box (`classe_id` null) copre il giorno; se no `da-fare` se c'è almeno una lezione `assegnabile(l, adesso)` senza `workout`; se no assente.
- `MeseCentro({ centroId, giorno, laterale, onScegli(g), onChiudi })`: in `CorniceFoglio`, titolo il mese («dicembre 2026»), frecce mese prima/dopo, griglia lun–dom; legge `leggiLezioni(centroId, primo, ultimo)` (solo per i pallini) e `leggiChiusure(centroId, primo)`; la settimana mostrata è evidenziata.
- `SettimanaCentro`: `onScegli(g)` → `cambiaGiorno(g)` e chiude il foglio.

- [ ] **Step 1: Test**:
  - `pallini`: lezione futura senza workout → `da-fare`; con workout → assente; passata senza workout → assente; chiusura di tutto il box → `chiuso` anche con lezioni da fare; chiusura di una sola classe → non `chiuso`.
  - `MeseCentro` con `giorno` `2026-12-11`: titolo `dicembre 2026`; il 15 ha `data-pallino="da-fare"`; tocco sul 22 → `onScegli('2026-12-22')`; freccia dopo → `gennaio 2027` e nuova lettura.
  - Settimana: tocco su `Scegli la settimana` apre `MeseCentro`; scelto un giorno la settimana mostrata lo contiene.
- [ ] **Step 2: Run** `npx vitest run src/lib/__tests__/centroSettimana.test.js src/components/centro` → FAIL.
- [ ] **Step 3: Implementare** (date con date-fns, `weekStartsOn: 1`; pallino giallo `bg-brand`, grigio `bg-gray-500`, sotto il numero).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** «Centro: il mese per spostarsi fra le settimane».

---

### Task 4: Classi, demo e memoria

**Files:**
- Modify: `src/components/centro/ClassiUI.jsx` (la riga sopra «Nuova classe», solo se la lezione singola è disponibile: prop `conSingole`), `src/pages/Centro.jsx`, `src/demoCentro.js` (se `rpcCentro` non simula già `centro_lezione_singola` dall'altro piano), `docs/memoria/centro.md`
- Test: test esistente di Centro/Classi

- [ ] **Step 1: Test**: con `conSingole` la riga `Le lezioni di un giorno solo le aggiungi dal calendario, col +.` c'è; senza, no.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implementare.** **Step 4: Run** `npm test` → PASS; `npx eslint` sui file toccati pulito.
- [ ] **Step 5: Prova nel browser** con `npm run demo`: Home del box (telefono 375 e computer 1440) → «+» su un giorno vuoto → `Solo questo giorno` → la lezione compare; `Ogni …` → la classe compare in Classi e le lezioni nelle settimane; mese → salto a gennaio.
- [ ] **Step 6: Memoria**: in `docs/memoria/centro.md` una sezione «Il + nel giorno e il mese (11/12/2026)» con le decisioni della spec (settimana e non mese, un solo foglio con la ricorrenza).
- [ ] **Step 7: Commit** «Centro: Classi rimanda al +, memoria».
