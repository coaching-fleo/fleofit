# Cookie e sito web — piano

> ✅ **Assorbito il 10/12/2026** dall'unione del ramo `posthog` (commit `34b5f99`): la sezione 14
> nuova copre sito, web app e statistiche d'uso; la regola sul banner sta in
> `docs/memoria/statistiche-uso.md` («Niente banner»). Questo piano non va più eseguito.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** l'informativa dice con precisione cosa fa il sito/web app con cookie e memoria del browser, e la regola «banner insieme al primo strumento di terzi» resta scritta.

**Architecture:** solo testo: `public/privacy-policy.html` (sezione 14 + versione inglese + date) e `docs/memoria/accesso.md`. Nessun codice dell'app.

**Tech Stack:** HTML statico servito da Vercel a `/privacy`.

**Spec:** `docs/superpowers/specs/2026-12-10-cookie-sito-design.md`

## Global Constraints
- Niente banner, niente codice nuovo nel sito.
- `VERSIONE_CONSENSO` in `src/lib/consenso.js` resta `1`.
- Data nuova: **10 dicembre 2026**; meta `versione-policy` = `2026-12-10`.
- Italiano piano, frasi corte, come il resto dell'informativa. In caso di dubbio prevale l'italiano.
- Nessun push su `main`: la pubblicazione sul sito la decide il committente.

## Review Focus
- Un coach che usa solo il browser deve ritrovarsi nel testo (nessun «disinstallando l'app» come unico modo di cancellare).
- Un visitatore senza account deve sapere cosa succede a lui (registri di Vercel, nessun cookie).
- Il testo non deve promettere cose false: Turnstile è citato come verifica di sicurezza solo ad accesso/registrazione; le notifiche push del browser solo se accettate.
- Le due versioni (IT, EN) devono dire la stessa cosa.
- La pagina deve restare HTML valido (si apre a `/privacy` senza rotture di layout).

---

### Task 1: Sezione 14, versione inglese e date

**Files:**
- Modify: `public/privacy-policy.html` (meta `versione-policy`, riga `class="meta"` in testa, `<h2 id="cookie">`, `<h3>Cookies and tracking</h3>`, `<p class="meta">Version of …` della sezione inglese)

- [ ] **Step 1:** Riscrivere il paragrafo dopo `<h2 id="cookie">` coprendo: nessun cookie di profilazione/statistica/pubblicità → nessun banner; cosa resta su telefono **o browser** (memoria locale: sessione, preferenze, copia offline) e come si cancella (uscire dall'account, cancellare i dati del sito nel browser, disinstallare l'app); notifiche push del browser solo se accettate; Turnstile solo ad accesso/registrazione, per sicurezza; chi visita senza account: nessun cookie, solo registri tecnici di Vercel (indirizzo IP, data e ora) per sicurezza; segnalazione errori come oggi.
- [ ] **Step 2:** Stesso contenuto, in breve, in «Cookies and tracking».
- [ ] **Step 3:** Date: «Versione del 10 dicembre 2026 · in vigore dal 10 dicembre 2026», «Version of 10 December 2026», meta `2026-12-10`.
- [ ] **Step 4:** Verifica: `/usr/bin/grep -c "10 dicembre 2026\|10 December 2026\|2026-12-10" public/privacy-policy.html` ≥ 3; nessun «9 dicembre»/«3 December» residuo nelle intestazioni; la pagina aperta nel browser mostra la sezione 14 integra.

### Task 2: Regola nella memoria del progetto

**Files:**
- Modify: `docs/memoria/accesso.md` (nuova sezione «Cookie e banner», in coda)

- [ ] **Step 1:** Scrivere: data 10/12/2026, verifica fatta (nessun `Set-Cookie`, nessun terzo al caricamento), decisione «niente banner», e la regola: chi aggiunge analytics che riconoscono il visitatore, pixel, video/mappe incorporati o font caricati da terzi aggiunge **nello stesso lavoro** il banner con consenso preventivo (rifiuto facile quanto l'accetto) e aggiorna la sezione 14. Statistiche anonime senza cookie (Vercel Analytics, Plausible) non lo richiedono, ma vanno citate nella sezione 14.
- [ ] **Step 2:** Niente commit automatico: il salvataggio lo fa il committente dalla fascia «Salva e pubblica» (file: `public/privacy-policy.html`, `docs/memoria/accesso.md`, spec e piano).
