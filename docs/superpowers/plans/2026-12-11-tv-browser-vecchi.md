# La TV sui browser vecchi — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** chi apre `/tv` con un browser vecchio finisce su `/tv-vecchia`, la stessa TV generata dallo stesso codice per i browser vecchi; i browser recenti restano sulla TV di oggi, non toccata.

**Architecture:** uno script ES5 in linea in `index.html` controlla il browser solo su `/tv` e, se è vecchio, fa `location.replace('/tv-vecchia' + search)`. Una seconda build (`vite.config.tv-vecchia.ts`) costruisce `tv-vecchia.html` → `src/tvVecchia.jsx`, che monta `TVDashboard` con JS tradotto e polyfill (`@vitejs/plugin-legacy`, solo legacy) e CSS appiattito da un plugin PostCSS dell'app (`tools/cssVecchio.js`). Vercel serve `/tv-vecchia` con la sua pagina.

**Tech Stack:** Vite 8, `@vitejs/plugin-legacy` (+ `terser`), PostCSS (già presente), vitest, acorn (già presente).

**Spec:** `docs/superpowers/specs/2026-12-11-tv-browser-vecchi-design.md`

## Global Constraints

- La TV moderna e il resto dell'app restano **identici**: `vite.config.ts` torna com'era prima di oggi (nessun `target`, `cssTarget`, `senzaLayer`; `LIMITE_AVVIO_KB = 700`).
- Il codice della TV (`TVDashboard.jsx`, `TVDashboardUI.jsx`, `src/lib/*`) non si duplica e non si ritocca per la versione vecchia: le differenze stanno solo nella build e nel CSS di `/tv-vecchia`.
- Lo script di controllo è **ES5 puro** (niente `let`, `const`, frecce, template): un browser vecchio deve riuscire a leggerlo.
- Nessun browser moderno deve finire su `/tv-vecchia`.
- Testi e commenti in italiano; il nome dell'app solo da `NOME_APP`.
- Fuori ambito: i certificati HTTPS delle TV con Android sotto la 7.1.

## Review Focus

- `/tv?...` con parametri (oggi nessuno, ma un domani un `?codice=`): la query va portata su `/tv-vecchia` — test nel Task 2.
- `/tv/` con la barra in fondo o `/TV`: va trattato come `/tv` — test nel Task 2.
- Un browser che ha `CSS.supports` ma non `color-mix` (Chrome 49–110) è vecchio; uno senza `window.CSS` del tutto (Chrome < 28) è vecchio e lo script non deve lanciare errori — test nel Task 2.
- Variabile CSS con valore di riserva (`var(--x, 4px)`) o non definita in `:root`: il valore di riserva resta, la dichiarazione non sparisce in silenzio — test nel Task 3.
- `/tv-vecchia` aperta da un browser moderno (chi copia il link): deve funzionare uguale, non rimandare in giro — verifica nel Task 5.

---

### Task 1: Annullare la modifica di oggi a `vite.config.ts`

**Files:**
- Modify: `vite.config.ts` (togliere `senzaLayer`, `target`, `cssTarget`, il commento sui 22 KB; `LIMITE_AVVIO_KB = 700`)
- Modify: `docs/memoria/scheda-workout.md` (la sezione «TV sui browser delle Smart TV (11/12/2026)»: riscriverla rimandando allo spec e a questo piano)

- [ ] **Step 1:** `git diff vite.config.ts` deve mostrare solo le righe aggiunte oggi; riportarle via con `git checkout vite.config.ts` **solo dopo** aver controllato che il diff non contenga altro.
- [ ] **Step 2:** `npm run build` → nessun avviso di `sorveglia-avvio`, e `grep -c "@layer" dist/assets/index-*.css` > 0 (la TV moderna è di nuovo quella di prima).
- [ ] **Step 3:** riscrivere la nota in `scheda-workout.md`: causa (Tailwind 4/Vite 8 per Chrome 111+), scelta (controllo + `/tv-vecchia` generata), rimando a spec e piano.
- [ ] **Step 4: Commit**

```bash
git add vite.config.ts docs/memoria/scheda-workout.md
git commit -m "TV: si torna alla build di prima, la versione vecchia avrà la sua"
```

### Task 2: Il controllo in `index.html`

**Files:**
- Modify: `index.html` (uno `<script>` in linea nel `<head>`, **prima** di qualunque script del modulo, con il commento `<!-- controllo-tv -->` subito sopra per ritrovarlo)
- Test: `src/lib/__tests__/controlloTv.test.js`

**Interfaces:**
- Produces: il percorso `/tv-vecchia` (con la query originale) che il Task 4 serve.

- [ ] **Step 1: Scrivere il test che fallisce.** Legge `index.html`, estrae il contenuto dello script dopo `<!-- controllo-tv -->`, e:

