# Aggiornamento obbligatorio e consigliato — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dentro l'app (1.2.6) un blocco a tutto schermo sotto la versione minima e un banner sotto la consigliata, comandati da `pushfit.it/versione.json`.

**Architecture:** logica pura in `src/lib/aggiornamento.js` (confronto versioni, stato, url Store); un hook `src/useAggiornamento.js` che legge versione dell'app e file, con cache; un componente `src/components/AvvisoAggiornamento.jsx` (blocco + banner) montato una volta in `App.jsx` accanto ad `AlertHost`.

**Tech Stack:** React 19, `@capacitor/app` (`App.getInfo`, `appStateChange`), `@capacitor/browser`, Vitest + Testing Library, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-06-aggiornamento-obbligatorio-design.md`

## Global Constraints

- URL del file: `https://pushfit.it/versione.json`; contenuto iniziale `{ "minima": "1.2.6", "consigliata": "1.2.6", "messaggio": "" }`.
- Solo con `Capacitor.isNativePlatform()`; sul web niente fetch e niente avviso.
- Errore, file malformato, versione dell'app illeggibile → stato `'niente'`. Mai bloccare per un errore nostro.
- Chiavi: `pushfit_aggiornamento` (ultimo file buono), `pushfit_aggiornamento_visto` (consigliata per cui il banner è stato chiuso). Solo con `leggiJson`/`scriviJson` di `src/lib/offlineQueue.js`.
- Id degli Store solo da `src/lib/linkInvito.js` (`urlAppStore`, `PACCHETTO_ANDROID`, `PLAY_STORE_PUBBLICATO`).
- Testi: blocco titolo «Aggiorna PUSHFIT», corpo «Questa versione non è più supportata. Aggiorna l'app per continuare ad allenarti.»; banner «È disponibile una nuova versione di PUSHFIT»; bottone «Aggiorna». `messaggio` non vuoto sostituisce il corpo. Il nome dell'app nei testi passa da `NOME_APP` di `src/lib/marchio.js`.
- Blocco: nessuna X, nessun bottone «Annulla/Chiudi/Indietro/No» (`indietroAndroid.js` non deve chiuderlo), `z-[200]`, portal su `document.body`.
- Banner: X con `aria-label="Chiudi"`; stile del foglio feedback (`CorniceFoglio`: gradiente `#1b1b1e → #141416`, bordo `white/[.08]`, `rounded-3xl`), CTA `bg-brand text-black font-bold`. Aptica solo da `aptica.js`.
- Ogni test nuovo va visto fallire rompendo il codice che copre (CLAUDE.md §9).

## Review Focus

1. **Android con il Play Store non pubblicato**: `PLAY_STORE_PUBBLICATO = false` → `urlStore('android')` è `null`; il blocco resta senza bottone ma con il testo, non si rompe (test in Task 1 e Task 3).
2. **Versioni con parti diverse** (`1.2` vs `1.2.0`, `1.2.10` vs `1.2.9`, `"1.2.6 "` con spazi): uguaglianza e ordine giusti (Task 1).
3. **`consigliata` minore di `minima` o assente**: decide solo la minima, nessun banner spurio (Task 1).
4. **Rientro dal background** dopo che il file è cambiato: il controllo si rifà su `appStateChange` attivo (Task 2).
5. **`/versione.json` riscritto in `index.html`** dal rewrite SPA: la risposta HTML non è JSON → `'niente'`, non un crash (Task 2: `res.json()` che lancia).

---

### Task 1: Logica pura

**Files:**
- Create: `src/lib/aggiornamento.js`
- Test: `src/lib/__tests__/aggiornamento.test.js`

**Interfaces:**
- Produces:
  - `URL_VERSIONE = 'https://pushfit.it/versione.json'`, `CHIAVE_FILE = 'pushfit_aggiornamento'`, `CHIAVE_VISTO = 'pushfit_aggiornamento_visto'`
  - `confrontaVersioni(a: string, b: string): -1 | 0 | 1 | null`
  - `statoAggiornamento({ versioneApp, file, chiusaFino }): 'blocco' | 'banner' | 'niente'`
  - `fileValido(x: unknown): { minima: string, consigliata: string|null, messaggio: string } | null`
  - `urlStore(piattaforma: 'ios'|'android'|string): string | null`

- [ ] **Step 1: test che falliscono**

