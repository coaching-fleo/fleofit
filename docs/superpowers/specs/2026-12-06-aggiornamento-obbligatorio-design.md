# Aggiornamento obbligatorio e consigliato — design

> 06/12/2026 · deciso col committente in sessione. Entra con la **1.2.6**.

## Perché

Un giorno servirà che tutti abbiano una versione nuova (una funzione obbligatoria, una
modifica importante al database). Il controllo deve essere **già dentro l'app** prima
che serva: chi ha una versione senza controllo non vedrà mai l'avviso. Quindi lo
mettiamo ora, spento, e lo si accende da fuori senza passare dagli Store.

## Decisioni

| Domanda | Scelta |
|---|---|
| Tipo di avviso | **Tutti e due**: blocco (versione minima) + banner (versione consigliata) |
| Chi lo vede | **Tutti** (atleti e coach), nessuna scelta per ruolo |
| Web app | **Niente**: si aggiorna da sola a ogni pubblicazione |
| Senza rete | **Lascia entrare**: ultima risposta salvata, se no nessun avviso |
| Dove si cambia | **File sul sito** `pushfit.it/versione.json`: nessuna migrazione (schema congelato, §0-bis) |

## Il file

`public/versione.json`, pubblicato da Vercel con il sito:

```json
{
  "minima": "1.2.6",
  "consigliata": "1.2.6",
  "messaggio": ""
}
```

- `minima`: sotto questa versione l'app è **bloccata**.
- `consigliata`: sotto questa versione compare il **banner**.
- `messaggio` (facoltativo): se non è vuoto sostituisce il testo standard del blocco e del banner.
- Campi mancanti, malformati o file illeggibile = nessun avviso (mai bloccare per un errore nostro).
- ⚠️ Si legge dal sito pubblicato: il file cambiato vale **solo dopo `git push origin app:main`**.
  Su `app` resta una preview, che le app non leggono.

### CORS

Le app native caricano da `capacitor://localhost` (iOS) e `https://localhost` (Android): il
fetch verso `https://pushfit.it/versione.json` è cross-origin. In `vercel.json` si aggiunge
un blocco `headers` **solo per `/versione.json`** con `Access-Control-Allow-Origin: *` e
`Cache-Control: no-cache` (così un cambio vale subito, senza aspettare la cache della CDN).
⚠️ La regola `rewrites` `/(.*)` → `/index.html` non tocca i file statici che esistono, ma va
verificato che `/versione.json` risponda col JSON e non con l'HTML.

## Logica (pura, in `src/lib/aggiornamento.js`, coperta da test)

- `confrontaVersioni(a, b)` → -1 / 0 / 1, numerico per parte (`1.2.10` > `1.2.9`), parti
  mancanti = 0, stringhe non valide = `null`.
- `statoAggiornamento({ versioneApp, file, chiusaFino })` →
  - `'blocco'` se `versioneApp < file.minima`;
  - altrimenti `'banner'` se `versioneApp < file.consigliata` **e** il banner non è stato
    chiuso per quella `consigliata` (`chiusaFino !== file.consigliata`);
  - altrimenti `'niente'`. Qualunque dato invalido → `'niente'`.
- `urlStore(piattaforma)`: iOS → `urlAppStore()` di `src/lib/linkInvito.js` (già esistente,
  `id6769451686`); Android → `https://play.google.com/store/apps/details?id=it.federicoleo.fleofit`
  (riusare la costante del pacchetto di `linkInvito.js`). Niente duplicati degli id.

## Quando si controlla (`src/useAggiornamento.js`)

- Solo se `Capacitor.isNativePlatform()`. Sul web il hook non fa niente.
- Versione dell'app: `App.getInfo().version` di `@capacitor/app` (già usato in `Settings.jsx`),
  con `.catch` → nessun avviso.
- All'avvio e a ogni `appStateChange` con `isActive: true` (chi lascia l'app aperta in
  background per giorni la trova bloccata al rientro).
