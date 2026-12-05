# Home atleta — stile «Trio» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** I dati della Home atleta diventano una carta «Trio» (tre anelli + frase, stile Bevel su fondo scuro), e le card sotto i dati prendono lo stesso linguaggio.

**Architecture:** Logica pura in `src/lib/trioDati.js` (dai numeri ai tre anelli + frase, Garmin o settimana); presentazione in `src/components/CardTrio.jsx`. `DatiAtleta` (pigro) sceglie la fonte come oggi e rende `CardTrio` al posto di `CardRecupero` e del bento. Le card sotto prendono la costante di stile `CARTA_TRIO`.

**Tech Stack:** React 19, Tailwind 4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-05-home-atleta-stile-design.md` · prova approvata: `../fleofit-app-home-atleta/src/components/ProposteDati.jsx` (variante `Trio`).

## Global Constraints
- Niente emoji nei testi.
- Fondo scuro, colori solo dai token: giallo `brand`, magenta `custom`, azzurro `running`, verde acqua `gym` (`src/lib/colori.js` per gli SVG).
- Un dato che manca = «—» e anello vuoto, mai 0 (CLAUDE.md §9).
- `DatiAtleta` resta pigro; `trioDati.js` e `CardTrio` si importano solo da lì (peso di `index`).
- Nessuna migrazione.
- I 7 giorni e `HeroOggi` NON cambiano.

## Review Focus
- Prima settimana con meno di `MINIMO_PRECEDENTI` allenamenti → Fatica «—», non una media di 1-2 numeri.
- Settimana con 0 assegnati → «Fatti» mostra «—», non «0/0».
- Garmin con solo il sonno (niente Body Battery/stress) → due anelli «—», frase presente.
- Garmin `fermo` o lettura lenta oltre `attesaMs` → la Trio della settimana (comportamento attuale di `DatiAtleta`).
- RPE come stringa `'-'` (default di `weeklyStats.avgRpe`) → «—».

---

### Task 1: `trioDati.js` — i tre anelli e la frase

**Files:**
- Create: `src/lib/trioDati.js`
- Test: `src/lib/__tests__/trioDati.test.js`

**Interfaces:**
- Produces:
  - `trioSettimana({ fatti:number, totale:number, rpe:number|string|null, serie:number, minuti:number, rpeAttiva:boolean }) → Trio`
  - `trioGarmin(riepilogo) → Trio` (`riepilogo` = output di `riepilogoRecupero`)
  - `Trio = { titolo:string, frase:{ forte:string, testo:string }, voci:[{ chiave, nome, valore:string|null, unita:string, p:number(0..1), colore:'brand'|'custom'|'running'|'gym' }] }` — `valore:null` ⇒ la UI mostra «—» e `p` = 0.

- [ ] **Step 1: test che falliscono** — casi:
  - settimana `{fatti:2,totale:5,rpe:8,serie:1,minuti:105,rpeAttiva:true}` → voci `Fatti '2' unita '/5' p .4 brand`, `Fatica '8.0' '/10' p .8 custom`, `Di fila '1' 'gg' gym`; titolo `'La tua settimana'`; `frase.testo` contiene `'2 allenamenti su 5'` e nessuna emoji (`/\p{Extended_Pictographic}/u` non matcha).
  - `totale:0` → Fatti `valore null`; `rpe:'-'` o `rpeAttiva:false` → Fatica `valore null`.
  - garmin: `trioGarmin(riepilogo)` con `tessere` bb=72, stress=24 e `sonno.punteggio`=81 → `Recupero '72' brand`, `Sonno '81' running`, `Stress '24' gym`, titolo `'Recupero'`, `frase` === `riepilogo.frase` (forte+testo).
  - garmin senza bb/stress → quelle due voci `valore null`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/trioDati.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** implementare. Frasi settimana (copia fissata): settimana chiusa (`fatti>=totale>0`) forte `'Settimana chiusa.'`, altrimenti `'Sei sulla buona strada.'`; testo `'{fatti} allenamenti su {totale}, {minuti} minuti in tutto.'` + se Fatica c'è `' Fatica media {x}: tieni d’occhio il recupero.'` (x>7) o `' carico ben gestito.'`. `p` dello stress = valore/100; Di fila p = min(serie/7,1).
- [ ] **Step 4:** test PASS; rompere apposta una soglia e vederlo fallire (CLAUDE.md §9).
- [ ] **Step 5:** commit `Home atleta: i dati della carta Trio`.

### Task 2: `CardTrio` e `DatiAtleta`

**Files:**
- Create: `src/components/CardTrio.jsx`
- Modify: `src/components/DatiAtleta.jsx`, `src/pages/Home.jsx` (blocco `altrimenti` del bento → props della settimana)
- Test: `src/components/__tests__/CardTrio.test.jsx`, aggiornare `DatiAtleta.test.jsx`, `HomeMessaggi.test.jsx` (test d'ordine)

**Interfaces:**
- Consumes: `trioSettimana`, `trioGarmin` (Task 1).
- Produces: `CardTrio({ trio })`; `export const CARTA_TRIO` (stringa di classi: `rounded-[26px] bg-[#161618] border border-white/[.06] shadow-[0_10px_30px_rgba(0,0,0,.45),inset_0_1px_0_rgba(255,255,255,.05)]`); `DatiAtleta({ athleteId, settimana, attesaMs })` dove `settimana` = argomenti di `trioSettimana`.

- [ ] **Step 1: test che falliscono**: `CardTrio` rende 3 `role="img"` con `aria-label` «Fatti 2 su 5» ecc., «—» per `valore:null`, il titolo `h2`; `DatiAtleta` con Garmin → testo «Recupero» e niente `CardRecupero`; senza → «La tua settimana».
- [ ] **Step 2:** vitest → FAIL.
- [ ] **Step 3:** `CardTrio` = la variante `Trio` della prova (anelli 86px, spessore 8, divisori `divide-white/[.06]`, fascia superiore `#1c1c1f`, frase `forte` in grassetto bianco + testo grigio 14px); anelli con la classe `anello-progresso` per l'entrata. `DatiAtleta`: stessa logica di attesa/`fermo`, ma rende `<CardTrio trio={…}/>` in entrambi i rami. In `Home.jsx` il bento (`AnelloSettimana`, `CellaSerie`, `CellaVolume`, celle della prima settimana) esce dal ramo atleta; `rpeAttiva = !primaSettimana || completati.length >= MINIMO_PRECEDENTI`. Rimuovere gli import non più usati.
- [ ] **Step 4:** `npm test` tutto verde; `npm run build` e controllare che `index` non cresca oltre ~1 KB.
- [ ] **Step 5:** commit `Home atleta: la carta Trio al posto del bento e del recupero`.

### Task 3: le card sotto in stile Trio

**Files:**
- Modify: `src/components/InvitoRisultato.jsx`, `BannerObiettivo` e `ListaInArrivo` in `src/components/HomeAtletaUI.jsx`
- Test: snapshot di classe in `HomeMessaggi.test.jsx` o test esistenti dei componenti

**Interfaces:** Consumes `CARTA_TRIO` — ⚠️ copiare il valore in una costante di `HomeAtletaUI.jsx` invece di importarlo da `CardTrio` (che sta nel chunk pigro).

- [ ] **Step 1:** test: le tre card hanno `rounded-[26px]` e `bg-[#161618]`; nessuna classe `uppercase` nelle loro etichette.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** sostituire superficie/bordo/ombra con lo stile Trio; etichette in maiuscoletto → testo normale 13px `text-gray-400`. Attenzione alla trappola dei due bordi Tailwind (CLAUDE.md §9): togliere il vecchio, non sommarlo.
- [ ] **Step 4:** `npm test` verde; verifica in `npm run demo:atleta` (Sara) con screenshot.
- [ ] **Step 5:** commit `Home atleta: le card sotto in stile Trio`; aggiornare `docs/memoria/home-atleta.md` con una sezione «Lo stile Trio (05/12/2026)».