```js
describe('confrontaVersioni', () => {
  it('ordina per parte, numericamente', () => {
    expect(confrontaVersioni('1.2.10', '1.2.9')).toBe(1)
    expect(confrontaVersioni('1.2.5', '1.2.6')).toBe(-1)
    expect(confrontaVersioni('1.2', '1.2.0')).toBe(0)
    expect(confrontaVersioni(' 1.2.6 ', '1.2.6')).toBe(0)
  })
  it('null con stringhe non valide', () => {
    expect(confrontaVersioni('abc', '1.2.6')).toBe(null)
    expect(confrontaVersioni(undefined, '1.2.6')).toBe(null)
    expect(confrontaVersioni('1.2.x', '1.2.6')).toBe(null)
  })
})
describe('statoAggiornamento', () => {
  const file = { minima: '1.2.6', consigliata: '1.3.0', messaggio: '' }
  it('blocco sotto la minima', () => expect(statoAggiornamento({ versioneApp: '1.2.5', file, chiusaFino: null })).toBe('blocco'))
  it('banner sotto la consigliata', () => expect(statoAggiornamento({ versioneApp: '1.2.6', file, chiusaFino: null })).toBe('banner'))
  it('niente se il banner è stato chiuso per quella consigliata', () => expect(statoAggiornamento({ versioneApp: '1.2.6', file, chiusaFino: '1.3.0' })).toBe('niente'))
  it('il banner torna con una consigliata più nuova', () => expect(statoAggiornamento({ versioneApp: '1.2.6', file, chiusaFino: '1.2.9' })).toBe('banner'))
  it('niente se aggiornata', () => expect(statoAggiornamento({ versioneApp: '1.3.0', file, chiusaFino: null })).toBe('niente'))
  it('niente con file o versione invalidi', () => {
    expect(statoAggiornamento({ versioneApp: '1.2.0', file: null, chiusaFino: null })).toBe('niente')
    expect(statoAggiornamento({ versioneApp: 'boh', file, chiusaFino: null })).toBe('niente')
  })
  it('consigliata assente o minore della minima: decide la minima', () => {
    expect(statoAggiornamento({ versioneApp: '1.2.6', file: { minima: '1.2.6', consigliata: null, messaggio: '' }, chiusaFino: null })).toBe('niente')
    expect(statoAggiornamento({ versioneApp: '1.2.5', file: { minima: '1.2.6', consigliata: '1.2.0', messaggio: '' }, chiusaFino: null })).toBe('blocco')
  })
})
describe('fileValido', () => {
  it('accetta il file della spec', () => expect(fileValido({ minima: '1.2.6', consigliata: '1.2.6', messaggio: '' })).toEqual({ minima: '1.2.6', consigliata: '1.2.6', messaggio: '' }))
  it('rifiuta minima mancante o non valida, array, stringhe', () => {
    for (const x of [null, '<html>', [], {}, { minima: 'x' }]) expect(fileValido(x)).toBe(null)
  })
  it('consigliata non valida → null, messaggio non stringa → ""', () => expect(fileValido({ minima: '1.2.6', consigliata: 3, messaggio: 7 })).toEqual({ minima: '1.2.6', consigliata: null, messaggio: '' }))
})
describe('urlStore', () => {
  it('iOS → App Store', () => expect(urlStore('ios')).toBe('https://apps.apple.com/app/id6769451686'))
  it('Android → null finché il Play Store non è pubblicato', () => expect(urlStore('android')).toBe(null))
  it('web → null', () => expect(urlStore('web')).toBe(null))
})
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/aggiornamento.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** implementare. `confrontaVersioni`: `trim`, split su `.`, ogni parte `/^\d+$/` altrimenti `null`, parti mancanti = 0. `urlStore('android')`: `PLAY_STORE_PUBBLICATO ? \`https://play.google.com/store/apps/details?id=${PACCHETTO_ANDROID}\` : null` (senza referrer).
- [ ] **Step 4:** stesso comando → PASS. Rompere a turno il confronto numerico e il controllo `chiusaFino` e vedere fallire i test giusti, poi ripristinare.
- [ ] **Step 5:** commit `Aggiornamento obbligatorio: la logica` (`git add` dei due file per nome).

### Task 2: Hook `useAggiornamento`

**Files:**
- Create: `src/useAggiornamento.js`
- Test: `src/__tests__/useAggiornamento.test.jsx`

**Interfaces:**
- Consumes: tutto il Task 1; `leggiJson`, `scriviJson`.
- Produces: `useAggiornamento(): { stato: 'blocco'|'banner'|'niente', messaggio: string, url: string|null, chiudiBanner: () => void }`
  - `chiudiBanner` scrive `CHIAVE_VISTO = file.consigliata` e porta lo stato a `'niente'`.

- [ ] **Step 1: test che falliscono** (mock di `@capacitor/core`, `@capacitor/app` con `getInfo` e `addListener` che salva il callback, `globalThis.fetch` finto; `renderHook`):
  - `web: non chiama fetch e resta 'niente'` (`isNativePlatform` → false).
  - `nativo, 1.2.5 con minima 1.2.6 → 'blocco'` e il file salvato in `pushfit_aggiornamento`.
  - `rete giù usa l'ultimo file salvato` (fetch che rifiuta, cache con minima 1.2.6, app 1.2.5 → `'blocco'`).
  - `rete giù senza cache → 'niente'`.
  - `risposta HTML (json() che lancia) → 'niente'` e cache **non** sovrascritta.
  - `getInfo che rifiuta → 'niente'`.
  - `rientro in primo piano ricontrolla`: primo fetch con minima 1.2.5 (`'niente'`), poi callback `appStateChange({ isActive: true })` con fetch che dà minima 1.2.6 → `'blocco'`.
  - `chiudiBanner` con consigliata 1.3.0 → `'niente'` e `pushfit_aggiornamento_visto` = `"1.3.0"`.
