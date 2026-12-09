# CAPTCHA all'accesso (Turnstile) — piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** l'app (web, iOS, Android) manda un `captchaToken` Turnstile in tutte le chiamate di Supabase Auth che il CAPTCHA protegge, senza cambiare niente finché la protezione è spenta.

**Architecture:** una pagina statica `public/verifica.html`, servita da `https://pushfit.it/verifica`, contiene il solo widget e manda il token alla pagina madre con `postMessage`. Nell'app, `src/lib/captcha.js` (logica pura più un piccolo deposito in memoria) riceve e consegna i token, e `components/Verifica.jsx` monta l'iframe nascosto dove serve: nel login e nel cambio password.

**Tech Stack:** React 19, Vite 8, Vitest + Testing Library, Supabase JS v2 (`options.captchaToken`), Cloudflare Turnstile (`challenges.cloudflare.com/turnstile/v0/api.js`), Vercel (`vercel.json`).

**Spec:** `docs/superpowers/specs/2026-12-09-captcha-turnstile-design.md`

## Global Constraints

- Si lavora su `app`. `verifica.html` arriva su `pushfit.it` solo con `git push origin app:main`, **solo** con il sì esplicito del committente.
- Nessuna migrazione e nessuna modifica nel pannello di Supabase: la protezione la accende il committente, dopo l'adozione della 1.2.8.
- Origine accettata per i messaggi: **solo** `https://pushfit.it`. URL dell'iframe: `https://pushfit.it/verifica`.
- `frame-ancestors` di `/verifica`: `'self' capacitor://localhost https://localhost https://pushfit.it https://fleofit.vercel.app`.
- Widget in modalità *managed* con `appearance: 'interaction-only'`: invisibile se Cloudflare non chiede niente.
- La chiave **pubblica** (site key) la dà il committente e sta scritta in `verifica.html`. La chiave segreta non va mai in un file.
- Con `VITE_DEMO === '1'`: niente iframe e niente token.
- Senza token, la chiamata parte comunque senza `captchaToken`.
- Testo per l'errore del captcha: «Non siamo riusciti a verificare che sei una persona. Controlla la connessione e riprova.»
- Interfaccia e commenti in italiano; modali con lo stile di `CustomModals`; nessun `alert()`.

## Review Focus

1. **Il token si usa una volta sola**: dopo ogni chiamata, riuscita o fallita, va chiesto un token nuovo. Un secondo tentativo con lo stesso token verrebbe rifiutato quando la protezione è accesa. → test in Task 2 (`consumaToken` svuota e chiede il rinnovo).
2. **Un messaggio da un'altra origine** (un'estensione, una pagina malevola) non deve diventare il token. → test in Task 2.
3. **Il widget non arriva mai** (offline, Cloudflare bloccato): il login non deve restare appeso. → test in Task 2 (`attendiToken` torna `null` allo scadere) e in Task 4 (il login chiama Supabase senza `captchaToken`).
4. **Token scaduto** (il login resta aperto più di 5 minuti): `expired-callback` svuota il token, e Turnstile ne genera uno nuovo da solo. → test in Task 2 sul messaggio `scaduto`.
5. **Errore del captcha da Supabase** (protezione accesa, nessun token): mostrare il testo italiano, non quello inglese. → test in Task 4.

---

### Task 1: la pagina `verifica.html` e la sua rotta

**Files:**
- Create: `public/verifica.html`
- Modify: `vercel.json` (una rewrite `/verifica` → `/verifica.html` **prima** di quella `/(.*)`, più un blocco `headers` per `/verifica` e `/verifica.html`)

**Interfaces:**
- Produces, protocollo `postMessage` verso `window.parent` (targetOrigin `'*'`, protetto da `frame-ancestors`), oggetti `{ fonte: 'pushfit-captcha', tipo, token? }` con `tipo` fra:
  `'token'` (con `token`), `'scaduto'`, `'errore'`, `'interattivo'` (Cloudflare sta per chiedere la casella), `'fatto'` (la casella è stata risolta).
- Consumes dalla madre: `{ fonte: 'pushfit-captcha', tipo: 'rinnova' }` → `turnstile.reset()`.

