# Centro: avvio guidato, lezioni singole, chiusure, annullamento immediato — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** il titolare del box crea l'orario con una procedura guidata saltabile, aggiunge lezioni singole, chiude giorni anche lontani, e ogni annullamento arriva subito a tutti (tempo reale + push).

**Architecture:** una migrazione (ventitreesima eccezione, da applicare A MANO) aggiunge `centro_classi.singola`, `centro_lezioni.chiusura_id`, `centri.avvio_guidato_fatto`, la tabella `centro_chiusure` con i suoi trigger, due funzioni e il Realtime. L'app legge e scrive solo da `src/lib/centroDb.js`, la logica pura sta in `src/lib/centroSettimana.js` e `src/lib/centroAtleta.js`, la push in un modo nuovo di `send-reminders`. **L'app deve funzionare anche prima che la migrazione sia applicata** (colonne assenti = funzioni nuove nascoste).

**Tech Stack:** React 19, Vitest + Testing Library, Supabase (Postgres, RLS, Realtime, Edge Function Deno), Tailwind 4.

**Spec:** `docs/superpowers/specs/2026-12-11-centro-orario-guidato-design.md` (leggerla prima di ogni task, con `docs/memoria/centro.md`).

## Global Constraints

- Si lavora su `app`; commit con i file per nome, **mai** `git add -A`/`.`; nessun push su `main`.
- Schema congelato: la migrazione si **scrive e si prova in locale**, non si applica. La applica il committente dopo un sì esplicito. Mai SQL su Supabase da qui.
- Tutto dietro l'interruttore `centro` (già così per ogni schermata del centro).
- I giorni si contano in Italia: `oggi_roma()` in SQL, `oggiRoma()` in JS. Settimana da lunedì; giorni classe 1 = lun … 7 = dom.
- Fogli e modali: sempre `CorniceFoglio` (`src/components/CorniceFoglio.jsx`), X con `aria-label="Chiudi"`, come `FoglioClasse`.
- Mai `alert()`/`confirm()`: `CustomConfirm` e `mostraErrore` (`src/lib/alert`). Aptica solo da `src/lib/aptica.js`.
- Mai una seconda chiave esterna fra due tabelle già collegate (PGRST201): `centro_lezioni.chiusura_id` è un `uuid` **senza** chiave esterna.
- Testi in italiano. Lezione singola: nome 1–40, durata 15–240, posti 1–500 (gli stessi limiti di `validaClasse`). Nota della chiusura: massimo 120 caratteri.
- Ogni test nuovo si vede fallire rompendo apposta il codice che copre (`qualita-e-test.md`).
- `npm test` e `npx eslint <file toccati>` puliti alla fine di ogni task.

## Review Focus

1. **App nuova, database vecchio**: `leggiClassi`, `leggiLezioni`, `leggiCentro` non devono rompersi se le colonne nuove mancano (errore `42703`). Si legge come prima e le funzioni nuove spariscono → test in Task 2.
2. **Lezione annullata a mano e poi chiusura e riapertura del giorno**: resta annullata → caso 28 della verifica (Task 1).
3. **Ripristino a mano di una lezione chiusa dalla chiusura**: torna visibile all'atleta (`chiusura_id` azzerato) → caso 32 (Task 1) e test di `lezioniVisibiliAtleta` (Task 2).
4. **Chiudere un giorno con una lezione già cominciata**: quella non si tocca → caso 27 (Task 1).
5. **Push doppie**: ripetere «Annulla» o richiamare la funzione non rimanda la push a chi l'ha già avuta → test di `avvisiAnnullate` (Task 3).

---

### Task 1: La migrazione, la sua verifica, la prova in locale

**Files:**
- Create: `supabase/schema/centro_orario_2026-12-11.sql`, `supabase/schema/centro_orario_2026-12-11_indietro.sql`
- Modify: `tools/verifica-centro.sql` (casi 25–32, prima della `SENTINELLA`), `tools/prova-centro/prova.sh` (applica il file nuovo; `SENZA_ORARIO=1` lo salta), `.github/workflows/db-backup.yml` (`centro_chiusure` in `TABLES`)