```js
import { parse } from 'acorn'
// è ES5: acorn con ecmaVersion 5 non lancia
expect(() => parse(codice, { ecmaVersion: 5 })).not.toThrow()

// esegue il codice con un window finto: new Function('window', codice)(finto)
// finto = { location: { pathname, search, replace: vi.fn() }, CSS }
casi:
- pathname '/tv', CSS.supports → false       ⇒ replace('/tv-vecchia')
- pathname '/tv', search '?a=1', supports false ⇒ replace('/tv-vecchia?a=1')
- pathname '/tv/' e '/TV', supports false     ⇒ replace('/tv-vecchia')
- pathname '/tv', window.CSS assente          ⇒ replace('/tv-vecchia'), nessun errore
- pathname '/tv', supports → true             ⇒ replace non chiamato
- pathname '/', '/tv-vecchia', '/collega-tv/1234', supports false ⇒ replace non chiamato
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/controlloTv.test.js` → FAIL (script non trovato).
- [ ] **Step 3: Scrivere lo script.** Vecchio = `!(window.CSS && CSS.supports && CSS.supports('color', 'color-mix(in srgb, red, red)'))`. `color-mix` (Chrome 111, Safari 16.2, Firefox 113) è esattamente la soglia di Tailwind 4, quindi nessun browser che regge la TV di oggi viene mandato via. Tutto dentro un `try { … } catch (e) {}`.
- [ ] **Step 4:** il test passa. Poi **rompere apposta** lo script (es. confronto su `/tv-vecchio`) e vederlo fallire, quindi ripristinare (CLAUDE.md §9).
- [ ] **Step 5: Commit**

```bash
git add index.html src/lib/__tests__/controlloTv.test.js
git commit -m "TV: i browser vecchi passano a /tv-vecchia"
```

### Task 3: Il CSS appiattito (`tools/cssVecchio.js`)

**Files:**
- Create: `tools/cssVecchio.js`
- Test: `src/lib/__tests__/cssVecchio.test.js`

**Interfaces:**
- Produces: `export function appiattisciCss(css: string): string` e `export const pluginCssVecchio: import('postcss').Plugin` (nome `'css-vecchio'`), usati dal Task 4.

- [ ] **Step 1: Test che falliscono**, ognuno con `appiattisciCss(input)`:

```js
// @layer: involucri tolti, regole tenute nell'ordine
'@layer a,b;@layer a{.x{color:red}}@layer b{.y{color:blue}}' → contiene '.x{color:red}' prima di '.y{color:blue}', nessun '@layer'
// variabili di :root (e :host) risolte, anche a catena
':root{--c:#f1c517;--d:var(--c)}.x{color:var(--d)}' → '.x{color:#f1c517}'
// valore di riserva
'.x{margin:var(--nessuna, 4px)}' → '.x{margin:4px}'
// variabile non risolvibile senza riserva: la dichiarazione resta com'è
'.x{transform:var(--tw-rotate)}' → contiene 'var(--tw-rotate)'
// @property tolto
'@property --tw-x{syntax:"*";inherits:false}' → ''
// oklch / color-mix → rgb
'.x{color:oklch(70% .1 200)}' → contiene 'rgb('
```

- [ ] **Step 2:** `npx vitest run src/lib/__tests__/cssVecchio.test.js` → FAIL.
- [ ] **Step 3: Scrivere `appiattisciCss`** con `postcss`: 1) toglie `@layer` (come il `senzaLayer` del Task 1: `replaceWith(r.nodes)`, le dichiarazioni vuote si tolgono) e `@property`; 2) raccoglie le variabili dichiarate in `:root`, `:host`, `:root,:host` e le sostituisce in ogni `var()` (ricorsivo, con limite di 10 passaggi contro i cicli); lascia la dichiarazione intatta se resta un `var()` senza valore; 3) colori moderni → rgb con `lightningcss` `transform({ targets: { chrome: 30 << 16 } })` sul risultato. `pluginCssVecchio` applica la stessa cosa nel `generateBundle` della build (stesso schema del `senzaLayer`).
- [ ] **Step 4:** test verdi; rompere apposta un caso (es. non togliere `@property`), vederlo fallire, ripristinare.
- [ ] **Step 5: Commit**

```bash
git add tools/cssVecchio.js src/lib/__tests__/cssVecchio.test.js
git commit -m "TV vecchia: il CSS appiattito per i browser vecchi"
```

### Task 4: La pagina `/tv-vecchia` e la sua build