- Fetch con timeout (≈5 s). Risposta buona → salvata in `pushfit_aggiornamento`
  (`scriviJson`). Errore → si usa l'ultima salvata; nessuna salvata → `'niente'`.
- Montato **una volta**, in `App.jsx`, sopra le rotte: vale anche su login e consenso
  (un'app bloccata non deve far registrare nessuno con una versione vecchia).

## Interfaccia

Stile: quello del foglio dei feedback (regola del committente), cioè la cornice di
`CorniceFoglio` / `FoglioListaCoach` — gradiente `#1b1b1e → #141416`, bordo `white/[.08]`,
`rounded-3xl`, CTA gialla `bg-brand text-black font-bold`. Portal su `document.body`.

### Blocco (`AggiornamentoBloccante`)

- Schermo intero, z sopra tutto (`z-[200]`), sfondo `#0B0B0B`, `<Logo />`, titolo
  «Aggiorna PUSHFIT», testo standard «Questa versione non è più supportata. Aggiorna l'app
  per continuare ad allenarti.» (o `messaggio`), un solo bottone **«Aggiorna»** → apre lo Store
  con `@capacitor/browser` / `window.open` (`.catch`).
- **Nessuna X, nessun «Annulla»/«Chiudi»**: così `indietroAndroid.js` non lo chiude. Il tasto
  indietro di Android su questa schermata non deve far niente (verificare che non esca
  dall'app senza volerlo; se esce, va bene: rientrando ritrova il blocco).
- Niente swipe-down, niente velo cliccabile.

### Banner (`BannerAggiornamento`)

- In alto sotto la safe area, card nello stile sopra: testo «È disponibile una nuova versione
  di PUSHFIT» (o `messaggio`), bottone «Aggiorna», X con `aria-label="Chiudi"`.
- La X salva `pushfit_aggiornamento_visto = <consigliata>`: il banner non torna finché il file
  non indica una `consigliata` più nuova.
- Vibrazione solo con i verbi di `aptica.js` (`battito` all'apertura, come i fogli).

## Chiavi nuove del dispositivo

- `pushfit_aggiornamento` — l'ultimo `versione.json` letto (avvio senza rete).
- `pushfit_aggiornamento_visto` — la versione consigliata per cui il banner è stato chiuso.

Da aggiungere all'elenco del §8 di `CLAUDE.md`.

## Come si usa (da scrivere in `docs/memoria/app-store.md`)

1. Esce la versione nuova (es. 1.3.0) **ed è disponibile** su App Store e Play Store.
2. In `public/versione.json` si alza `consigliata` (banner) o `minima` (blocco).
3. Commit su `app`, poi `git push origin app:main` (pubblica il sito).
4. ⚠️ Mai alzare `minima` prima che la versione sia davvero scaricabile su **entrambi** gli
   Store: si bloccherebbe gente che non può aggiornare. Finché Android non è sul Play Store,
   alzare `minima` blocca anche gli Android senza via d'uscita — da ricordare.

## Test

- `aggiornamento.test.js`: confronto versioni (uguali, maggiori, `1.2.10` vs `1.2.9`, parti
  mancanti, stringhe sporche), i tre stati, banner chiuso per la stessa / per una vecchia
  consigliata, file vuoto o malformato → `'niente'`, url degli Store.
- Ogni test visto fallire rompendo il codice (regola §9).
- Hook: test con fetch finto — web non chiama niente; rete giù usa la cache; nessuna cache → niente.
- Prova sul telefono: la fa il committente (alzando `minima` in una preview o in locale).

## Fuori da questo lavoro

- Le versioni **1.2.5 e precedenti** non avranno mai l'avviso.
- Nessuna schermata admin per cambiare i numeri (richiederebbe una migrazione).
- Nessuna distinzione per ruolo o per piattaforma nel file (si potrà aggiungere
  `minima_ios`/`minima_android` più avanti senza rompere le app già uscite, che ignorano i
  campi che non conoscono).