- [ ] **Step 1: scrivere `public/verifica.html`**: sfondo `#0B0B0B`, niente testo visibile oltre al widget, `<meta name="robots" content="noindex">`. Lo script carica `api.js?render=explicit`, chiama `turnstile.render('#widget', { sitekey: SITEKEY, appearance: 'interaction-only', theme: 'dark', language: 'it', callback, 'expired-callback', 'error-callback', 'before-interactive-callback', 'after-interactive-callback' })` e mappa ogni callback sul `tipo` qui sopra. `SITEKEY` è una costante in cima al file; finché il committente non la manda, va scritta la chiave di prova di Cloudflare `1x00000000000000000000AA` con un commento `// ⚠️ CHIAVE DI PROVA`.
- [ ] **Step 2: `vercel.json`**: rewrite `{ "source": "/verifica", "destination": "/verifica.html" }` subito dopo `/accordo-dati`; header `Content-Security-Policy: frame-ancestors 'self' capacitor://localhost https://localhost https://pushfit.it https://fleofit.vercel.app` e `Cache-Control: no-cache` su `/verifica` e `/verifica.html`.
- [ ] **Step 3: verificare in locale**: `npm run build`, poi `npx vite preview` e aprire `http://localhost:4173/verifica.html` nel browser del pannello: con la chiave di prova la console non deve mostrare errori, e `window.parent.postMessage` deve partire (in una pagina di prova locale con un iframe, il messaggio `tipo: 'token'` arriva).
- [ ] **Step 4: Commit**

```bash
git add public/verifica.html vercel.json
git commit -m "Captcha: la pagina verifica.html con il widget Turnstile"
```

### Task 2: `src/lib/captcha.js`, ricevere e consegnare i token

**Files:**
- Create: `src/lib/captcha.js`
- Test: `src/lib/__tests__/captcha.test.js`

**Interfaces:**
- Produces:
  - `ORIGINE_VERIFICA = 'https://pushfit.it'`, `URL_VERIFICA = 'https://pushfit.it/verifica'`, `MESSAGGIO_CAPTCHA` (il testo dei Global Constraints).
  - `leggiMessaggio(evento: MessageEvent) → { tipo: string, token?: string } | null`: `null` se `evento.origin !== ORIGINE_VERIFICA` o se `evento.data?.fonte !== 'pushfit-captcha'`.
  - `riceviMessaggio(evento)`: aggiorna il deposito (`'token'` → salva; `'scaduto'`/`'errore'` → svuota; `'interattivo'`/`'fatto'` → `interattivo` true/false) e avvisa gli iscritti.
  - `attendiToken(ms = 4000) → Promise<string|null>`: il token attuale subito, se c'è; se no aspetta il prossimo fino a `ms`.
  - `consumaToken() → void`: svuota il token e chiama la funzione di rinnovo registrata.
  - `registraRinnovo(fn: () => void) → () => void` (la registra `Verifica.jsx`; ritorna la funzione che la toglie).
  - `iscriviti(fn: (stato: { interattivo: boolean, haToken: boolean, errore: boolean }) => void) → () => void`: chiamata a ogni cambio del deposito.
  - `opzioniCaptcha(token: string|null) → { captchaToken: string } | {}`.
  - `eErroreCaptcha(error) → boolean`: vero se `error?.message` contiene `captcha` (senza distinguere maiuscole).
  - `azzeraCaptcha()`: solo per i test.

- [ ] **Step 1: test che falliscono** in `captcha.test.js`:
  - `leggiMessaggio` ignora `origin: 'https://evil.example'` e `data: { fonte: 'altro' }`; legge `{ origin: 'https://pushfit.it', data: { fonte: 'pushfit-captcha', tipo: 'token', token: 'abc' } }` → `{ tipo: 'token', token: 'abc' }`.
  - dopo `riceviMessaggio(token 'abc')`, `await attendiToken(10)` → `'abc'`.
  - senza messaggi, con `vi.useFakeTimers()`, `attendiToken(4000)` → `null` dopo `vi.advanceTimersByTime(4000)`.
  - un token che arriva durante l'attesa risolve subito l'attesa.
  - `consumaToken()` → `attendiToken(10)` torna `null` e la funzione registrata con `registraRinnovo` è chiamata una volta.
  - `riceviMessaggio(tipo 'scaduto')` dopo un token → `attendiToken(10)` torna `null`.
  - `'interattivo'` avvisa gli iscritti con `interattivo: true`, `'fatto'` con `false`; un `'token'` con `haToken: true`, un `'errore'` con `errore: true`.
  - `opzioniCaptcha(null)` → `{}`, `opzioniCaptcha('x')` → `{ captchaToken: 'x' }`.
  - `eErroreCaptcha({ message: 'captcha verification process failed' })` → `true`; `{ message: 'Invalid login credentials' }` → `false`.