**Files:**
- Create: `tv-vecchia.html` (copia minima di `index.html`: stesso `<title>`, meta viewport, fondo `#0B0B0B`, `<div id="root">`, `<script type="module" src="/src/tvVecchia.jsx">`; **senza** lo script del Task 2)
- Create: `src/tvVecchia.jsx` (import `./lib/traslocoChiavi`, `./index.css`; `createRoot(...).render(<TVDashboard />)` senza router né `StrictMode`; un `ResizeObserver` di ripiego se manca: una classe che chiama la funzione su `window.resize`)
- Create: `vite.config.tv-vecchia.ts`
- Modify: `package.json` (`"build": "vite build && vite build -c vite.config.tv-vecchia.ts"`; devDependency `@vitejs/plugin-legacy`, `terser`)
- Modify: `vercel.json` (prima del `/(.*)`: `{ "source": "/tv-vecchia", "destination": "/tv-vecchia.html" }`)
- Test: `src/lib/__tests__/buildTvVecchia.test.js`

**Interfaces:**
- Consumes: `pluginCssVecchio` (Task 3); il percorso `/tv-vecchia` (Task 2).

- [ ] **Step 1: Test che fallisce** (statico, senza build): legge `vercel.json` e verifica che la regola `/tv-vecchia` stia **prima** di `/(.*)`; legge `package.json` e verifica che `build` lanci anche `vite.config.tv-vecchia.ts`; importa `src/tvVecchia.jsx` come testo e verifica che importi `./pages/TVDashboard`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** `npm i -D @vitejs/plugin-legacy terser` e scrivere i file. `vite.config.tv-vecchia.ts`: `plugins: [react(), tailwindcss(), legacy({ targets: ['chrome >= 30', 'android >= 4.4', 'safari >= 9'], renderModernChunks: false, additionalLegacyPolyfills: ['whatwg-fetch'] }), pluginCssVecchio]`; `build: { outDir: 'dist', emptyOutDir: false, rollupOptions: { input: 'tv-vecchia.html' } }`; `base: '/'`; `define` uguale a quello di `vite.config.ts` se ce n'è uno. Installare anche `whatwg-fetch` se plugin-legacy lo chiede.
- [ ] **Step 4:** test verdi; `npm run build` termina senza errori; in `dist/` ci sono `tv-vecchia.html` e i suoi `*-legacy-*.js`; `grep -c "@layer\|oklch\|@property" dist/assets/` sul CSS della pagina vecchia = 0; il CSS di `index` invece conserva `@layer`.
- [ ] **Step 5:** controllare che `npm run ios` / `npm run android` non si rompano (la pagina in più nel bundle nativo è innocua; se pesa, toglierla dalla sync con un passo nel comando).
- [ ] **Step 6: Commit**

```bash
git add tv-vecchia.html src/tvVecchia.jsx vite.config.tv-vecchia.ts package.json package-lock.json vercel.json src/lib/__tests__/buildTvVecchia.test.js
git commit -m "TV vecchia: la pagina generata dallo stesso codice della TV"
```

### Task 5: Prova nei Chromium vecchi e ritocchi

**Files:**
- Modify (solo se serve): `tools/cssVecchio.js`, `src/tvVecchia.jsx`, `vite.config.tv-vecchia.ts`
- Modify: `docs/memoria/scheda-workout.md` (esito e soglia raggiunta), `CLAUDE.md` §2 (una riga: la build fa anche `/tv-vecchia`; §11: i file nuovi rimandano a `scheda-workout.md`)

- [ ] **Step 1:** chiedere al committente il permesso di scaricare Chromium **53** e uno del 2014 circa (es. 38) da `commondatastorage.googleapis.com/chromium-browser-snapshots`, nome, fonte e peso, nella cartella temporanea della sessione.
- [ ] **Step 2:** `npm run build` e preview (`sito-costruito`, porta 5202). In ciascun Chromium vecchio, da riga di comando con `--user-data-dir` temporanea e `--remote-debugging-port`: aprire `http://localhost:5202/tv` → l'indirizzo diventa `/tv-vecchia`, si vedono codice a 4 cifre e QR. Screenshot con `--headless --screenshot` se la versione lo supporta.
- [ ] **Step 3:** collegare la TV con un workout (ambiente demo o il telefono del committente) e controllare locandina, carosello e timer. Ogni differenza visibile si corregge nel CSS appiattito (es. `gap` delle flexbox → margini, con un test nuovo in `cssVecchio.test.js`), mai nella TV moderna.
- [ ] **Step 4:** browser moderno: `/tv` resta su `/tv` ed è identica a prima; `/tv-vecchia` aperta a mano funziona.
- [ ] **Step 5:** `npm test` e `npx eslint src tools/cssVecchio.js`: nessun fallimento nuovo rispetto all'inizio (all'11/12/2026 ne falliscono già 15, fra cui `baseVite.test.js`).
- [ ] **Step 6:** scrivere in memoria fin dove si arriva (versione minima provata, limite WebSocket, certificati) e committare.

```bash
git add docs/memoria/scheda-workout.md CLAUDE.md tools/cssVecchio.js src/lib/__tests__/cssVecchio.test.js
git commit -m "TV vecchia: provata sui Chromium vecchi"
```
