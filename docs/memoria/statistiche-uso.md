# Statistiche d'uso anonime (PostHog)

> Spec: `docs/superpowers/specs/2026-12-09-posthog-design.md` (§5 eventi, §7 privacy e Store).
> Scritto il 09/12/2026. **Stato: costruito, spento.** `CHIAVE_PROGETTO` è vuota e
> `ACCESSO_MISURATO` è `false`: finché il committente non completa la checklist qui sotto
> non parte niente e `posthog-js` non si scarica.

## Cosa si misura e perché è anonimo

Quali funzioni si usano e dove l'app è difficile da usare (imbuti e attrito). **Mai** un id
(nemmeno quello dell'utente), un'email, un testo scritto, un valore di salute (RPE, Come stai,
note), un URL, un uuid.

- **Un solo cancello**: `traccia(nome, proprieta, percorso?)` di `src/lib/avvioStatistiche.js`.
  Sincrono, non lancia mai. I nomi e le proprietà passano dall'**elenco chiuso** `EVENTI` di
  `src/lib/statisticheUso.js` (fuori elenco = non parte), poi di nuovo da `filtraInvio`
  (il `before_send` di PostHog, ultima porta prima della rete).
- **Eventi**: uso delle funzioni (`schermata_vista`, `workout_creato`, `ia_generata`,
  `workout_assegnato`, `timer_avviato`, `workout_completato`, `pdf_esportato`,
  `story_condivisa`, `tv_collegata`, `messaggio_inviato`, `ricerca_coach`, `modello_salvato`,
  `come_stai_risposto`, `report_aperto`, `orologio_collegato`), imbuti (`accesso`,
  `crea_workout`, `assegna`, `timer`, `completamento`; hook `src/useImbuto.js`) e attrito
  (`tocchi_ripetuti`, `errore_mostrato`, `foglio_chiuso_subito`, `indietro_subito`;
  `src/lib/attrito.js`). La `schermata` è il **modello** della rotta (`modelloRotta`), mai
  l'indirizzo. Proprietà comuni: `ruolo`, `staff`, `piattaforma`, `desktop`, `versione`.
- **Tre file, tre ruoli**: `avvioStatistiche.js` (nel chunk `index`: solo cancello e coda,
  nessun import di `posthog-js`, di `statisticheUso` né del motore — lo controlla un test),
  `motoreStatistiche.js` (pigro: opzioni di PostHog, `prepara`), `statisticheUso.js` (elenco
  e filtro). `posthog-js` si importa solo con `import()` dentro `avvioStatistiche.js`, build
  `module.slim.no-external`.
- `categoriaStatistiche.js` traduce la categoria del workout nei valori dell'elenco.

## Come resta anonimo (fatti verificati nelle revisioni)

- `persistence: 'memory'`: niente cookie né localStorage scritti; un id nuovo a ogni apertura
  dell'app, e `posthog.reset()` a ogni cambio di persona. Mai `identify`/`alias`/`group`.
- `$process_person_profile: false` è **forzato** da `filtraInvio` su ogni evento (posthog-js
  lo mette falso solo finché non c'è un identify), e `$set`/`$set_once` sono tolti: il server
  non crea profili persona.
- PostHog **legge** (non scrive mai) la chiave `__ph_opt_in_out_<token>` di localStorage.
- 🔴 La `init` scarica la configurazione remota da `eu.i.posthog.com`: quella richiesta porta
  IP e user agent. Per questo nel progetto PostHog serve «Discard client IP data» (checklist).
- **Quando si scarica PostHog**: solo se l'interruttore `analisi_uso` di `funzioni_app` è
  acceso per l'utente che sta usando l'app, oppure per l'imbuto `accesso` se
  `ACCESSO_MISURATO`. Interruttore spento = nessun contatto con PostHog. Con l'interruttore a
  `admin` decide il ruolo **vero** (`ruoloReale`): conta tutto lo staff, e lo staff è marcato
  `staff: true`. Prima che l'interruttore sia letto gli eventi aspettano in coda (max 50).
- `demo@fleofit.it` non conta mai. Spento nei test, nell'ambiente di prova (`VITE_DEMO`) e
  fuori da `PROD` (`sentryAcceso`).

## Cosa conta davvero (le trappole di lettura dei numeri)

- `indietro_subito`: solo navigazioni **POP** (tasto indietro / gesto), non i link.
- `tocchi_ripetuti`: tocchi `pointerup` entro 10 px, almeno 3 in 1 secondo. Si esclude un
  elemento con `data-tocchi-ok` (es. un contatore che si tocca di proposito).
- Imbuto del timer: **ignora lo sfondo** (app in background non è abbandono).
- `workout_completato.con_rpe` è **sempre `true`**: non porta informazione, non leggerlo.
- `timer_avviato` parte anche alla riapertura e dal telecomando della TV.
- L'accesso con Google rientra nell'app: l'evento `entrato` si riconosce dal segno
  `pushfit_accesso_google` in **sessionStorage** (§8 di CLAUDE.md).
- `captcha_mostrato` **non** si manda.

## Modo «a secco» (solo sviluppo)

`localStorage.setItem('pushfit_statistiche_secco', '1')` in `npm run dev`: ogni evento,
**già filtrato** da `prepara` + `filtraInvio`, finisce in `console.info`
(`[statistiche a secco] <nome> {…}`) e `posthog-js` non si importa. Funziona anche con la
chiave vuota e a prescindere dall'interruttore. Il controllo è dietro `import.meta.env.DEV`
letto diretto, così Vite lo toglie dal bundle di produzione (verificato con grep sul build:
la chiave non compare in `dist/`). In produzione la chiave locale non fa niente.
Comando e risultato (09/12/2026, dopo `npm run build`):
`grep -l "statistiche a secco\|pushfit_statistiche_secco" dist/assets/*.js` → nessun file (exit 1).

## Checklist per il committente (in ordine)

1. Creare il progetto PostHog **EU** e dare la chiave `phc_…`: va in `CHIAVE_PROGETTO` di
   `src/lib/avvioStatistiche.js`.
2. Nel progetto: accendere **«Discard client IP data»**, spegnere GeoIP, conservazione dei
   dati al minimo.
3. 🔴 **Non pubblicare la policy prima che il passo 2 sia fatto e verificato** (dice che l'IP non viene conservato). Approvare e pubblicare la **policy** (`public/privacy-policy.html`, IT + EN: all'approvazione aggiornare anche la data «Versione del … · in vigore dal …» in cima; oggi è una
   **bozza**, non approvata). Si pubblica con `git push origin app:main`, **solo su richiesta
   esplicita**. Non si tocca `src/lib/consenso.js` (la versione del consenso non cambia: le
   statistiche sono anonime, base giuridica legittimo interesse).
4. App Store Connect **e Google Play (Data safety)**, **insieme alle dichiarazioni di Sentry**: Dati di utilizzo → Interazione con
   il prodotto (app interactions), **non collegati all'identità**, nessun tracciamento.
5. Inserire la riga `analisi_uso` in `funzioni_app` a `admin` (SQL nel progetto
   `riyqtcssllupakjtoehj` — controllare l'URL prima), provare con `npm run dev` a secco e poi
   sul telefono, quindi portarla a `tutti`:
   ```sql
   insert into public.funzioni_app (nome, stato) values ('analisi_uso', 'admin')
   on conflict (nome) do nothing;
   -- poi: update public.funzioni_app set stato = 'tutti', aggiornato_at = now() where nome = 'analisi_uso';
   ```
   (È un inserimento di dati, non una migrazione: la tabella c'è già. Ma lo schema è
   congelato, CLAUDE.md §0-bis: se si vuole una conferma esplicita, chiederla.)
6. Nella versione che esce **dopo** la pubblicazione della policy: `ACCESSO_MISURATO = true`
   (l'imbuto d'accesso parte prima del login e senza interruttore).