- [ ] **Step 2:** `npx vitest run src/lib/__tests__/captcha.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** scrivere `src/lib/captcha.js` con le firme qui sopra; il deposito è una variabile del modulo.
- [ ] **Step 4:** stesso comando → PASS. Poi rompere apposta il controllo dell'origine e verificare che il test relativo diventi rosso, poi rimetterlo a posto.
- [ ] **Step 5: Commit**

```bash
git add src/lib/captcha.js src/lib/__tests__/captcha.test.js
git commit -m "Captcha: ricevere e consegnare i token di Turnstile"
```

### Task 3: `components/Verifica.jsx`, l'iframe, più la prova sul telefono

**Files:**
- Create: `src/components/Verifica.jsx`
- Modify: `src/pages/Login.jsx` (monta `<Verifica />` una volta, nella schermata del login)
- Test: `src/components/__tests__/Verifica.test.jsx`

**Interfaces:**
- Consumes: `URL_VERIFICA`, `ORIGINE_VERIFICA`, `riceviMessaggio`, `registraRinnovo`, `iscriviti` (Task 2).
- Produces: `export default function Verifica()`: niente props. Con `import.meta.env.VITE_DEMO === '1'` ritorna `null`. Se no rende `<iframe src={URL_VERIFICA} title="Verifica di sicurezza">`, nascosto fuori schermo (mai `display:none`, che su alcuni WebView non carica lo script) finché `interattivo` è falso; quando è vero, lo mostra al centro in una modale con lo stile di `CustomModals`, via `createPortal`. Ascolta `message` su `window` e passa gli eventi a `riceviMessaggio`. Registra come rinnovo `iframe.contentWindow.postMessage({ fonte: 'pushfit-captcha', tipo: 'rinnova' }, ORIGINE_VERIFICA)`.

- [ ] **Step 1: test che falliscono**: rende un iframe con `src` `https://pushfit.it/verifica`; un `MessageEvent` con origine giusta e `tipo: 'interattivo'` rende visibile la modale (`role="dialog"`), con `'fatto'` sparisce; con origine sbagliata non succede niente.
- [ ] **Step 2:** `npx vitest run src/components/__tests__/Verifica.test.jsx` → FAIL.
- [ ] **Step 3:** scrivere `Verifica.jsx` e montarlo in `Login.jsx`. **Solo per la prova**, sotto il logo, una riga provvisoria `{import.meta.env.DEV || PROVA_CAPTCHA ? <p>captcha: {stato}</p> : null}` con `const PROVA_CAPTCHA = true` e il commento `// ⚠️ PROVVISORIO, si toglie nel Task 4`; `stato` è «in attesa», «token ✓» o «errore», preso con `iscriviti` (`haToken`, `errore`).
- [ ] **Step 4:** stesso comando → PASS; `npm test` tutto verde.
- [ ] **Step 5: Commit**

```bash
git add src/components/Verifica.jsx src/components/__tests__/Verifica.test.jsx src/pages/Login.jsx
git commit -m "Captcha: l'iframe di verifica nel login, con la riga di prova"
```

- [ ] **Step 6: 🛑 CHECKPOINT, prova sul telefono (decide se si continua con A o si passa a B).** Serve dal committente: la site key vera (va in `verifica.html` al posto della chiave di prova, commit a parte) e il **sì esplicito** a `git push origin app:main`. Poi il committente installa con `npm run ios` / `npm run android` e verifica sulle due piattaforme:
  1. la riga dice «token ✓» entro pochi secondi, su iPhone e su Android;
  2. con il CAPTCHA ancora spento, entrare con email e password funziona come prima;
  3. il token è valido: lo si copia (log in console via Safari / `chrome://inspect`) e lo si controlla con
     `curl -s https://challenges.cloudflare.com/turnstile/v0/siteverify --form-string secret=… --form-string response=…`, lanciato **dal committente** con la sua chiave segreta → `"success": true` e `"hostname": "pushfit.it"`.
  Se 1 o 3 falliscono: fermarsi, aggiornare la spec con la strada B e scrivere un nuovo piano.

### Task 4: il token nelle chiamate del login

**Files:**
- Modify: `src/pages/Login.jsx` (`entraConEmail`, `creaProfilo`, `entraDopoConferma`; togliere la riga di prova del Task 3)
- Test: `src/pages/__tests__/LoginCaptcha.test.jsx` (stesso schema di `LoginRecupero.test.jsx`: `fintoSupabase`, `vi.mock` di `supabaseClient`, `@capacitor/browser`, `apple-sign-in`)

**Interfaces:**
- Consumes: `attendiToken`, `consumaToken`, `opzioniCaptcha`, `eErroreCaptcha`, `MESSAGGIO_CAPTCHA` (Task 2).
- Schema per ognuna delle quattro chiamate: `const token = await attendiToken()` prima della chiamata; la chiamata riceve `options: { ...opzioniCaptcha(token) }` (per `signUp` unito agli `options` che ci sono già, per `resetPasswordForEmail` unito a `redirectTo`); `consumaToken()` in un `finally` subito dopo la chiamata; se `eErroreCaptcha(error)`, `setAlertInfo({ title: 'Verifica non riuscita', message: MESSAGGIO_CAPTCHA, type: 'error' })`.