**Interfaces:**
- Produces (SQL):
  - `centro_classi.singola boolean not null default false`; il vincolo su `giorni` diventa: `singola` ⇒ `cardinality(giorni) = 0`; altrimenti 1–7 giorni fra 1 e 7 (togliere il check inline di oggi, che si chiama `centro_classi_giorni_check`: controllarlo con `\d` sulla copia locale).
  - `centro_lezioni.chiusura_id uuid` (null; **nessuna** FK).
  - `centri.avvio_guidato_fatto boolean not null default false`.
  - `centro_chiusure(id uuid pk, centro_id uuid not null → centri on delete cascade, data date not null, classe_id uuid null → centro_classi on delete cascade, nota text check (nota is null or char_length(nota) <= 120), creato_da uuid default auth.uid(), creato_il timestamptz default now(), unique nulls not distinct (centro_id, data, classe_id))`.
  - Policy di `centro_chiusure`: select, insert e delete solo con `staff_centro(centro_id)`; insert anche con `data >= oggi_roma()` e la classe (se c'è) del centro stesso. Nessun update.
  - Trigger `after insert` su `centro_chiusure`: `annullata = true, chiusura_id = new.id` sulle lezioni del centro e della data (tutte, o solo `classe_id = new.classe_id`), **non** già annullate e non ancora cominciate (`(data + ora) at time zone 'Europe/Rome' > now()`).
  - Trigger `after delete` su `centro_chiusure`: per ogni lezione con `chiusura_id = old.id` non ancora cominciata, se un'altra chiusura copre ancora quel giorno e quella classe passa a quella (`chiusura_id = altra.id`); se no `annullata = false, chiusura_id = null`.
  - Trigger `before update` su `centro_lezioni`: se `annullata` passa da true a false, `chiusura_id = null`.
  - `centro_genera_lezioni`: i tre passi con `and not k.singola`; l'insert salta i giorni coperti da una chiusura (`not exists` su `centro_chiusure` con stessa `centro_id` e data, `classe_id is null or classe_id = k.id`).
  - `centro_lezione_singola(p_centro uuid, p_data date, p_ora time, p_nome text, p_durata smallint, p_posti smallint) returns uuid`, `security definer`, `search_path = ''`: `staff_centro(p_centro)` se no `raise 'non autorizzato'`; data e ora non passate in Italia, se no `raise 'lezione passata'`; crea la classe `singola` (giorni `'{}'`) e la lezione in una transazione; torna l'id della lezione. Crea la lezione anche in un giorno chiuso (decisione del costruttore: chi la aggiunge a mano la vuole).
  - `centro_avvio_fatto(p_centro uuid) returns void`: solo `titolare_centro(p_centro)` o admin, se no `raise 'non autorizzato'`.
  - Grant execute delle due funzioni ad `authenticated`, come le altre del centro.
  - Realtime: `alter publication supabase_realtime add table public.centro_lezioni, public.centro_chiusure;` dentro un `do` che controlla prima che la pubblicazione esista (sulla copia locale può mancare).
- Il file `_indietro.sql` toglie tutto nell'ordine inverso e rimette la `centro_genera_lezioni` di `centro_2026-12-05.sql`.
- In testa al file: la sezione 0 con i controlli prima di applicare (come `centro_2026-12-05.sql`) e la riga «Dopo: una lettura vera via REST di `centro_lezioni?select=*,workouts(id)`».

- [ ] **Step 1: Scrivere i casi 25–32 in `tools/verifica-centro.sql`** (con `pg_temp.come`, `pg_temp.deve_fallire`, `pg_temp.conta` e le variabili già dichiarate: `t` titolare, `c` coach, `a1` atleta, `ce` centro, `cl` classe):
  - 25: il titolare crea una lezione singola fra 3 giorni; esiste, la sua classe ha `singola`; dopo `centro_genera_lezioni()` c'è ancora.
  - 26: `a1` chiama `centro_lezione_singola` → fallisce; una lezione singola nel passato → fallisce.
  - 27: una chiusura di tutto il box a oggi+5 annulla tutte le lezioni del giorno con `chiusura_id`; una chiusura di oggi su una lezione già cominciata non la tocca; una classe nuova creata dopo la chiusura non ha lezioni a oggi+5.
  - 28: lezione di oggi+6 annullata a mano, poi chiusura e cancellazione della chiusura: resta annullata e `chiusura_id` resta null.
  - 29: due chiusure sullo stesso giorno (box e classe); tolta quella della classe le lezioni restano annullate con `chiusura_id` = l'altra; tolta anche questa tornano attive.
  - 30: `a1` non legge `centro_chiusure` (conta 0) e non ci scrive (`deve_fallire`); una chiusura con data passata → fallisce.
  - 31: `centro_avvio_fatto` da `c` → fallisce; da `t` → `avvio_guidato_fatto` = true.
  - 32: lezione chiusa dalla chiusura, ripristinata con un update `annullata = false` → `chiusura_id` null.
- [ ] **Step 2: Lanciare la prova senza la migrazione nuova**

Run: `SENZA_ORARIO=1 LC_ALL=C tools/prova-centro/prova.sh` (con il Postgres locale di Homebrew, come in `centro.md`)
Expected: `FALLITO: 25. …`

- [ ] **Step 3: Scrivere `centro_orario_2026-12-11.sql` e `_indietro.sql`** come da Interfaces.
- [ ] **Step 4: Lanciare la prova con la migrazione**

Run: `LC_ALL=C tools/prova-centro/prova.sh`, poi `CON_DEMO=1 LC_ALL=C tools/prova-centro/prova.sh`
Expected: `TUTTI I CONTROLLI DEL CENTRO SONO PASSATI` tutte e due le volte. Poi rompere apposta un trigger alla volta (riattivazione, `before update`, salto del generatore) e vedere fallire il caso giusto. Poi indietro + migrazione di nuovo: passa.

- [ ] **Step 5: Commit**

```bash
git add supabase/schema/centro_orario_2026-12-11.sql supabase/schema/centro_orario_2026-12-11_indietro.sql tools/verifica-centro.sql tools/prova-centro/prova.sh .github/workflows/db-backup.yml
git commit -m "Centro: migrazione per lezioni singole, chiusure, avvio guidato (da applicare a mano)"
```

---

### Task 2: Letture e scritture in `centroDb.js`, logica pura

**Files:**
- Modify: `src/lib/centroDb.js`, `src/lib/centroSettimana.js`, `src/lib/centroAtleta.js`
- Test: `src/lib/__tests__/centroDb.test.js`, `src/lib/__tests__/centroSettimana.test.js`, `src/lib/__tests__/centroAtleta.test.js`

**Interfaces:**
- Produces (`centroDb.js`):
  - `leggiClassi(centroId)` → come oggi, ogni classe con `singola` (false se la colonna non c'è). Sulla colonna assente (`42703`) rilegge senza.
  - `leggiLezioni(centroId, dal, al)` → ogni lezione con `chiusura_id` (null se la colonna non c'è), stesso ripiego.
  - `leggiAvvioGuidato(centroId)` → `{ disponibile: boolean, fatto: boolean }`; lettura a parte su `centri`, `disponibile: false` con `42703` o `assente`.
  - `leggiChiusure(centroId, dal)` → `{ disponibile, chiusure: [{ id, data, classe_id, nota }] }` dalla data in poi, ordinate per data.
  - `creaLezioneSingola({ centroId, data, ora, nome, durata_min, posti })` → id della lezione (rpc `centro_lezione_singola`).
  - `chiudiGiorno({ centroId, data, classeIds = null, nota = null })` → `classeIds` null = una riga per tutto il box, se no una riga per classe; torna gli id delle lezioni annullate (rilette dopo l'insert: `centro_lezioni` con `chiusura_id` in quegli id).
  - `riapriGiorno(chiusuraIds)` → delete con `.select('id')`; lancia se non ne toglie nessuna (come `eliminaInvito`).
  - `segnaAvvioFatto(centroId)` → rpc `centro_avvio_fatto`.
  - `avvisaAnnullate(centroId, lezioneIds)` → `supabase.functions.invoke('send-reminders', { body: { mode: 'lezioni_annullate', centro_id, lezione_ids } })`; non lancia mai (si limita a un `console.warn`): la push non deve far fallire l'annullamento.
- Produces (pure):
  - `classiFisse(classi)` in `centroSettimana.js` → solo `!singola`.
  - `validaLezioneSingola({ nome, data, ora, durata_min, posti }, adesso = new Date())` in `centroSettimana.js` → oggetto errori come `validaClasse` (stessi testi per nome/ora/durata/posti); `data: 'Scegli un giorno da oggi in poi'` se la data è prima di `oggiRoma(adesso)`, `ora: 'Quest\'ora è già passata'` se è oggi e già passata.
  - `lezioniVisibiliAtleta(lezioni)` in `centroAtleta.js` → toglie le lezioni con `annullata && chiusura_id`.

- [ ] **Step 1: Test che falliscono**
  - `leggiClassi` con un primo errore `{ code: '42703' }`: torna le classi con `singola: false`; `leggiLezioni` idem con `chiusura_id: null`; `leggiAvvioGuidato` con `42703` → `{ disponibile: false, fatto: false }`.
  - `chiudiGiorno({ centroId: 'c1', data: '2026-12-24', classeIds: ['k1','k2'] })` inserisce due righe con `classe_id` k1 e k2; con `classeIds: null` una riga con `classe_id: null`.
  - `riapriGiorno(['x'])` con zero righe tolte → lancia.
  - `avvisaAnnullate` con `invoke` che rifiuta → non lancia.
  - `classiFisse([{ id: 'a', singola: false }, { id: 'b', singola: true }])` → solo `a`.
  - `validaLezioneSingola` con adesso = `2026-12-10T08:30:00Z`: data `2026-12-09` → `errori.data`; data `2026-12-10` ora `09:00` → `errori.ora`; `2026-12-10` `18:00`, nome `WOD`, 60, 12 → `{}`.
  - `lezioniVisibiliAtleta`: tiene l'annullata a mano (`chiusura_id: null`), toglie quella con `chiusura_id: 'z'`, tiene una non annullata con `chiusura_id: 'z'` (dato incoerente: si mostra).
- [ ] **Step 2: Run** `npx vitest run src/lib` → FAIL sulle funzioni nuove.
- [ ] **Step 3: Implementare** come da Interfaces (il ripiego `42703` in un aiutante unico nel file).
- [ ] **Step 4: Run** `npx vitest run src/lib` → PASS.
- [ ] **Step 5: Commit** (`src/lib/centroDb.js src/lib/centroSettimana.js src/lib/centroAtleta.js` + i test) «Centro: letture e scritture per lezioni singole e chiusure».

---

### Task 3: La push «lezione annullata» (`send-reminders`)

**Files:**
- Modify: `supabase/functions/send-reminders/centro.ts`, `supabase/functions/send-reminders/index.ts`
- Test: `src/lib/__tests__/promemoriaCentro.test.js` (importa già da `centro.ts`) o un `annullateCentro.test.js` accanto

**Interfaces:**
- Produces (`centro.ts`, puro):
  `avvisiAnnullate(lezioni: { id, data, ora, nome }[], prenotazioni: { lezione_id, atleta_id }[], gia: { user_id, route }[]): Avviso[]` — una push per persona. Una lezione: titolo `Lezione annullata`, corpo `{nome} di {giorno} alle {HH:MM} è annullata.` (giorno: `mar 15 dic`, come date-fns `EEE d MMM` in italiano; scritto a mano in `centro.ts`, niente date-fns nella Edge Function). Più lezioni dello stesso atleta: corpo `Le tue {N} lezioni di {giorno} sono annullate.` (se i giorni sono diversi: `Le tue {N} lezioni prenotate sono annullate.`). Route `/mio-centro?lezione={id della prima per data e ora}`. Salta chi ha già una notifica con una route che contiene l'id di una di quelle lezioni.
- Produces (`index.ts`): modo `lezioni_annullate`, body `{ centro_id, lezione_ids }`. Autorizzato se il chiamante è admin o ha una riga `centro_membri` con ruolo `titolare`/`coach` in quel centro, se no 403. Legge solo le lezioni di quel centro con `annullata = true` fra gli id, i nomi dalle classi, le prenotazioni, le notifiche già mandate (`route like '/mio-centro?lezione=%'` di quegli utenti); inserisce in `notifications` e manda le push come il modo `avviso` (stesso schema: insert, `push_subscriptions` a pezzi da 200, `sendPush`). Non è in `soloAdmin`.
- Consumes: `avvisaAnnullate` (Task 2) lo chiama.

- [ ] **Step 1: Test** di `avvisiAnnullate`: una lezione con due prenotati → due avvisi col testo esatto (`WOD di mar 15 dic alle 18:30 è annullata.`); stesso atleta su due lezioni dello stesso giorno → un avviso `Le tue 2 lezioni di mar 15 dic sono annullate.` e route della prima; un atleta che ha già la notifica di quella lezione → saltato.
- [ ] **Step 2: Run** `npx vitest run src/lib/__tests__/promemoriaCentro.test.js` → FAIL.
- [ ] **Step 3: Implementare** `avvisiAnnullate` e il modo in `index.ts`.
- [ ] **Step 4: Run** il test → PASS; `npx tsc --noEmit -p supabase/functions` se c'è una configurazione, se no `deno check supabase/functions/send-reminders/index.ts` se deno è installato (se non c'è nessuno dei due, dirlo nel rapporto).
- [ ] **Step 5: Commit** «Centro: push ai prenotati quando una lezione è annullata». ⚠️ **Il deploy della funzione non si fa**: lo chiede il committente (colpisce anche il sito).

---

### Task 4: Il tempo reale sulle lezioni

**Files:**
- Create: `src/useLezioniDalVivo.js`
- Modify: `src/components/centro/SettimanaCentro.jsx`, `src/components/centro/HomeCentro.jsx`, `src/pages/CentroAtleta.jsx`
- Test: `src/__tests__/useLezioniDalVivo.test.jsx` (con `src/test/fintoSupabase.js`, che ha già `channel`)

**Interfaces:**
- Produces: `useLezioniDalVivo(centroId: string | null, onCambio: () => void): void` — si abbona a `postgres_changes` (`*`) su `public.centro_lezioni` con `filter: centro_id=eq.{centroId}`, canale `centro_lezioni_{centroId}`; raggruppa gli eventi e chiama `onCambio` una volta dopo 400 ms di silenzio; toglie il canale (`supabase.removeChannel`) allo smontaggio o al cambio di centro. Con `centroId` null non fa niente. Sull'app nativa rilegge anche quando l'app torna attiva (`App.addListener('appStateChange')` con `.catch`), come le notifiche in `Home.jsx`.
- Consumes: le tre schermate passano la loro funzione `leggi` già esistente.

- [ ] **Step 1: Test**: tre eventi in 100 ms → `onCambio` chiamata una volta dopo 400 ms (timer finti); smontaggio → `removeChannel` chiamato; `centroId` null → nessun `channel`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implementare** e collegare nelle tre schermate. **Step 4: Run** `npx vitest run src/__tests__/useLezioniDalVivo.test.jsx src/components/centro` → PASS.
- [ ] **Step 5: Commit** «Centro: le lezioni si aggiornano da sole (Realtime)».

---

### Task 5: Settimana dello staff — aggiungi lezione, chiudi e riapri il giorno; Classi solo fisse

**Files:**
- Create: `src/components/centro/FoglioLezioneSingola.jsx`, `src/components/centro/FoglioChiudiGiorno.jsx`
- Modify: `src/components/centro/SettimanaUI.jsx`, `src/components/centro/SettimanaCentro.jsx`, `src/components/centro/FogliLezione.jsx`, `src/components/centro/ClassiUI.jsx`, `src/pages/Centro.jsx`
- Test: `src/components/centro/__tests__/SettimanaCentro.test.jsx`, `FoglioLezioneSingola.test.jsx`, `FoglioChiudiGiorno.test.jsx`, `ClassiUI` (nel test di Centro o nuovo)

**Interfaces:**
- Consumes: Task 2 (`creaLezioneSingola`, `chiudiGiorno`, `riapriGiorno`, `leggiChiusure`, `avvisaAnnullate`, `classiFisse`, `validaLezioneSingola`).
- `SettimanaCentro` legge anche `leggiChiusure(centro.id, giorni[0])` (solo i sette giorni mostrati) e passa a `SettimanaUI` `chiusurePerGiorno: Map<data, chiusura[]>`. Le funzioni nuove compaiono solo se `leggiChiusure` torna `disponibile: true`.
- `SettimanaUI`, per ogni giorno da oggi in poi: due bottoni piccoli sotto le lezioni, «Aggiungi lezione» e «Chiudi giorno»; se il giorno ha una chiusura di tutto il box la testata del giorno dice `Chiuso` (+ la nota) e al posto di «Chiudi giorno» c'è «Riapri»; con chiusure di sole classi dice `Chiuso: {nomi}`. Nascosti con «Seleziona» acceso.
- `FoglioLezioneSingola({ centroId, data, laterale, onCreata, onChiudi })`: nome, ora, durata, posti (gli stessi controlli di `FoglioClasse`, riusati da Task 7), data fissa nel sottotitolo. Errori del database `lezione passata` → «Quest'ora è già passata.».
- `FoglioChiudiGiorno({ centroId, data, classi, laterale, onChiuso, onChiudi })`: scelta «Tutto il box» (predefinita) o caselle delle classi fisse; nota facoltativa (≤120); conferma con `CustomConfirm` che dice quanti prenotati riceveranno l'avviso (somma `prenotati` delle lezioni del giorno toccate). Dopo `chiudiGiorno` chiama `avvisaAnnullate(centroId, idsAnnullate)`.
- `FogliLezione.aggiorna`: se `campi.annullata === true`, dopo il successo `avvisaAnnullate(centro.id, [aperta.id])`.
- «Riapri»: `CustomConfirm` («Le lezioni di quel giorno tornano prenotabili. Chi era prenotato non riceve avvisi.»), poi `riapriGiorno(ids)`.
- `ClassiUI` e `ProgrammaCentro` mostrano `classiFisse(classi)`; il nome di una lezione continua a venire da **tutte** le classi (anche singole).

- [ ] **Step 1: Test**:
  - Settimana: con una chiusura di tutto il box il 2026-12-12 la testata dice `Chiuso` e c'è «Riapri»; «Chiudi giorno» il 2026-12-11 apre il foglio; un giorno passato non ha i due bottoni; `leggiChiusure` → `disponibile: false` nasconde i bottoni.
  - `FoglioChiudiGiorno`: «Tutto il box» → `chiudiGiorno` con `classeIds: null`; due classi spuntate → `['k1','k2']`; dopo il successo `avvisaAnnullate` con gli id tornati.
  - `FoglioLezioneSingola`: nome vuoto → `Scrivi un nome`, niente chiamata; valido → `creaLezioneSingola` con `{ centroId, data, ora: '18:00', nome, durata_min: 60, posti: 12 }`.
  - Annulla dal foglio della lezione → `avvisaAnnullate('c1', [id])`; ripristina → nessuna push.
  - `ClassiUI` con una classe `singola` → non la mostra.
- [ ] **Step 2: Run** `npx vitest run src/components/centro` → FAIL. **Step 3: Implementare.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** «Centro: lezioni singole e giorni chiusi dalla settimana».

---

### Task 6: Le chiusure lontane

**Files:**
- Create: `src/components/centro/FoglioChiusure.jsx`
- Modify: `src/components/centro/ClassiUI.jsx` (riga «Chiusure» sotto «Nuova classe», con il numero delle future), `src/pages/Centro.jsx`
- Test: `src/components/centro/__tests__/FoglioChiusure.test.jsx`

**Interfaces:**
- `FoglioChiusure({ centroId, classi, laterale, onCambiato, onChiudi })`: elenco delle chiusure da oggi (`leggiChiusure(centroId, oggiRoma())`), raggruppate per data (`gio 24 dic · Tutto il box · Natale`), ognuna con «Riapri»; in alto «Nuova chiusura»: un campo data (`CustomDatePicker`, già nell'app) e poi lo stesso contenuto di `FoglioChiudiGiorno` (riusarlo: `FoglioChiudiGiorno` accetta `data` null e mostra il campo data). Oltre i 28 giorni non ci sono lezioni: niente conferma con i prenotati, solo la chiusura.
- Consumes: Task 2, Task 5 (`FoglioChiudiGiorno`).

- [ ] **Step 1: Test**: elenco di due chiusure nell'ordine delle date con i testi; «Riapri» → `riapriGiorno([id])` e rilettura; nuova chiusura il 2027-04-05 → `chiudiGiorno` con quella data.
- [ ] **Step 2–4**: FAIL → implementare → `npx vitest run src/components/centro` PASS.
- [ ] **Step 5: Commit** «Centro: elenco delle chiusure e chiusure in anticipo».

---

### Task 7: L'avvio guidato

**Files:**
- Create: `src/components/centro/CampiClasse.jsx` (i campi estratti da `FoglioClasse`: nome, giorni, ora, durata, posti, con i loro errori), `src/components/centro/AvvioGuidato.jsx`, `src/useAvvioGuidato.js`
- Modify: `src/components/centro/FoglioClasse.jsx` (usa `CampiClasse`, comportamento identico), `src/pages/Centro.jsx`, `src/components/centro/HomeCentro.jsx`, `src/components/centro/ClassiUI.jsx` (con zero classi fisse il riquadro vuoto ha il bottone «Procedura guidata»)
- Test: `src/components/centro/__tests__/AvvioGuidato.test.jsx`, `FoglioClasse.test.jsx` (deve restare verde senza modifiche)

**Interfaces:**
- `useAvvioGuidato({ centro, ruolo, classi }) → { mostra: boolean, apri(): void, chiudi(): void }`. `mostra` è true solo se: `ruolo === 'titolare'`, `classi` letto (non null), `classiFisse(classi).length === 0`, `leggiAvvioGuidato` → `{ disponibile: true, fatto: false }`. `apri` la riapre a mano (bottone in Classi).
- `AvvioGuidato({ centro, laterale, onFatto, onChiudi })`, in `CorniceFoglio` con titolo `Prepariamo il tuo box`:
  1. Domanda `Hai un orario fisso?` / `Le stesse classi alla stessa ora ogni settimana.` Bottoni `Sì, ho un orario fisso` · `No, cambia ogni settimana` · in basso `Salta per ora`.
  2. Sì → `CampiClasse` + `Salva classe` (→ `salvaClasse`); dopo il primo salvataggio l'elenco delle classi create sopra i campi e due bottoni `Aggiungi un'altra` · `Ho finito`.
  3. `Ho finito` → riepilogo `Ecco la tua settimana` (una riga per classe: `testoGiorni · ora · posti`) e `Vai alla settimana`.
  4. No → una schermata: `Nessun problema: le lezioni le aggiungi dal calendario, giorno per giorno, con «Aggiungi lezione».` + `Vai alla settimana`.
  - Ogni uscita (Salta, Vai alla settimana, X) chiama `segnaAvvioFatto(centro.id)` (errore = solo `console.warn`) e `onFatto`. Con la X a metà del passo 2, le classi già salvate restano.
- Dove si apre: in `Centro.jsx` (`ContenutoCentro`, che legge già le classi) e in `HomeCentro` (titolare, telefono e la parte `inPagina` del computer); `onFatto` rilegge le classi e porta alla settimana (`?scheda=settimana`; dal computer il titolare è già sulla Home).

- [ ] **Step 1: Test**: con `leggiAvvioGuidato` → `fatto: false` e zero classi il titolare vede `Hai un orario fisso?`; un coach no; con una classe fissa no; con `disponibile: false` no; `Salta per ora` → `segnaAvvioFatto('c1')` e il foglio si chiude; percorso Sì: salva una classe → compare nell'elenco → `Ho finito` → riepilogo con `Lun–Ven · 18:30 · 12 posti`; percorso No → testo e `segnaAvvioFatto`.
- [ ] **Step 2–4**: FAIL → implementare → `npx vitest run src/components/centro` PASS (anche `FoglioClasse.test.jsx` invariato).
- [ ] **Step 5: Commit** «Centro: procedura guidata alla prima apertura del box».

---

### Task 8: L'atleta non vede le lezioni dei giorni chiusi

**Files:**
- Modify: `src/pages/CentroAtleta.jsx` (e `src/components/centro/CentroAtletaUI.jsx` se è lì che si raggruppa)
- Test: `src/pages/__tests__/CentroAtleta.test.jsx`

**Interfaces:**
- Consumes: `lezioniVisibiliAtleta` (Task 2), `useLezioniDalVivo` (Task 4, già collegato).
- Le lezioni lette passano da `lezioniVisibiliAtleta` prima di tutto il resto. Un giorno che resta senza lezioni si mostra come gli altri giorni vuoti di oggi (nessuna scritta «Box chiuso»).

- [ ] **Step 1: Test**: tre lezioni lo stesso giorno, una annullata a mano, una chiusa (`chiusura_id: 'z'`, annullata), una normale → si vedono la normale e l'annullata a mano (`Annullata`), non quella chiusa. Un evento Realtime finto che porta la lezione a chiusa → dopo la rilettura sparisce.
- [ ] **Step 2–4**: FAIL → implementare → PASS.
- [ ] **Step 5: Commit** «Centro: l'atleta non vede le lezioni dei giorni chiusi».

---

### Task 9: La demo, la memoria, i controlli finali

**Files:**
- Modify: `src/demoCentro.js` (`rpcCentro`: `centro_lezione_singola`, `centro_avvio_fatto`; `generaLezioniDemo` salta le classi `singola` e i giorni chiusi; un centro demo con `avvio_guidato_fatto: true`), `src/supabaseDemo.js` (se serve: `centro_chiusure` come tabella in memoria con i trigger di annullamento e riattivazione simulati in `rpcCentro`/negli insert), `src/__tests__/demoCentro.test.js`
- Modify: `docs/memoria/centro.md` (sezione «Avvio guidato, lezioni singole, chiusure (11/12/2026)»: cosa c'è, dove sta, lo stato della migrazione, il modo `lezioni_annullate` non pubblicato), `CLAUDE.md` §0-bis (riga **Ventitreesima eccezione**, «⏳ scritta, da applicare a mano», con il nome del file), §4 (riga di `centro_chiusure` nella tabella dei centri), §8 (nessuna chiave nuova del dispositivo: non toccare), `BACKLOG.md` (applicare la migrazione; pubblicare `send-reminders`)

- [ ] **Step 1: Test demo**: in demo una lezione singola si crea e compare nella settimana; una chiusura annulla le lezioni del giorno.
- [ ] **Step 2–4**: FAIL → implementare → PASS.
- [ ] **Step 5: Controlli finali**

Run: `npm test` → tutti verdi (annotare il numero); `npx eslint src/lib/centroDb.js src/components/centro src/pages/Centro.jsx src/pages/CentroAtleta.jsx src/useLezioniDalVivo.js src/useAvvioGuidato.js src/demoCentro.js` → 0 problemi nuovi; `npm run build` → `index` sotto 620 KB (lo controlla `sorvegliaIndex`). Poi `npm run demo` nel browser (`preview_start`): procedura guidata, lezione singola, chiudi e riapri, screenshot.

- [ ] **Step 6: Commit** «Centro: demo e memoria dell'orario guidato».