- [ ] **Step 2:** `npx vitest run src/__tests__/useAggiornamento.test.jsx` → FAIL.
- [ ] **Step 3:** implementare. `fetch(URL_VERSIONE, { cache: 'no-store', signal })` con `AbortController` a 5000 ms; `res.ok` e `fileValido(await res.json())` → salva in cache; altrimenti cache. Listener `CapacitorApp.addListener('appStateChange', …)` con `.catch(() => {})` e `remove` al cleanup. `url = urlStore(Capacitor.getPlatform())`.
- [ ] **Step 4:** PASS; rompere il ramo cache e il listener, vedere fallire, ripristinare.
- [ ] **Step 5:** commit `Aggiornamento obbligatorio: il controllo`.

### Task 3: Blocco, banner, montaggio, sito e memoria

**Files:**
- Create: `src/components/AvvisoAggiornamento.jsx`, `public/versione.json`
- Modify: `src/App.jsx` (accanto ad `<AlertHost />`, dentro `BrowserRouter`), `vercel.json`, `CLAUDE.md` §8 (le due chiavi), `docs/memoria/app-store.md` (sezione «Aggiornamento obbligatorio»: come si usa, i 4 passi della spec, l'avvertimento sugli Store), `docs/memoria/struttura.md` (i tre file nuovi)
- Test: `src/components/__tests__/AvvisoAggiornamento.test.jsx`

**Interfaces:**
- Consumes: `useAggiornamento()` del Task 2.
- Produces: `export default function AvvisoAggiornamento()` (nessuna prop); dentro due componenti `Blocco({ messaggio, url })` e `Banner({ messaggio, url, onChiudi })`, esportati con nome per i test.

- [ ] **Step 1: test che falliscono** (si testano `Blocco` e `Banner` con le props):
  - `Blocco` mostra «Aggiorna PUSHFIT» e il corpo standard; con `messaggio` mostra quello.
  - `Blocco` non ha nessun bottone con nome `Chiudi`, `Annulla`, `Indietro`, `No` (`queryByRole('button', { name })` → null).
  - `Blocco` con `url = null` non ha il bottone «Aggiorna» ma mostra il testo.
  - tocco su «Aggiorna» chiama `Browser.open({ url })` (mock di `@capacitor/browser`).
  - `Banner` mostra «È disponibile una nuova versione di PUSHFIT»; la X (`name: 'Chiudi'`) chiama `onChiudi`.
- [ ] **Step 2:** `npx vitest run src/components/__tests__/AvvisoAggiornamento.test.jsx` → FAIL.
- [ ] **Step 3:** implementare con gli stili dei Global Constraints. Blocco: `fixed inset-0 z-[200] bg-[#0B0B0B]`, centrato, `<Logo altezza={…} />`, `pt-[env(safe-area-inset-top)]`. Banner: `fixed top-[calc(env(safe-area-inset-top)+.5rem)] inset-x-3 z-[190]`, `battito()` al montaggio. `AvvisoAggiornamento` rende `Blocco`, `Banner` o `null` secondo `stato`. Montarlo in `App.jsx` subito dopo `<AlertHost />`.
- [ ] **Step 4:** PASS; togliere apposta il `messaggio` e il controllo su `url` e vedere fallire, ripristinare.
- [ ] **Step 5:** `public/versione.json` con il contenuto dei Global Constraints. In `vercel.json` → `headers` un blocco `{ "source": "/versione.json", "headers": [ { "key": "Access-Control-Allow-Origin", "value": "*" }, { "key": "Cache-Control", "value": "no-cache" }, { "key": "Content-Type", "value": "application/json" } ] }`.
- [ ] **Step 6:** `npm run build` e `ls dist/versione.json` (deve esserci); `npm run dev`, aprire `http://localhost:5173/versione.json` → JSON, non HTML.
- [ ] **Step 7:** `npm test` tutta la suite → verde (conteggio da annotare); `npx eslint src/lib/aggiornamento.js src/useAggiornamento.js src/components/AvvisoAggiornamento.jsx` → 0 problemi.
- [ ] **Step 8:** aggiornare `CLAUDE.md` §8 e le due note in `docs/memoria/`; commit `Aggiornamento obbligatorio: blocco e banner` con i file per nome.

### Dopo il piano (del committente)

- Prova sul telefono: con `npm run ios` e un `versione.json` servito in locale (o una preview) con `minima` alta → blocco; con `consigliata` alta → banner, X, riapertura.
- Il file vale per le app solo dopo `git push origin app:main`.