- [ ] **Step 1: test che falliscono**:
  - con un token in deposito (`riceviMessaggio` con origine `https://pushfit.it`), l'accesso con email chiama `signInWithPassword` con `{ email, password, options: { captchaToken: 'tok1' } }`;
  - «Password dimenticata» chiama `resetPasswordForEmail(email, { redirectTo: expect.any(String), captchaToken: 'tok1' })`;
  - la registrazione chiama `signUp` con `options` che contengono sia `captchaToken` sia `emailRedirectTo`;
  - senza token (timer finti, 4 s), `signInWithPassword` è chiamata **senza** `options.captchaToken`;
  - dopo una chiamata, un secondo accesso non riusa `'tok1'` (senza un token nuovo parte senza);
  - se Supabase risponde `{ error: { message: 'captcha verification process failed' } }`, compare «Verifica non riuscita» con `MESSAGGIO_CAPTCHA`.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/LoginCaptcha.test.jsx` → FAIL.
- [ ] **Step 3:** modificare le tre funzioni di `Login.jsx` e togliere la riga di prova e `PROVA_CAPTCHA`.
- [ ] **Step 4:** stesso comando → PASS; `npm test` tutto verde (in particolare `LoginRecupero`, `LoginInvito`, `LoginApple`, `LoginCentro`: se aspettano `signInWithPassword` con due soli campi, aggiornarli a `expect.objectContaining`).
- [ ] **Step 5: verificare se Supabase protegge `signInWithIdToken`**: nel codice di `@supabase/auth-js` installato, cercare `captchaToken` in `signInWithIdToken` e `signInWithOAuth`. Se una delle due lo accetta, applicare lo stesso schema in `Login.jsx` con un test in `LoginCaptcha.test.jsx`; se no, scriverlo nel commento di `captcha.js`.
- [ ] **Step 6: Commit**

```bash
git add src/pages/Login.jsx src/pages/__tests__/LoginCaptcha.test.jsx src/lib/captcha.js
git commit -m "Captcha: il token in accesso, registrazione e password dimenticata"
```

### Task 5: il token nel cambio password di Impostazioni

**Files:**
- Modify: `src/pages/Settings.jsx` (`handleUpdate`, più `<Verifica />` montato **solo** dove si mostra il modulo del cambio password, così Cloudflare non si carica a ogni apertura di Impostazioni)
- Test: `src/pages/__tests__/ImpostazioniCaptcha.test.jsx`

**Interfaces:**
- Consumes: Task 2 e `Verifica` (Task 3); stesso schema del Task 4.

- [ ] **Step 1: test che falliscono**: con un token in deposito, il cambio password chiama `signInWithPassword` con `options: { captchaToken: 'tok1' }`; con l'errore del captcha compare `MESSAGGIO_CAPTCHA` invece di «La password attuale non è corretta.».
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/ImpostazioniCaptcha.test.jsx` → FAIL.
- [ ] **Step 3:** modificare `handleUpdate` e montare `<Verifica />` nel modulo del cambio password.
- [ ] **Step 4:** stesso comando → PASS; `npm test` tutto verde; `npm run build` e controllare che `index` resti sotto il limite di 620 KB (`sorvegliaIndex`).
- [ ] **Step 5: Commit**

```bash
git add src/pages/Settings.jsx src/pages/__tests__/ImpostazioniCaptcha.test.jsx
git commit -m "Captcha: il token anche nel cambio password"
```

### Task 6: privacy, memoria, backlog

**Files:**
- Modify: `public/privacy-policy.html` (una riga nella tabella dei fornitori, accanto a Sentry: «Cloudflare, Inc. – Turnstile | Verifica che chi accede sia una persona e non un programma automatico | Rete globale; società negli USA»; e «Cloudflare (bot protection at sign-in)» nel paragrafo inglese)
- Modify: `docs/memoria/accesso.md` (sezione nuova «Il CAPTCHA all'accesso (09/12/2026)»: com'è fatto, il protocollo dei messaggi, perché l'iframe, la checklist di accensione della spec, punto «Uscita»)
- Modify: `BACKLOG.md` (la voce «Captcha sul login»: codice fatto, resta l'accensione dopo l'adozione della 1.2.8)
- Modify: `CLAUDE.md` §11 (riga `accesso.md`: aggiungere `captcha.js`, `Verifica.jsx`, `public/verifica.html`)

- [ ] **Step 1:** scrivere le quattro modifiche.
- [ ] **Step 2:** `npm test` → verde (`marchio.test.js` controlla anche i testi nuovi).
- [ ] **Step 3: Commit**

```bash
git add public/privacy-policy.html docs/memoria/accesso.md BACKLOG.md CLAUDE.md
git commit -m "Captcha: privacy policy, memoria e backlog"
```
