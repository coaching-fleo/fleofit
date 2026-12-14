# Dal sito all'app — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** fascia «Apri / Scarica l'app» sul sito da telefono dopo «Entra», e badge App Store nella landing.
**Architecture:** regole pure in `src/lib/invitoApp.js`; componente `src/components/InvitoApp.jsx` montato in `App.jsx` accanto ad `AvvisoAggiornamento`; badge come `<a><img></a>` in `Landing.jsx`.
**Tech Stack:** React 19, Vitest, Tailwind 4.
**Spec:** `docs/superpowers/specs/2026-12-14-invito-app-dal-sito-design.md`

## Global Constraints
- Mai nell'app nativa, mai da computer, mai sulla landing (`/` senza `?`/`#` senza sessione, `/benvenuto`).
- Pagine escluse: `/tv`, `/invito/*`, `/privacy`, `/termini`, `/verifica`, `/conferma`.
- X → 14 giorni, chiave `pushfit_invito_app_chiuso` (ms), con `leggiJson`/`scriviJson`.
- Android: «Scarica» solo se `urlPlayStore` non è null.
- Badge: file ufficiale non modificato, alt «Scarica su App Store».

## Review Focus
- Chi ha la sessione su `/` vede la Home, quindi la fascia sì: la regola deve sapere della sessione.
- iPad (Mac + tocco) = iPhone.
- localStorage rotto → la fascia compare comunque, la X non esplode.
- Data salvata nel futuro / non numerica → trattata come «mai chiusa».
- Tasto indietro di Android: la X ha `aria-label="Chiudi"`.

### Task 1: regole pure
**Files:** Create `src/lib/invitoApp.js`, Test `src/lib/__tests__/invitoApp.test.js`
**Produces:**
- `mostraInvitoApp({ pathname, search, hash }, { nativa, dispositivo, conSessione, chiusoIl, ora }) -> boolean`
- `GIORNI_PAUSA = 14`, `CHIAVE_CHIUSO = 'pushfit_invito_app_chiuso'`
- `LINK_APRI_APP` (`${SCHEMA}://timer`), `intentApriApp(fallback) -> string`
- [ ] Test: desktop/nativa → false; `/` senza sessione → false, con sessione → true; `/benvenuto`, `/tv`, `/invito/AB12CD34`, `/privacy` → false; `/registrati`, `/login`, `/calendar` → true; chiuso 13 giorni fa → false, 15 → true; chiuso nel futuro → true.
- [ ] Rosso, implementare, verde, verificare un test rompendo il codice.

### Task 2: componente + montaggio
**Files:** Create `src/components/InvitoApp.jsx`, Modify `src/App.jsx`, Test `src/components/__tests__/InvitoApp.test.jsx`
- Stile del `Banner` di `AvvisoAggiornamento` (in alto, `z-[190]`, portal). Testo «PUSHFIT va meglio nell'app». iPhone: «Scarica» giallo (App Store) + link «Ho già l'app: aprila» (`LINK_APRI_APP`). Android: «Apri l'app» giallo (`intentApriApp(location.href)`).
- Sessione: `supabase.auth.getSession()` una volta + `onAuthStateChange`.
- [ ] Test: iPhone mostra «Scarica» con href App Store; Android senza Play Store non mostra «Scarica»; X nasconde e scrive la chiave.

### Task 3: badge nella landing
**Files:** Modify `src/pages/Landing.jsx`, `src/pages/Landing.css`
- `BadgeAppStore({ piccolo })`: `<a href={urlAppStore()} target="_blank" rel="noopener">` con `<img src="/apple/scarica-su-app-store.svg" alt="Scarica su App Store">`, altezza 48 (piccolo 36). Sotto `<Entra/>`/`<AzioniInvito/>` in apertura e chiusura, nel piè di pagina.
- [ ] Test esistenti della landing verdi; verifica nel browser.

### Task 4: memoria
- `docs/memoria/landing.md` e chiave in CLAUDE.md §8.
