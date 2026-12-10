# Passaggio di consegne — Home senza coach e «Anteprima come atleta» (10/12/2026)

Per la sessione che lavora sul ramo **`registrazione-aperta`** (cartella
`../fleofit-app-registrazione`). Scritto da un'altra sessione, che NON ha unito né
salvato niente per non rompere il tuo lavoro. Leggi tutto prima di toccare file.

Allegati in questa cartella:
- `1-anteprima-senza-coach.patch` — le modifiche già fatte sul tuo ramo (vedi §2).
- `2-proposta-D-ProvaSenzaCoach.jsx.txt` — il componente della proposta grafica D (vedi §3).
- `2-proposta-D-collegamento-Home.diff.txt` — come la prova lo aggancia in `Home.jsx`.

---

## 1. Cosa è già su `app` (non serve rifarlo)

**«Anteprima come atleta» per tutti i coach**, non più solo admin. È nel commit
`1b9f2a1` di `app` («Home del centro, avviso dal server…»):
- `src/lib/anteprimaAtleta.js`: `chiudiAnteprimaSeNonAdmin` → **`chiudiAnteprimaSeNonStaff`**
  (spegne la spunta solo a chi non è admin né coach).
- `src/App.jsx`: l'override `adminRoleOverride` vale per `eStaff(ruoloDb)` (e `eStaff(ricordato)` nel
  ramo senza rete), non più solo `ruoloDb === 'admin'`.
- `src/pages/Settings.jsx`: `adminReale` → `staffReale`; la riga «Anteprima come atleta» la vede ogni coach.
- Test: `src/lib/__tests__/anteprimaAtleta.test.js`. Memoria: `docs/memoria/impostazioni.md`,
  «Anteprima come atleta anche per i coach (09/12/2026)».

Decisione del committente (10/12): lo switch Coach/Atleta resta **solo in Impostazioni**. Tre
proposte di switch in Home (pillola, bottone, foglio dal logo) sono state **rifiutate**: non riproporle.

⚠️ Il tuo ramo ha ancora la versione vecchia (`chiudiAnteprimaSeNonAdmin`, `ruoloDb === 'admin'` in
`App.jsx` alle righe ~548, 561, 706). Arriva con l'unione di `app` (§4).

## 2. Cosa è già nella TUA cartella, non salvato (4 file)

Fatto da me direttamente in `../fleofit-app-registrazione`, **non committato**. Sono SOLO questi
quattro file; gli altri cambiamenti della cartella sono tuoi:

| File | Cosa |
|---|---|
| `src/pages/Home.jsx` | `inAnteprima = role === 'athlete' && inAnteprimaAtleta()`; `senzaCoach` vale anche in anteprima; niente chiamata a `mio-coach` né scheletro in anteprima; `cardHaiUnCoach` (in anteprima solo con `registrazione_aperta` accesa); **`{!senzaCoach && cardDalCoach}`** nei due punti dove compariva `cardDalCoach` |
| `src/components/CardHaiUnCoach.jsx` | prop `anteprima`: il tocco mostra un `CustomAlert` «Sei in anteprima» (in portale) invece di `FoglioCollegaCoach` (`collega_coach` rifiuta lo staff) |
| `src/pages/__tests__/HomeSenzaCoach.test.jsx` | 4 test «anteprima come atleta» + 3 test «niente Dal coach»; il finto supabase ha ora un `messaggi_coach` |
| `docs/memoria/accesso.md` | due voci in fondo, nella lista della revisione finale |

Perché, in parole del committente:
- In anteprima il coach vedeva «Il tuo coach ti segue da oggi»: falso, nessuno lo segue.
- Chi non ha coach (anteprima **e** iscritto libero) non deve vedere la card «Dal coach» in Home.
- ⚠️ **Le push e la pagina `/messaggi` dei messaggi «tutti» degli admin restano** agli atleti senza
  coach: il committente ha detto esplicitamente «No, lasciale».

Verifiche fatte: `HomeSenzaCoach` + `HomeSenzaCoachAttesa` 17/17 verdi; i test nuovi **visti fallire**
rompendo il codice; `HomeMessaggi` 9/9. Suite completa: 23 test rossi in `CreaWorkoutBuilder`,
`completaAttivita`, `baseVite` — **già rossi senza le mie modifiche** (provato con `git stash`),
nessuno tocca la Home. Da guardare a parte.

Se i file non ci fossero più: `git apply 1-anteprima-senza-coach.patch` dalla radice del ramo
(fatto su `1a29e4f`; il tuo HEAD ora è `830f406`, quindi forse serve `git apply -3`).

## 3. Proposta grafica scelta: la «D» — ✅ APPROVATA, da portare nell'app

Il committente trova la Home senza coach di oggi «triste». Dopo tre proposte (A eroe giallo,
B primi passi, C cosa fai oggi) ha chiesto **un mix di C e B**, poi l'ha voluto **meno piatto** e
con **il calendario identico a quello della Home atleta con coach**. Risultato = variante **D**,
mostrata in localhost. ✅ **Il committente l'ha scelta il 10/12/2026 («scelgo la d»)**: va portata
così com'è nella prova, senza rimetterne in discussione la struttura.

