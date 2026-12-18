# Report e Analisi insieme — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** un selettore «Settimana · 4 · 8 · 12 · 26» nel Report (squadra e atleta) che, sui periodi lunghi, mostra i grafici di Analisi; `/analisi` diventa un rimando.

**Architecture:** la parte di `Analisi.jsx` che legge e disegna diventa `AnalisiPeriodo` (pigro), che legge periodo e categoria dall'URL e riceve `atletaId`. Il Report sceglie fra la settimana e `AnalisiPeriodo` in base a `?periodo=`. La logica del periodo e dei percorsi sta in `src/lib/periodoReport.js`.

**Tech Stack:** React 19, React Router 7, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-17-report-e-analisi-insieme-design.md`

## Global Constraints

- Tutto nella copia `../fleofit-app-prove-recap`; niente commit lì.
- Periodi: `settimana`, 4, 8, 12, 26 (`PERIODI` di `src/lib/analisi.js`); predefinito della pagina: `settimana`; il rimando da `/analisi` usa 8.
- Grafici solo con `lazy()` (CLAUDE.md §2). Esporta CSV e Stampa solo su desktop.
- Nessun numero inventato: «—» dove manca (CLAUDE.md §9).

## Review Focus

1. `?periodo=` sbagliato (`7`, `abc`) → si apre la Settimana, non una pagina rotta.
2. `/analisi?atleta=X&periodo=12&categoria=Running` → `/report/X?periodo=12&categoria=Running`.
3. Report atleta su un periodo lungo legge e mostra solo quell'atleta.
4. Sul telefono (375px) nessun riquadro esce dallo schermo: mappa e tabella scorrono o diventano lista.
5. Passando da un periodo lungo a «Settimana» tornano frecce e indicazioni.

---

### Task 1: `periodoReport.js`

**Files:** Create `src/lib/periodoReport.js`, Test `src/lib/__tests__/periodoReport.test.js`

**Interfaces — Produces:**
- `PERIODI_REPORT = ['settimana', 4, 8, 12, 26]`
- `leggiPeriodo(params: URLSearchParams): 'settimana' | number` (non valido → `'settimana'`)
- `percorsoReport({ atletaId?, periodo, categoria? }): string` (`settimana` non scrive `periodo`)
- `percorsoDaAnalisi(search: string): string` (periodo assente → 8)

- [ ] Test: `leggiPeriodo('?periodo=12')` → 12; `?periodo=7`, `?periodo=abc`, vuoto → `'settimana'`; `percorsoReport({ atletaId: 'x', periodo: 8 })` → `/report/x?periodo=8`; `percorsoReport({ periodo: 'settimana' })` → `/report`; `percorsoDaAnalisi('?atleta=X&periodo=12&categoria=Running')` → `/report/X?periodo=12&categoria=Running`; `percorsoDaAnalisi('')` → `/report?periodo=8`.
- [ ] Vederlo fallire, implementare, vederlo passare.

### Task 2: `AnalisiPeriodo` e il rimando

**Files:** Create `src/components/AnalisiPeriodo.jsx`; Modify `src/pages/Analisi.jsx` (solo `<Navigate to={percorsoDaAnalisi(search)} replace />`), `src/components/AnalisiUI.jsx` (griglie che vanno a una colonna sul telefono, `ListaAnalisi` per il telefono); Test: `src/pages/__tests__/Analisi.test.jsx` riscritto su `AnalisiPeriodo`.

**Interfaces — Produces:** `export default function AnalisiPeriodo({ atletaId = null })`: periodo e categoria da `useSearchParams`; un tocco su un atleta → `navigate(percorsoReport({ atletaId: id, periodo, categoria }))`.

- [ ] Riscrivere i test di Analisi: lettura a pagine, lettura fallita, clic su un atleta → `/report/a1?periodo=8`, storico esercizio solo con `atletaId`, CSV su desktop, come sta, lettura a pagine di come sta; più: `/analisi?atleta=a1` → `/report/a1?periodo=8`; sul telefono niente «Esporta CSV» e la tabella è una lista.
- [ ] Vederli fallire, spostare il codice, vederli passare.

### Task 3: il selettore nel Report

**Files:** Modify `src/components/ReportUI.jsx` (`SceltaPeriodo`, testate con `periodo`/`intervallo`), `src/components/ReportDesktop.jsx`, `src/components/ReportAtletaUI.jsx`, `src/pages/WeeklyReport.jsx`, `src/pages/AthleteReport.jsx`; Test: `ReportSettimanale.test.jsx`, `ReportAtleta.test.jsx`.

**Interfaces — Consumes:** Task 1, Task 2. **Produces:** `SceltaPeriodo({ periodo, onCambia })` con bottoni «Settimana», «4 sett», «8», «12», «26» (`aria-pressed`).

- [ ] Test: nel report squadra toccare «8» scrive `?periodo=8`, nasconde le frecce e mostra «Aderenza per settimana»; tornare a «Settimana» rimette le frecce; nel report atleta `?periodo=8` mostra i grafici di quell'atleta e niente «Prossima settimana»; `?periodo=7` apre la Settimana.
- [ ] Vederli fallire, implementare, vederli passare.

### Task 4: i link

**Files:** Modify `src/components/BarraAlta.jsx` (tolta «Analisi»), `src/pages/Home.jsx` (`onAnalisi` → `/report?periodo=8`); test che citano la voce.

- [ ] Aggiornare i test che contano le voci della barra, poi il codice.

### Chiusura

- `npx vitest run` nella copia, `npx eslint` sui file toccati.
- Browser a 375px e 1280px: squadra e atleta, tutti i periodi, console pulita.