Struttura della D (giorno 1, `vuoto && senzaCoach`), dall'alto:
1. **`SettimanaAtleta`** vera (lo stesso componente pigro della Home con coach, `storico={storicoAtleta}`).
2. «**Cosa fai oggi?**» + sottotitolo; griglia 2 colonne di **tessere** (`Tessera`): Hyrox grande
   (`row-span-2`, «Box, gara o simulazione»), Corsa e Palestra quadrate, «Altro allenamento» larga.
   Colori di categoria (`#f1c517`, `#0094C6`, `#14B8A6`, `#D11149`), luce radiale nell'angolo,
   ombra colorata, `+` tondo pieno nel colore.
3. Card in rilievo «**Si comincia da qui · 0 di 3**»: il primo allenamento (acceso giallo),
   fissa il tuo obiettivo (→ `setEventoModalOpen`), collega l'orologio (→ `/profile`); in fondo la
   riga medaglia «**A 10 allenamenti** arriva la tua prima medaglia» (la prima medaglia «Allenamenti»
   è a 10, `src/lib/medaglie.js`: NON scrivere «al primo allenamento»).
4. «**Hai un coach?**» tratteggiata, in fondo (apre `FoglioCollegaCoach`; in anteprima l'avviso del §2).
- `CampoObiettivo` e `CardPrimoLibero` spariscono in questo ramo (sostituiti dalle tessere e dai passi).

Codice della prova: allegato `2-proposta-D-…` (le funzioni `Tessera` e `VarianteD`; ignorare A, B,
C, il selettore e `useVarianteSenzaCoach`). La copia viva è in `../fleofit-app-prove-senzacoach`
(worktree staccato, voce `prove-senzacoach` in `.claude/launch.json`, porta 5215, atleta `at-libero`;
server spento). ⚠️ Finito il lavoro, quella copia si toglie: `git worktree remove ../fleofit-app-prove-senzacoach`
(dopo aver tolto il link `node_modules`) e la voce `prove-senzacoach` da `.claude/launch.json`.

Da fare portandola davvero (non fatto nella prova):
- Le tessere oggi aprono tutte lo stesso allenamento libero: **portare la categoria** dentro il foglio.
- «0 di 3» e i passi sono **fissi**: spuntarli davvero (primo allenamento completato, un `Event`
  futuro, orologio collegato — `useDispositivi`/`collegaOrologio.js`) senza inventare numeri
  (regola «nessuna cella mostra uno zero», `docs/memoria/home-atleta.md`).
- Componenti in `src/components/HomeAtletaVuotiUI.jsx` (sola presentazione), niente `.jsx` di prova.
- Test in `HomeSenzaCoach.test.jsx`: i test attuali cercano `'Registra il primo allenamento'`
  (`CardPrimoLibero`) e il testo `/Con la data in calendario/` di `CampoObiettivo`: vanno aggiornati.
- Peso di `index` (limite 620 KB, `vite.config.ts`): le tessere stanno in `Home`, controllare il build.
- Regola globale: ogni foglio nuovo riusa lo stile dei fogli esistenti (`CorniceFoglio`).

## 4. Ordine di unione consigliato

1. **Salva i 4 file del §2** sul ramo `registrazione-aperta` (commit a sé, file per nome).
2. **Unisci `app` dentro `registrazione-aperta`** (`git fetch`; `git merge app`). Conflitti attesi:
   - `src/App.jsx`: tieni **`chiudiAnteprimaSeNonStaff`** e **`eStaff(...)`** di `app` insieme a
     tutte le tue modifiche del cancello/registrazione.
   - `src/pages/Settings.jsx`: tieni `staffReale` di `app` + la tua riga «Hai un codice del coach?»
     (l'interruttore «IA abilitata» sta in `FoglioCoach.jsx`, non qui). Attenzione: il ramo atleta delle tue righe usa `atletaVero`
     (`role === 'athlete' && !isSimulatingAthlete`) — ora vale anche per i coach in anteprima, ok.
   - `src/pages/Home.jsx`: le due Home (centro da `app`, senza coach da te).
   - `src/lib/anteprimaAtleta.js` + test: prendi quelli di `app`.
   Dopo l'unione: `npx vitest run src/pages/__tests__/HomeSenzaCoach.test.jsx src/lib/__tests__/anteprimaAtleta.test.js`
   e la suite completa.
3. Prova in demo come **coach** in anteprima (`npm run demo:coach` → Impostazioni → «Anteprima come
   atleta»): deve uscire la Home senza coach, non «ti segue da oggi», e senza «Dal coach».
4. **Porta la proposta D** (§3, già approvata), con test (prima rossi, poi verdi) e prova in demo
   come iscritto libero (`at-libero`) **e** come coach in anteprima. Annota la scelta in
   `docs/memoria/home-atleta.md` (perché la Home senza coach è fatta così, 10/12/2026).
5. Niente `app:main`, niente push: li decide il committente.

## 5. Skill suggerite

- `superpowers:test-driven-development` — per la D e per i passi che si spuntano.
- `impeccable` — per portare la D nella grafica vera (leggere `docs/memoria/home-atleta.md` prima).
- `superpowers:verification-before-completion` — prima di dire «fatto».
- `superpowers:finishing-a-development-branch` — quando si chiude l'unione.
