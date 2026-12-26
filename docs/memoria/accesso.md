# L'accesso: login, codice invito, Sign in with Apple

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-sexvicies. Sign in with Apple (03/09/2026)

Rifiuto di App Store del **02/09/2026** sulla build 1.1.0 (3), **linea guida 4.8 —
Design: Login Services**. ⚠️ Non è il rifiuto di maggio che torna: il 2.3.1(a)
resta chiuso (§9-ter). Questo è nuovo, e riguarda un pezzo che c'era da sempre.

### Il rilievo si capisce al contrario di come sembra
La 4.8 **non vieta i login di terze parti**. Dice che se ne offri uno devi offrire
*anche* un'alternativa che rispetti tre condizioni, di cui una sola morde: deve
permettere di **tenere nascosta la propria email a tutti**, te compreso. Google
non lo fa. E non lo fa nemmeno **email+password**, che è la ragione per cui «ma
c'è già l'accesso con email» non è una risposta valida: un account creato con il
proprio indirizzo non tiene quell'indirizzo privato da nessuno.

Quindi il lavoro è **additivo**. Google resta esattamente dov'era (decisione del
committente, 03/09/2026), e accanto è nato Sign in with Apple.

### 🔴 SUL NATIVO NON SERVONO NÉ UN SERVICES ID NÉ UNA CHIAVE `.p8`
È il contrario di quello che dicono quasi tutte le guide, e vale mezza giornata
più un carico di manutenzione permanente. Il Services ID e la chiave servono al
flusso **OAuth via browser**, cioè al web, dove Supabase scambia un authorization
code. Il flusso nativo non passa di lì: l'app riceve l'ID token **direttamente da
Apple** e lo consegna a Supabase, che ne verifica la firma con le chiavi pubbliche
di Apple e controlla che l'`aud` sia un bundle id autorizzato.
Con loro sparisce anche il **client secret che scade ogni 6 mesi** — che sarebbe
stato il costo peggiore dell'operazione, perché alla scadenza il login smette di
funzionare senza preavviso e senza un errore in app.

Resta quindi soltanto:
- Apple Developer → App ID → capability **Sign In with Apple**, ⚠️ su
  `it.federicoleo.fleofit` **e su `it.federicoleo.fleofit.dev`**: in Debug da
  Xcode l'app gira col secondo. È la stessa trappola dei due bundle id delle push
  (§4), ripresentata identica su un'altra funzione.
- Supabase → Authentication → Providers → Apple → **Client IDs** con **entrambi**
  i bundle id separati da virgola, e **Secret Key vuoto**. 🔴 Con il solo Services
  ID il login web funzionerebbe e quello sull'iPhone no: sul nativo il
  destinatario del token è il **bundle id**.
- `com.apple.developer.applesignin` in `ios/App/App/App.entitlements`, più la
  capability aggiunta in Xcode su Debug **e** Release (serve a rigenerare il
  provisioning profile).

### 🔴 IL PLUGIN È FERMO A CAPACITOR 7, E IL SINTOMO NON DICE NIENTE
Successo il 03/09/2026, sul dispositivo: **«SignInWithApple plugin is not
implemented on ios»**. Quel messaggio si legge come «manca il plugin» e porta a
reinstallarlo, a rifare `cap sync`, a ripulire Xcode. Non è niente di tutto ciò.

`@capacitor-community/apple-sign-in@7.1.0` — che è **l'ultima versione
pubblicata**, non una vecchia — dichiara `capacitor-swift-pm` con
`from: "7.0.0"`, che in SPM vuol dire `>= 7.0.0 < 8.0.0`. Ogni altro plugin del
progetto dichiara `from: "8.0.0"` e l'app blocca la versione a `exact: "8.3.4"`.
Il grafo dei pacchetti quindi **non si risolve affatto**:

```
xcodebuild: error: Could not resolve package dependencies:
  'apple-sign-in' depends on 'capacitor-swift-pm' 7.0.0..<8.0.0 and
  'capacitor-voice-recorder' depends on 'capacitor-swift-pm' 8.0.0..<9.0.0.
```

E qui sta la parte che inganna: **Xcode compila lo stesso**, riusando il grafo
precedente, e il build **riesce**. Il ponte JS del plugin arriva comunque, perché
lo porta `npx cap sync ios` insieme al bundle. Quindi in mano si ha un'app che
sembra costruita bene, con il bottone al suo posto, e un'implementazione nativa
che non è mai stata compilata.

Come si verifica, invece di dedurlo:
```bash
cd ios/App && xcodebuild -resolvePackageDependencies -project App.xcodeproj -scheme App
```

**La correzione** è una riga, ed è bloccata nel repo: `patches/` +
`patch-package` chiamato dal `postinstall` di `package.json`. Non è stata scelta
per pigrizia rispetto a vendorizzare i 60 righi di Swift dentro `ios/App/App/`:
quel progetto Xcode **non usa i gruppi sincronizzati col filesystem**, quindi un
file nuovo va aggiunto al target a mano — e sbagliare quel passo produce
**esattamente questo stesso errore**, in silenzio. La patch invece fallisce
rumorosamente: senza, il build non risolve e lo dice.
⚠️ Se un giorno esce una `7.1.1`, `patch-package` avvisa che la patch non si
applica più. È il comportamento giusto: quel controllo non va disattivato.

### 🔴 E UN BUILD NORMALE NON BASTA: SERVE IL CLEAN
Corretto il vincolo, `-resolvePackageDependencies` riesce e `Package.resolved`
elenca il pacchetto — ma **il build incrementale continua a non compilarlo**,
perché il grafo dei bersagli in `DerivedData/.../XCBuildData` è ancora quello di
prima. Il build riesce, e l'app dà lo stesso errore di runtime. Verificato: la
cartella `Build/Intermediates.noindex/CapacitorCommunityAppleSignIn.build` non
esisteva, mentre c'erano tutti gli altri diciotto plugin.
Serve **Product → Clean Build Folder** (o `xcodebuild clean build`). Dopo, si
controlla sul prodotto e non sul log:
```bash
strings <App.app>/App.debug.dylib | grep -c SignInWithApple   # 0 = non c'è
```

### 🔴 IL NONCE VA HASHATO DA UN LATO SOLO
È il punto in cui questa integrazione fallisce senza dire perché, ed è
verificabile leggendo le due metà:
- il plugin fa `request.nonce = call.getString("nonce")`: scrive nel token **la
  stringa che gli diamo**, non il suo hash;
- `@supabase/auth-js` documenta l'opposto — «If the ID token contains a `nonce`
  claim, then **the hash of this value** is compared to the value in the ID
  token».

Quindi **hash al plugin, valore in chiaro a Supabase**. Lo stesso valore ai due
lati dà un 400 che sembra un problema di configurazione su Apple Developer, e ci
si perdono ore a rifare una configurazione che era già giusta. Sta in
`src/lib/appleLogin.js`, e c'è un test che monta la pagina e verifica che uno sia
lo SHA-256 dell'altro.

⚠️ `generaNonce` torna **`null`** quando la WebView non espone `crypto.subtle`, e
non lancia: senza nonce il token non porta il claim, Supabase non ha niente da
confrontare, e il login entra lo stesso. Si perde la protezione dal riutilizzo di
un token già speso — il compromesso che accettano gli esempi nativi di Supabase —
e si guadagna che un contesto non sicuro non chiuda fuori tutti.

### 🔴 IL NOME ARRIVA UNA VOLTA SOLA, E POI MAI PIÙ
Apple manda `givenName`/`familyName` **solo alla primissima autorizzazione**, e
non sono nel token: da lì in poi tornano `null`. Se non si scrivono subito in
`user_metadata` sono persi per sempre, e il sintomo non è un errore — è
l'onboarding coi campi vuoti e la Home che saluta `email.split('@')[0]`, che con
«Nascondi la mia email» è una stringa di caratteri casuali.
⚠️ Per la stessa ragione `nomeDaApple` torna `null` invece di un oggetto con due
stringhe vuote: scriverlo cancellerebbe il nome salvato la prima volta.

### ⚠️ Le quattro conseguenze da conoscere prima di dire che è un bug
1. 🔴 **Chi si allena già NON deve entrare con Apple.** Supabase unisce due
   identità solo se l'email combacia, e con «Nascondi la mia email» l'indirizzo è
   un `@privaterelay.appleid.com` che non combacia mai. Quell'atleta ottiene un
   utente **nuovo**, senza riga `athletes` e senza codice invito, e
   `ProtectedRoute` lo caccia su `/login?error=unauthorized`. Sign in with Apple è
   di fatto la porta dei **nuovi inviti**, non un secondo ingresso per chi c'è già.
2. 🔴 **Un account con email nascosta non può essere coach.** Le tre liste admin
   sono per indirizzo (§4-bis), e un relay non è in nessuna delle tre. Il coach
   continua a entrare con `coaching@federicoleo.it` e password.
3. ⚠️ **Il recupero password non arriva a un indirizzo relay** se il dominio
   mittente non è registrato nel servizio di inoltro di Apple. Non blocca niente —
   chi entra con Apple non usa la password — ma non è un percorso da promettere.
   ⚠️ Per entrare dal **sito** (dove Apple non c'è) la password si sceglie dall'app:
   Impostazioni → «Password per il sito», senza password attuale (`impostazioni.md`,
   9-password-apple, 13/10/2026).
4. **Il bottone è bianco e sta SOPRA quello Google**, e non è gusto: la 4.8 chiede
   che l'alternativa non sia «meno in vista» delle altre, ed è la prima cosa che
   il revisore guarda dopo un rilievo su quella linea guida. Su fondo scuro le
   linee guida di Apple prescrivono il bottone bianco, quindi un bottone nero su
   `#1e1e1e` sarebbe conforme al marchio e fuori norma rispetto alla 4.8.

### Il bottone si mostra solo sul NATIVO
Sul web servirebbe il Services ID che il progetto non ha — la web app è fuori da
questo lavoro, per decisione del committente. Un bottone che non può funzionare è
peggio che non averlo: stessa regola del badge sulla navbar (§9-quaterdecies) e
del pannello filtri dell'archivio (§9-sedecies). C'è un test che lo verifica dai
due lati. ⚠️ Quel ramo lo toccano **solo** questo file e `useTastiera`:
`src/test/setup.js` finge sempre «web», quindi va acceso a mano con
`window.Capacitor` — e `Login.jsx` legge il **globale**, non il modulo
`@capacitor/core`.

### I file nuovi
`src/lib/appleLogin.js` (logica pura, 8 test) e
`src/pages/__tests__/LoginApple.test.jsx` (8 test su `Login` montata). Sei
mutazioni provate sulla pagina, sei prese. Plugin
`@capacitor-community/apple-sign-in@7.1.0` (dichiara `@capacitor/core >= 7`, ed è
compatibile con SPM: `npx cap sync ios` lo elenca fra i 19).

---

## 9-septvicies. Il rework dell'accesso (04/09/2026)

Stesso progetto Claude Design degli altri nove schermi
(`4a238081-a3ee-4f59-ae34-100f29d55601`), artboard `Login.dc.html`, opzione
**1b**. È l'unico dei dieci che cambia anche il **flusso**, non solo il JSX:
la schermata di accesso è l'unico posto in cui la forma *è* il flusso.

### Il problema, in una riga
Il benvenuto chiedeva «Accedi» o «Nuovo Utente», cioè una cosa **che l'utente
non sa**: chi sbagliava il bivio finiva contro il muro del codice invito, che
non spiegava né cos'era il codice, né chi lo dà, né cosa fare senza. E la CTA
gialla — l'unico tratto forte della pagina — stava sul percorso che riguarda
una persona al mese, mentre chi torna ogni giorno prendeva il bottone grigio.

### Cosa c'è ora
1. **Il benvenuto** è una colonna sola di modi per entrare — Apple, Google,
   email — identica per chi ha un profilo e per chi non ce l'ha. Sotto, la nota
   ambra che dice **cos'è** il codice e **quando** verrà chiesto.
2. **Il passo 2** chiede il codice a chi serve: otto caselle, maiuscolo
   automatico, «Incolla dagli appunti», e la verifica che parte da sola
   all'ottavo carattere.
3. **L'invito accettato** è una card verde che resta a schermo finché il
   profilo non esiste, con dentro il codice: prima veniva messo da parte e non
   si vedeva più in nessuna schermata.
4. **«Non ho un codice»** è un foglio con tre risposte, dove prima c'era un
   vicolo cieco.

### 🔴 IL VICOLO CIECO ERA IN `App.jsx`, NON NEL LOGIN
È la parte che si perde leggendo solo la pagina. Chi entra con Apple o Google
**prima** di avere un profilo — cioè il caso normale di un nuovo invitato —
non passava mai dal login: passava da `ProtectedRoute`, che faceva `signOut()`
e mandava a `/login?error=unauthorized`, cioè a un alert «Accesso Negato»
senza nessuna via d'uscita se non chiudere l'app. Il codice non gli veniva
**mai** chiesto.

Ora quel ramo scrive `fleofit_invito_atteso` (email + provider) ed esce su
`/login?serve=invito`, che è il passo 2. Il `signOut()` resta: senza un
profilo non si entra, e quello è ancora il punto che lo decide — la RLS e il
riscatto del codice non sono stati toccati di una riga.

⚠️ Conseguenza voluta: dopo il codice, chi è entrato con Apple o Google deve
**ritoccare lo stesso bottone** (la card verde glielo ripropone). Non è un
passaggio dimenticato: il codice si riscatta con una sessione, e la sessione
l'abbiamo appena chiusa. Un tocco su un provider che ha già autorizzato è un
Face ID, contro un'app da chiudere e riaprire senza sapere perché.

### ⚠️ Le sei cose da sapere prima di rimetterci mano

1. 🔴 **Il nome del coach NON si può leggere, e l'artboard lo mette.**
   `invitation_codes.created_by` è un id di `auth.users`, e chi non è ancora
   dentro non ha nessuna query che lo risolva in un nome: `athletes` si legge
   solo per la propria riga o da admin. Servirebbe una policy nuova o una
   funzione `security definer`, cioè una migrazione, e lo schema è congelato
   (regola 0-bis). La card dice quindi «Il tuo coach ti ha invitato» e mostra
   **il codice**, che è vero — scrivere un nome a mano sarebbe un dato
   inventato sulla schermata che deve dimostrare di sapere chi sei.
2. 🔴 **«Non esiste» e «già usato» non sono distinguibili**, e nemmeno questo
   è una scelta di copy: la policy che serve chi non è dentro filtra
   `is_active = true and used_by is null`, quindi un codice riscattato torna
   come risposta **vuota** esattamente come uno mai esistito. Il messaggio
   porta perciò entrambi i rimedi in una frase sola. Indovinarne uno manda
   metà delle persone a rifare una cosa già fatta.
3. 🔴 **`maybeSingle()` e non `single()`.** Con `single()` «nessuna riga»
   arriva come **errore**, indistinguibile da un guasto di rete — e i due
   rimedi sono opposti («chiedine uno nuovo» contro «riprova fra un momento»).
   C'è un test che cade solo su quella confusione.
4. 🔴 **`normalizzaCodice` riconosce anche il LINK**, ed è il caso più
   frequente: Impostazioni offre «Copia codice» **e** «Copia link», e il link è
   quello che si manda su WhatsApp. Senza quel ramo, chi lo incolla ottiene
   otto caratteri presi dall'indirizzo — un codice sbagliato lungo come quello
   giusto, e un errore che non spiega niente.
5. **Le otto caselle sono UN campo solo**, disegnato in otto. Con otto input
   l'incolla riempirebbe la prima e basta, la correzione diventa un labirinto,
   e VoiceOver leggerebbe otto campi senza nome invece di uno chiamato «Codice
   invito».
6. **Il passo 1 email non indovina il ramo, e non può.** Supabase non dice se
   un account esiste (è la difesa contro l'enumerazione degli indirizzi):
   password sbagliata e profilo inesistente tornano lo stesso «Invalid login
   credentials». Quindi lì si offrono **le due uscite** — «Password
   dimenticata» e «Ho un codice invito» — invece di sceglierne una a caso. Con
   Apple e Google il ramo si sa davvero, ed è il motivo per cui quei due
   percorsi sono più corti.

### 🔴 Il difetto che solo la pagina a 393px ha mostrato
La riga «Non ho un codice» era ancorata in fondo, e a tastiera chiusa lasciava
**mezzo schermo di vuoto** fra sé e le caselle. L'artboard la disegna subito
sotto il bottone «Incolla», con la tastiera aperta a occupare il resto — che è
lo stato in cui questa schermata si guarda davvero. Nessun test lo avrebbe
preso: è lo stesso genere di difetto del conto alla rovescia del cestino
(§9-septdecies punto 7) e delle quattro celle del builder (§9-quatervicies).

### Cosa NON è stato fatto, e perché
- **Il passo 1 email non è ridisegnato.** L'artboard copre il benvenuto e il
  codice, e il suo `dv-next` dà il form email fra i prossimi pezzi di design:
  prende la cornice condivisa e niente di più. Stessa scelta dello step 2 della
  corsa nel builder (§9-undecies) e del pannello filtri dell'archivio.
- ~~**«Termini» e «Privacy» sono testo, non collegamenti.**~~ ✅ Chiuso il
  27/10/2026: vedi «Il consenso e l'informativa» in fondo.
- **L'onboarding non è toccato.** Dopo il codice il percorso è quello di
  sempre: sessione → `ProtectedRoute` riscatta il codice → `Onboarding`.

### I file nuovi
`src/lib/codiceInvito.js` (logica pura, 8 test) e
`src/components/LoginUI.jsx` (sola presentazione).
`src/pages/__tests__/LoginInvito.test.jsx` porta 14 test, tutti verificati per
mutazione: sette mutazioni provate, sette prese.

---

## Il link della mail che torna senza sessione (16/10/2026)

Segnalazione: registrazione col codice → «Controlla la mail» → link della mail →
l'app si riapre **e resta ferma, senza avvisi**. Al login dopo, con email e password,
entra e chiede di creare il profilo.

- La mail era **confermata**: è il ritorno nell'app che non portava i token. Supabase
  rimanda `#error=…&error_code=otp_expired` quando il link è già stato aperto (un
  secondo tocco, o l'antivirus della posta che lo visita prima e così conferma
  l'indirizzo). DeeplinkHandler mandava a `/login` con quell'hash e il login non lo
  guardava: nessun messaggio.
- Non era il database: le policy dell'atleta su `invitation_codes` (riscatto) sono
  rimaste uguali anche con la migrazione multi-coach.
- Ora `src/lib/esitoLink.js` tiene l'errore finché il login non lo mostra
  («Link scaduto o già usato» → entra con email e password, o rifai la
  registrazione). Sull'app lo segnala DeeplinkHandler per ogni `fleofit://` che non
  apre una sessione; sul web si legge dall'indirizzo al caricamento, **prima** di
  `createClient` (stesso trucco di `recuperoPassword.js`). Se Supabase manda un
  dettaglio diverso, l'avviso lo riporta tra parentesi: serve a capire la causa vera
  alla prossima segnalazione.
- ⚠️ Non verificato sul telefono. Resta da guardare, se ricapita con un link **mai
  aperto prima**: gli URL di redirect ammessi in Supabase (Authentication → URL
  Configuration) devono coprire `fleofit://login-callback?inviteCode=…`.

## Il consenso e l'informativa (27/10/2026)

Spec: `docs/superpowers/specs/2026-10-14-consenso-privacy-design.md`, ripresa solo
per il **primo** consenso (allenamento, salute e IA). Gli altri due che la policy
promette arrivano con le loro funzioni: infortuni col questionario della
programmazione IA, Garmin con l'integrazione.

- **L'informativa** è `public/privacy-policy.html`, servita da Vercel anche a
  `/privacy` (riscrittura in `vercel.json`, prima di quella della SPA). Pagina
  statica: niente login, niente JavaScript, la leggono Apple e Garmin. Si apre
  sempre con `apriInformativa()` di `src/lib/informativa.js` (Browser in-app sul
  nativo, scheda nuova sul web) all'indirizzo **assoluto** `URL_INFORMATIVA`:
  dentro l'app nativa `/privacy` non esiste. ⚠️ Punta al sito pubblicato, cioè a
  `main`: una policy cambiata su `app` non si vede dall'app finché non va su `main`.
- **Il cancello** sta in `ProtectedRoute`: DOPO il codice invito (chi non ha un
  invito esce prima) e PRIMA dell'onboarding (peso e data di nascita sono già
  dati di salute). Decide `serveConsenso(user, isAdmin)` di `src/lib/consenso.js`;
  lo staff (admin e coach, anche l'admin in anteprima atleta) non la vede.
- **Dove si registra**: `user_metadata.consenso = { versione, il }`, con
  `supabase.auth.updateUser`. Nessuna tabella: schema congelato (0-bis).
- 🔴 **`VERSIONE_CONSENSO` si alza solo se cambia ciò che l'atleta accetta** (il
  testo della seconda casella in `src/components/Consenso.jsx`): rifà comparire la
  schermata a TUTTI gli atleti. Una modifica della sola informativa no.
- **Gli atleti già iscritti** la vedono una volta, alla prima apertura dopo
  l'aggiornamento; la web app la mostra appena `app` va su `main`.
- **Il ritiro** è in Impostazioni → Privacy → «Ritira il consenso» (solo atleta
  vero): azzera `consenso` ed esce. I dati restano: per cancellarli c'è
  «Elimina il mio account».
- **Sul login** la riga è diventata «Come usiamo i tuoi dati: informativa
  privacy», link vero. «Termini» è uscito (non esistono) e «accetti» pure: il
  consenso si dà con le caselle, non con una riga in fondo.
- ⚠️ L'ambiente di prova entra come admin già collegato: login e schermata del
  consenso **non si vedono** con `npm run demo`. Li coprono
  `ConsensoCancello.test.jsx`, `LoginInvito.test.jsx` e `Impostazioni.test.jsx`.

## L'iscrizione: campi fuori schermo e «confermo e torna indietro» (02/11/2026)

Segnalazione del committente: nell'iscrizione i campi uscivano dallo schermo, e
confermato il profilo l'app tornava indietro.

- 🔴 **Il «torna indietro» era una gara in `ProtectedRoute`.** `Onboarding` chiamava
  `updateUser` PRIMA dell'upsert su `athletes`; `updateUser` fa partire
  USER_UPDATED, e `handleSession` rileggeva la riga atleta quando non c'era ancora.
  Il riscatto del codice gli costa due giri di rete in più della conferma, quindi
  finiva DOPO di lei e rimetteva `needsOnboarding(true)`: la schermata tornava, coi
  campi vuoti. Tre correzioni insieme: prima la riga e poi i metadati; `giro`
  (un contatore) fa valere solo l'ultimo `handleSession` partito; e `onComplete`
  rifà il cancello da capo con l'utente aggiornato, come dopo il consenso.
  `src/__tests__/OnboardingCancello.test.jsx` prende il difetto solo perché rende
  **lento** il riscatto del codice: col finto client che risponde all'istante la
  gara non si vede (provato: col vecchio codice e senza lentezza il test passava).
- **I campi fuori schermo**: su iOS `<input type="date">` ignora `w-full` e si
  allarga quanto il valore, e nelle griglie a due colonne un campo senza `min-w-0`
  non scende sotto la sua larghezza naturale. Ora `CAMPO_PROFILO` in `App.jsx`
  (`min-w-0 appearance-none h-12`) più la regola `::-webkit-date-and-time-value` in
  `index.css`. Le otto caselle del codice (`CaselleCodice`) sono `flex-1
  max-w-[33px]`: a larghezza fissa facevano 320px e su un telefono stretto uscivano.
- **Cosa si chiede**: nome, cognome e data di nascita obbligatori, controllati dal
  codice (`erroreProfilo` di `src/lib/profiloAtleta.js`) e non da `required`, che
  nella WebView non sempre risponde. Peso e altezza facoltativi, ma se scritti
  devono essere plausibili (accettano la virgola). Un errore si vede in un riquadro
  rosso sopra il bottone; un salvataggio fallito non lascia più il bottone su
  «Salvataggio...» per sempre (`try/finally`).
- **Dopo «Controlla la mail»** (percorso email) il bottone diventa «Ho confermato,
  entra»: prima restava «Crea il profilo» e ritoccarlo rifaceva la registrazione.
  E un indirizzo **già registrato** (Supabase torna un utente con `identities: []`
  e non manda mail) ora lo dice, invece di far aspettare una mail che non arriva.
- ⚠️ **Non provato sul telefono**: la larghezza della data su iOS va guardata lì.
  L'ambiente di prova entra come admin e l'onboarding non si vede.

## Avvio senza rete (04/11/2026)

Segnalazione: senza Internet l'app restava sulla schermata iniziale. Due cause in `ProtectedRoute`:

1. `supabase.auth.getSession()` con il token scaduto (dopo un'ora) riprova il rinnovo in rete con
   backoff per ~25 s, **due volte** (inizializzazione + chiamata): quasi un minuto di apertura, poi
   sessione `null` e login.
2. Con il token ancora buono, `staff` e `athletes` falliscono: la riga atleta sembrava mancare, il
   cancello andava al riscatto del codice invito e faceva `signOut()`.

Correzione (`src/lib/avvioSenzaRete.js`): se c'è una sessione salvata (`supabase.auth.storageKey` in
localStorage) e `navigator.onLine` è falso, o `getSession()` non risponde entro 5 s, o risponde con un
`AuthRetryableFetchError`, si entra con quella. E se la riga atleta torna con un **errore** si entra col
ruolo dell'ultimo accesso riuscito (`fleofit_ruolo_<uid>`; per chi non l'ha ancora salvato, basta
`fleofit_name_<uid>`), senza consenso né onboarding. Test: `src/__tests__/AvvioSenzaRete.test.jsx`.
⚠️ Non provato sul dispositivo: va provato in modalità aereo, con l'app chiusa da più di un'ora.

## L'età minima: 14 anni (09/11/2026)

L'informativa (§15 «Minori», `public/privacy-policy.html`) dice che sotto i 14 anni non ci si iscrive, ma
`erroreProfilo` (`src/lib/profiloAtleta.js`) accettava chiunque avesse 5 anni: la regola era scritta e non
applicata. Ora sotto `ETA_MINIMA` (14) il profilo non si salva e compare «Per iscriverti a FLEOFIT devi avere
almeno 14 anni.». Test: `src/lib/__tests__/profiloAtleta.test.js`.

- ⚠️ **Anni di calendario** (`differenceInYears`), non millisecondi: con il vecchio calcolo a 365,25 giorni
  il giorno del 14° compleanno sarebbe stato ancora rifiutato.
- Il controllo vale per chi compila il profilo da adesso: gli **atleti già iscritti** e quelli **inseriti a
  mano dal coach** (pagina Atleti) non passano di qui.
- L'account esiste già quando si scrive la data (nasce al login): il blocco ferma l'uso dell'app, non la
  creazione dell'account.
- Fra 14 e 18 anni non si chiede nulla in più: l'«accordo» dei genitori resta una dichiarazione
  dell'informativa. Decisione del committente / dell'avvocato.
- ⚠️ **App Store Connect, da verificare prima del prossimo invio**: la risposta «Verifica dell'età» è su NO
  dal rilievo 2.3.6 (`app-store.md`). Una data di nascita dichiarata che sbarra l'accesso potrebbe contare
  come verifica: rileggere la definizione nel questionario. E lo Store dichiara **16+**, l'informativa 14:
  incoerenza da chiarire con l'avvocato.

## Onboarding: il bottone «Inizia ad usare l'app!» non usa più l'invio del modulo (10/11/2026)

Un atleta appena iscritto, aperto il link della mail di conferma, compilava il profilo e il
bottone non faceva nulla; in console: «Blocked form submission to '' because the form's frame
is sandboxed and the 'allow-forms' permission is not set». La pagina era finita dentro un
riquadro con `sandbox` (anteprima di posta / browser interno), che l'app non controlla. Chrome
lì blocca l'invio PRIMA dell'evento `submit`, quindi `onSubmit` non partiva mai. Ora il bottone
è `type="button"` con `onClick={handleComplete}` (in `App.jsx`, schermata di onboarding): il clic
arriva sempre, perché gli script nel riquadro girano. Non rimetterlo `type="submit"`.

## Il link d'invito apre l'app (16/11/2026)

Design: `docs/superpowers/specs/2026-11-16-link-invito-design.md`.

- «Copia link» in Impostazioni → Codici invito copia `https://fleofit.vercel.app/invito/<codice>`
  (`linkInvito` di `src/lib/linkInvito.js`). I vecchi `/?invite=<codice>` restano validi:
  sono già nelle chat. `normalizzaCodice` riconosce entrambe le forme se incollate.
- La pagina pubblica `/invito/:codice` (`src/pages/Invito.jsx`) sceglie dallo user agent:
  **PC** → `/login?invite=` subito; **Android** → intent di Chrome (`fleofit://invito/<codice>`,
  se l'app manca va al Play Store col codice nel `referrer`); **iPhone** → schermata con il
  codice, «Scarica l'app» (copia il codice e apre App Store), «Ho già l'app», «Continua sul sito».
  ⚠️ Su iPhone niente `fleofit://` automatico: senza app Safari mostra un errore.
- `APP_STORE_ID` = `6769451686` (16/11/2026). ⏳ `PLAY_STORE_PUBBLICATO` (false) in `linkInvito.js`:
  finché l'app non è sul Play Store, l'Android senza app prosegue sul sito.
- App: `DeeplinkHandler` capisce `fleofit://invito/<codice>` e l'universal link
  `https://fleofit.vercel.app/invito/<codice>` (prima del ramo OAuth, che li prenderebbe per un
  login fallito) e apre `/login?invite=`.
- **Universal link iOS**: `public/.well-known/apple-app-site-association` (solo `/invito/*`,
  Content-Type JSON in `vercel.json`) + entitlement `applinks:fleofit.vercel.app`. Funzionano
  solo dopo che il file è su `main` (sito pubblicato) **e** con la prima versione iOS che porta
  l'entitlement. ⚠️ L'App ID deve avere la capability *Associated Domains* (Xcode con firma
  automatica la aggiunge; se l'archive dà errore di profilo, va accesa sul portale developer).
- **Dopo l'installazione**: Android legge il Play Install Referrer al primo avvio
  (`InstallReferrerPlugin.java`, `src/lib/referrerInvito.js`, una volta sola:
  `fleofit_referrer_letto`), e se nessuno è entrato apre la card dell'invito. iOS non ha un
  referrer: il codice viene dagli appunti con «Incolla dagli appunti» (scelta del committente,
  la (a); la (b) server-side avrebbe chiesto una tabella nuova).
- Niente App Links Android verificati: servirebbe l'impronta della chiave del Play Store.

### 🔴 Sul sito la pagina restava sul logo rotto (07/12/2026)

- **Sintomo**: `https://pushfit.it/invito/<codice>` aperto nel browser mostrava solo il logo
  rotto, anche ricaricando. Console: «Expected a JavaScript module script but the server
  responded with a MIME type of text/html».
- **Causa**: `vite.config.ts` aveva `base: './'` (dal commit `b5ee095`, mesi prima), quindi
  `index.html` chiedeva `./assets/…` e `./marchio/…`. Da `/invito/<codice>` diventavano
  `/invito/assets/…`, che il rewrite `/(.*)` di `vercel.json` trasforma in `index.html`.
  Lo stesso succedeva a **ogni** indirizzo con due pezzi aperto da un link o ricaricato
  (`/workout/<id>`, `/athletes/<id>`, `/collega-tv/<codice>`).
- **Correzione**: `base: '/'`. Nelle app native non cambia niente (Capacitor serve il bundle
  dalla radice), ma la prima build iOS/Android con questo valore va comunque provata sul telefono.
  `src/lib/__tests__/baseVite.test.js` fallisce se torna `'./'`.
- Si prova senza pubblicare con la configurazione `sito-costruito` di `.claude/launch.json`
  (`vite preview` sul `dist`, porta 5202): `npm run build`, poi `/invito/<codice>`.

## Le mail di Supabase passano da Resend, mittente `noreply@pushfit.it` (18/11/2026)

- **Perché**: l'SMTP gratuito di Supabase consegnava male (un'iscrizione del 18/11 non ha
  mai ricevuto la conferma: l'account è stato confermato a mano) ed è limitato a 2 mail l'ora.
- **Com'è fatto**: dominio `pushfit.it` verificato su Resend (regione EU). DNS su Aruba:
  TXT `resend._domainkey` (DKIM), CNAME `send` → `send.forge.rmta.net`, CNAME `rsend` →
  `rsend-euw1.forge.rmta.net`, più il `_dmarc` che c'era già. Supabase → Custom SMTP:
  `smtp.resend.com`, porta 465, utente `resend`, password = la chiave Resend «supabase-smtp»
  (**solo invio**, sta solo su Supabase, mai in un file), mittente `PUSHFIT <noreply@pushfit.it>`.
  Rate limit delle mail alzato a **30 l'ora**.
- Anche «Segnala un problema» manda da `noreply@pushfit.it` (secret `SEGNALAZIONI_MITTENTE`,
  impostato il 18/11; la chiave è un'altra, `RESEND_API_KEY`).
- ⚠️ Aruba pubblica le modifiche DNS a blocchi: il seriale della zona (`dig SOA pushfit.it
  @dns.technorail.com`) dice se il cambio è uscito. Se una mail non arriva, la consegna si
  guarda su Resend → Emails, non nei log di Supabase.
- Il punto 3 più su (recupero password a un relay Apple) ora si può chiudere registrando
  `pushfit.it` nel servizio di inoltro di Apple: non fatto.
- **Google (18/11/2026)**: `pushfit.it` verificato su Search Console (TXT `google-site-verification`
  sul dominio principale, su Aruba, accanto all'SPF: **non toglierlo**, Google lo ricontrolla).
  Branding di «Accedi con Google» aggiornato a PUSHFIT (logo 120×120, home e privacy su
  `pushfit.it`). ⚠️ Trovato quel giorno: l'app OAuth era in stato **Test** (entrano con Google solo
  gli utenti di prova, 12 account Google nel database all'11/11); messa **In produzione** lo stesso
  giorno (ID client controllato uguale a quello di Supabase) e verifica del branding inviata.
  Finché Google non la approva l'accesso funziona, solo senza logo. Sotto il nome Google continua a scrivere
  `riyqtcssllupakjtoehj.supabase.co`: senza il dominio personalizzato di Supabase (a pagamento) resta così.

## Termini e condizioni e piè di pagina legale (06/12/2026)

- **I termini** sono una pagina statica gemella dell'informativa: `public/termini.html`, servita da
  Vercel a `/termini` (rewrite in `vercel.json`). Stesso stile, stesso titolare, italiano più un
  riassunto in inglese (in caso di dubbio prevale l'italiano). Meta `versione-termini` da cambiare a
  ogni modifica. Contiene anche la sezione 16 con le clausole minime che Apple chiede a chi usa un
  EULA suo (Apple non è parte, niente manutenzione, terzi beneficiari).
- ⚠️ Scritti da Claude, **non rivisti da un legale**. Due punti da confermare col committente: la
  sezione 12 («oggi l'app non prevede acquisti al suo interno», pagamenti fra atleta e coach fuori
  dall'app) e il foro di Milano per coach e strutture.
- **Si aprono solo con `apriTermini` / `apriInformativa`** di `src/lib/informativa.js` (browser in-app
  sul nativo, scheda nuova sul web), sugli URL assoluti `URL_TERMINI` / `URL_INFORMATIVA` di
  `src/lib/consenso.js`: dentro l'app nativa `/termini` non esiste. Quindi **sul telefono funzionano
  solo dopo un `app:main`** che porti `termini.html` sul sito.
- **Il piè di pagina** è `components/PiedeLegale.jsx` («Termini e condizioni · Informativa privacy»):
  per l'atleta in fondo al profilo (`/profile`, non nelle sotto-pagine), per il coach in fondo alle
  Impostazioni sotto l'email. Per il coach la riga «Privacy» delle Impostazioni è tolta (sarebbe un
  doppione); all'atleta resta, perché lì c'è anche «Ritira il consenso».
- Anche la landing ha «Termini e condizioni» accanto a «Privacy», e l'informativa rimanda ai termini.
- **L'accordo sul trattamento dei dati** (art. 28, coach = titolare, PUSHFIT = responsabile) è
  `public/accordo-dati.html`, a `/accordo-dati`, con gli allegati A (sub-responsabili, gli stessi della
  tabella dell'informativa: se ne cambia uno, si cambiano tutti e due) e B (misure di sicurezza).
  Fa parte dei termini; lo linkano termini (sez. 6), informativa (sez. 1) e il piè di pagina del coach
  (`<PiedeLegale coach />`). Impegni presi lì: violazioni entro 48 ore, nuovi sub-responsabili con 15
  giorni di preavviso, copia dei dati entro 30 giorni dalla fine, verifiche con 30 giorni di preavviso.

## Il CAPTCHA all'accesso — Cloudflare Turnstile (09/12/2026)

- **Perché**: al lancio la registrazione sarà aperta, senza codice invito, per atleti e coach.
  Spec `docs/superpowers/specs/2026-12-09-captcha-turnstile-design.md`, piano
  `docs/superpowers/plans/2026-12-09-captcha-turnstile.md`.
- **Com'è fatto**: Turnstile accetta solo domini veri, e l'app sta su `capacitor://localhost` /
  `https://localhost`. Quindi il widget vive in `public/verifica.html`, servita da
  `https://pushfit.it/verifica` (rewrite in `vercel.json`, header `frame-ancestors` che la lascia
  incorporare solo dall'app e dal sito). `components/Verifica.jsx` la carica in un iframe nascosto,
  nel login e nel modulo «Modifica password» (non quando è la prima password). Il token torna con
  `postMessage` e lo tiene `src/lib/captcha.js`: accetta messaggi **solo** da `https://pushfit.it`.
- **Protocollo**: dall'iframe `{ fonte: 'pushfit-captcha', tipo }` con `tipo` fra `token` (con
  `token`), `scaduto`, `errore`, `interattivo` (Cloudflare chiede la casella), `fatto`.
- 🔴 **La casella si mostra solo mentre una chiamata aspetta il token, e sempre con «Annulla»**
  (revisione del 09/12/2026): prima il velo compariva all'apertura del login e, se la casella non
  riusciva, copriva tutto senza uscita, anche a protezione spenta. Mentre la casella è aperta
  l'attesa non scade a 4 secondi (sennò la chiamata partiva senza token e il reset del widget
  cancellava la casella sotto il dito); si esce con il token, con `errore` o con «Annulla».
  Smontato `Verifica`, il suo token si dimentica (`dimenticaToken`). Verso l'iframe `{ fonte: 'pushfit-captcha', tipo: 'rinnova' }`.
- **Le chiamate**: tutte passano da `conCaptcha` di `captcha.js` — `signInWithPassword` (login,
  «Ho confermato, entra», cambio password), `signUp`, `resetPasswordForEmail`, e
  `signInWithIdToken` (Apple: Supabase controlla il captcha su `/token` anche con `id_token`).
  Google no: passa da un redirect. Ogni token si usa una volta; senza token entro 4 secondi la
  chiamata parte senza. L'errore del captcha si mostra in italiano (`MESSAGGIO_CAPTCHA`).
- 🔴 **Accendere la protezione, in quest'ordine** (Supabase → Authentication → Attack Protection):
  1. ✅ site key vera in `verifica.html` (09/12/2026, widget «PUSHFIT login» sull'account Cloudflare coaching@federicoleo.it);
  2. `verifica.html` su `pushfit.it` (`app:main`) e prova su iPhone e Android: la riga provvisoria
     «captcha: …» in fondo al login deve dire «token ✓» — poi si toglie `PROVA_CAPTCHA` da `Login.jsx`;
     ✅ `verifica.html` online il 09/12/2026; ✅ **iPhone provato il 09/12/2026** (build `npm run ios`, il
     captcha del login funziona); ⏳ manca Android.
  3. release 1.2.8 su entrambi gli Store;
  4. quando quasi tutti hanno aggiornato, `minima` a 1.2.8 in `public/versione.json`;
  5. solo allora la chiave segreta nel pannello e la protezione accesa; poi prova di login,
     registrazione, password dimenticata e Apple sulle tre piattaforme.
  Accenderla prima blocca il login con email di tutte le app vecchie, che non si possono correggere.
- ⚠️ Cloudflare è un sub-responsabile nuovo (informativa e allegato A dell'accordo dati): l'accordo
  promette ai coach **15 giorni di preavviso** prima di aggiungerne uno.
- Nei test: in jsdom il widget non risponde, quindi i test del login che non riguardano il captcha
  mockano `attendiToken` (sennò ogni chiamata aspetta 4 secondi). Il token lo provano
  `LoginCaptcha.test.jsx` e `ImpostazioniCaptcha.test.jsx`.

## Registrazione aperta — la migrazione (09/12/2026)

- **Cosa**: chi scarica l'app si iscrive da solo come atleta (senza codice, senza coach), coach o
  centro; l'IA dei coach nuovi resta spenta finché un admin non li abilita. Spec
  `docs/superpowers/specs/2026-12-09-registrazione-aperta-design.md`, piano
  `docs/superpowers/plans/2026-12-09-registrazione-aperta.md`.
- ✅ **Migrazione APPLICATA** (trovata in produzione il 18/12/2026 con le letture della sezione 0: colonna `staff.abilitato_il`, le otto funzioni, policy nuove; con ogni probabilità il 10/12/2026, quando `verifica-registrazione.sql` è stata corretta «per la produzione»). Al 18/12/2026 `registrazione_aperta` è già **`tutti`**, le Edge Function `mio-coach` e `richiesta-staff` sono pubblicate, `coach_non_abilitati` = 0. ✅ `tools/verifica-registrazione.sql` e `tools/verifica-centro.sql` passate in produzione il 18/12/2026. `centro` resta `spenta`. ⚠️ `riscatta_codice_invito` e `codice_invito_valido` in produzione **ci sono** (lettura D). File: `supabase/schema/registrazione_aperta_2026-12-09.sql`.
- (Testo di prima: ⛔ Migrazione scritta, NON applicata.)
  Serve il sì esplicito (CLAUDE.md §0, 0-bis) ed è **non solo additiva**: ridefinisce
  `centro_crea`, `elenco_staff` e le policy di `athletes`, `pdf_coach`,
  `scarpe_catalogo`, vocali e foto del catalogo su `storage.objects`; toglie al client l'UPDATE di `staff`.
  Cosa porta, in breve: `staff.abilitato_il` (`default now()`: chi c'è oggi resta abilitato),
  `e_abilitato()`, `atleta_libero()`, `niente_ripiego_admin()`, `iscrivimi_staff()`, `codice_invito_coach()`, `collega_coach()`,
  `abilita_coach()` (non dal demo). `riscatta_codice_invito` e `codice_invito_valido` **non cambiano**
  e la migrazione **non ne ha bisogno**: in produzione non ci sono (il tempo 1 di
  `codici_invito_2026-11-11.sql` non è applicato), e `collega_coach`/`codice_invito_coach` leggono e
  scrivono `invitation_codes` da sé.
  «Libero» = ha un account, nessun coach, nessun codice usato, nessun centro, **e non è dello staff**.
  👁️ **Dal 10/12/2026 gli admin vedono anche gli atleti liberi** (decisione del committente: «l'admin può
  vedere sempre tutto»): `mio_atleta`, `vedo_workout` e la policy «messaggi_coach lettura» **non si
  toccano più**, `workout_di_liberi` è tolta. `atleta_libero()` resta **solo** per `send-reminders`
  (eseguibile solo da `service_role`): le notifiche di un atleta libero non vanno agli admin — vedere non
  è essere avvisati. Casi 16, 18, 20 della verifica rovesciati, caso 22 nuovo (`atleta_libero` non è
  chiamabile da `authenticated`/`anon`, `workout_di_liberi` non c'è).
  🔔 **Dal 10/12/2026 (ri-revisione finale, I-a) il ripiego sugli admin lo decide CHI è l'atleta**:
  `niente_ripiego_admin()` (anche lei solo `service_role`) è vera per un atleta libero, per uno dello
  staff **non admin** (anche l'allenamento di un coach completato da Garmin o Apple Watch, col token di
  servizio: M-h) e per un **membro di un centro il cui titolare non è admin** (ne basta uno). Prima un
  centro aperto da sé, con un atleta invitato, faceva arrivare a tutti gli admin push col testo scelto
  dall'atleta. Il ripiego resta per gli atleti di prima (nessun legame, o un codice usato) e per i membri
  dei centri di un admin. ⚠️ Vale anche per i centri che un admin ha creato **nominando titolare un
  coach**: i loro atleti senza coach personale non avvisano più gli admin. Caso **23** della verifica.
  🔁 `iscrivimi_staff`: chi è **già** dello staff riceve `gia_staff` **prima** del cancello, anche a
  interruttore spento (M-c: la risposta persa e il nuovo tentativo dopo lo spegnimento). Il cancello
  ferma solo le righe nuove; caso 21 della verifica.
  🔒 **L'interruttore è un cancello del server** (10/12/2026, revisione finale I1): `iscrivimi_staff` e
  `collega_coach` rifiutano con **42501 «registrazione chiusa»** se `funzioni_app.registrazione_aperta` non
  è `tutti` (spenta, `admin` o riga assente). Prima chiunque diventava coach chiamando la RPC a mano dal
  giorno dell'applicazione. Caso **21** della verifica (che poi mette `tutti` nella sua transazione annullata).
  Un codice **già usato** dall'atleta vale solo finché quel coach lo segue: se un admin l'ha spostato
  (o l'atleta è passato a un altro), il codice vecchio è `non_valido` — non riporta indietro il coach
  e non ne toglie uno. Per tornare serve un codice nuovo.
- ✅ **Provata in locale**: `tools/prova-registrazione/prova.sh` (base del centro + `base-extra.sql` +
  pdf_coach + le migrazioni del centro + questa) → `TUTTI I CONTROLLI DELLA REGISTRAZIONE SONO
  PASSATI`, e subito dopo `verifica-centro.sql` ancora passata. Di base **senza** le funzioni del
  codice invito, come la produzione; con `CON_CODICI=1` anche col loro tempo 1. In tutti e due i casi
  lo script confronta l'impronta di quelle due funzioni prima e dopo la migrazione (caso 10). Con
  `SENZA_MIGRAZIONE=1` si ferma su `FALLITO: 1.`; con `MIGRAZIONE=<copia>` si prova una copia con una
  regola rotta apposta (provate: atleta libero, staff «libero», demo, vocali, «passa a», scheda di un
  registrato, abilitazione dal demo, pdf_coach, catalogo e foto delle scarpe, email nel codice, un
  overload o una sostituzione di `riscatta_codice_invito`, il codice vecchio dopo lo spostamento
  dell'admin: ognuna ferma il suo caso).
  La base locale riproduce anche la protezione di Supabase sulle cancellazioni dirette in
  `storage.objects` (trigger per istruzione, spento solo da `storage.allow_delete_query`): la
  verifica la spegne nella sua transazione, e un errore che non sia «permesso negato» la ferma
  invece di contare come «permesso».
- ↩️ **Tornare indietro**: `supabase/schema/registrazione_aperta_2026-12-09_indietro.sql`, eseguibile
  così com'è (i corpi di prima copiati dai loro file; `pdf_coach lettura` con `e_admin()`, com'è oggi il
  suo file; le funzioni nuove si tolgono **per ultime**,
  altrimenti la policy di `athletes` chiamerebbe `utente_registrato`, che non c'è più, e si fermerebbero
  web e app). `mio_atleta`, `vedo_workout` e `messaggi_coach` non li rimette: la migrazione non li tocca.
  Provato: `CON_INDIETRO=1 tools/prova-registrazione/prova.sh` → funzioni, policy e permessi uguali
  a prima (stessa impronta), `verifica-centro.sql` passata.
- 🔴 **L'ordine di applicazione**, tutto nella stessa seduta e con l'URL di produzione controllato:
  1. backup (`db-backup.yml` a mano, o export);
  2. **prima la lettura**: `tools/conta-atleti-liberi.sql` — quanti atleti di oggi sono «liberi». Gli
     admin li vedono come oggi; cambia solo che i **loro avvisi** (workout completato, nota…) non
     arriveranno più agli admin. Atteso **0** (lo staff è escluso dal criterio); se non è zero, lo si
     dice al committente (un admin può dare loro un coach);
  3. le letture della **sezione 0** della migrazione, e il risultato della lettura `pg_policies`
     va **SALVATO** (copia o export): serve all'indietro per rimettere come erano le due policy
     globali di `storage.objects`. Poi a occhio (le policy di `storage.objects` non
     sono mai state lette: «consenti update/delete a tutti» è un nome presunto; e quante righe danno
     `riscatta_codice_invito`/`codice_invito_valido`: oggi nessuna, e dopo deve essere lo stesso).
     La sezione 8 annulla tutto se resta una policy di modifica/cancellazione valida per ogni bucket
     o su vocali e scarpe;
  4. **poi la migrazione** (include anche la policy di lettura anonima della sola riga
     `registrazione_aperta` di `funzioni_app`, che serve alla schermata di accesso prima del login);
  5. `select count(*) from public.staff where abilitato_il is null;` → 0;
  6. **poi la verifica**: `tools/verifica-registrazione.sql` (senza le funzioni del codice invito il
     caso 10 stampa due «AVVISO» ed è giusto così), poi `tools/verifica-centro.sql`. La verifica tratta
     `demo@fleofit.it` da **coach** anche se `tools/admin-pushfit.sql` non è ancora stato eseguito.
  (Fino al 10/12/2026 qui c'erano anche i passi di `tools/indici-registrazione.sql`, indici e tempi della
  Home dell'admin: servivano al ramo dell'admin che escludeva i liberi. Quel ramo non c'è più, e il file
  è tolto.)
- ✅ `pdf_coach_2026-11-11.sql` (non applicato) ha dal 10/12/2026 la stessa lettura della migrazione
  (`e_admin()`, non `e_staff()`): applicarlo **dopo** non riapre più niente (revisione finale M4).
- ✅ **Dal 10/12/2026 `demo@fleofit.it` non è più admin**: è un **coach** (l'account del revisore Apple),
  con tre atleti di prova; l'admin nuovo è **`admin@pushfit.it`**. Nel codice: `ADMIN_EMAILS` di
  `src/lib/ruoli.js` e `supabase/functions/_shared/admin.ts`; nel database: `tools/admin-pushfit.sql` e
  `tools/atleti-demo.sql` (passo a sé della lista d'uscita). Le esclusioni del demo nel codice (sola
  lettura del catalogo, niente `iscrivimi_staff`/`abilita_coach`, niente broadcast) **restano**: lo
  proteggono anche da coach. Il rischio di prima (il demo che aggiunge coach e crea centri) sparisce
  appena lo script è eseguito.

### Registrazione aperta — il blocco dell'IA nell'interfaccia
- Lucchetto (`Lock`) sulle voci dell'IA di CreateWorkout e della scheda atleta; **deviazione voluta**: nessun lucchetto sulla barra di ricerca di Home/BarraAlta (cerca anche senza IA e sta nel chunk `index`, a zero margine).

### Registrazione aperta — i messaggi «tutti» (Task 12, poi Task 13, 10/12/2026)
Il Task 12 escludeva gli atleti liberi dai messaggi `tutti` degli admin. **Rovesciato lo stesso giorno**
(Task 13, «l'admin può vedere sempre tutto»): la policy «messaggi_coach lettura» non si tocca, il modo
`broadcast` di `send-reminders` li raggiunge come ogni atleta, la demo non li nasconde. Il caso 20 di
`tools/verifica-registrazione.sql` controlla che il libero **legga** il «tutti» di un admin (e non quello
del demo, che è un coach). Dettagli in `messaggi.md`.

### Registrazione aperta — le decisioni del 10/12/2026 (Task 13)
- **Gli admin vedono tutto**, anche gli atleti senza coach (sopra, «Libero»). Restano escluse solo le
  **notifiche** di un atleta libero agli admin (`destinatariNotificaCoach(..., libero)`).
- **Il consenso per chi non ha un coach**: il primo paragrafo dice «Per seguirti, PUSHFIT usa dati…»
  invece di «il tuo coach usa…» (`consensoSenzaCoach`, `src/lib/testoConsenso.js`). Senza coach = nessun
  codice di coach in attesa (`codiceCoachInAttesa`) **e** registrazione aperta senza codice (`scegliProfilo`),
  oppure iscritto libero col profilo che questo dispositivo non sa collegato (`haCoachSalvato`). Nessuna
  lettura di rete in più; caselle e `VERSIONE_CONSENSO` invariate: collegarsi poi a un coach **non**
  richiede un consenso nuovo. `Consenso.jsx` ora è **pigra** (fuori da `index`: 619,94 → 616,83 KB).
  Test: `Consenso.test.jsx`, `ConsensoCancello.test.jsx`, `CancelloRegistrazioneAperta.test.jsx`.
- **`demo@fleofit.it` coach, `admin@pushfit.it` admin** (sopra, e la lista d'uscita).

### Registrazione aperta — le Edge Function (09/12/2026)

- **IA solo ai coach abilitati**: `staffAbilitato` (`_shared/staff.ts`) in `ai-workout`, `ricerca-coach`,
  `estrai-note`: un coach con `staff.abilitato_il` vuota riceve **403** `{ error: 'ia_non_abilitata' }`.
  Admin e chiamate di servizio passano. Colonna assente = abilitato (prima della migrazione nessun coach
  vero perde l'IA); **ogni altro errore = no**, tranne gli admin di `ADMIN_EMAILS` (dal 10/12/2026, M7).
- **`estrai-note`**: dal 10/12/2026 un admin legge le note **anche** di un atleta libero (il 403 della
  revisione finale, M8, è tolto: l'admin vede tutto). Test sul sorgente: `adminVedeTutto.test.js`.
- **`send-reminders`, `broadcast`**: il «tutti» di un admin raggiunge anche gli atleti liberi (10/12/2026).
- 🔴 **`send-reminders`, `morning`/`evening`** (i promemoria a tutti): solo admin vero, token di servizio
  (pg_cron) o segreto del cron, **mai un coach** (`puoModoCron`, C1): con l'iscrizione libera chiunque è coach.
  Gli altri modi riservati ricontrollati: `notifica_test`/`broadcast_prova` solo per sé, `team_invito` e
  `athlete_moved` solo sui propri, `immediate`/`voice_note` solo sui propri atleti, `garmin_registrato` solo servizio.
- **`send-reminders`**: `coach_notification` chiede `rpc('niente_ripiego_admin')` (`nienteRipiegoAdmin`,
  una chiamata; errore = il ripiego di prima) e, senza coach, **non** avvisa gli admin per un atleta libero,
  per lo staff non admin, per un membro di un centro di un titolare non admin (I-a, 10/12/2026; prima
  `atleta_libero`, che guardava solo il libero); un coach che
  notifica **di sé stesso** va solo ai suoi coach, mai agli admin (`senzaRipiegoAdmin`, I2); `immediate` e
  `voice_note` da un coach valgono solo per i suoi atleti (403 altrimenti); nuova azione **`collegato`**
  (l'atleta per sé, `coach_id` verificato in `coach_atleti`, una volta per coppia, solo a quel coach).
- **`mio-coach`** risponde `{ haCoach, nome }`; su guasto 500 `{ error }`, mai `haCoach:false`. ⚠️ Il client
  (Task 3) legge il contratto nuovo ma **tollera il vecchio `{ nome }`** (app/web già in giro).
- **`richiesta-staff`** (nuova): la mail a `SEGNALAZIONI_DESTINATARIO` quando un coach/centro nuovo si
  iscrive. Legge staff/athletes/centri dal server; una volta sola per email, col segno in `notifications`
  agli admin («Nuova richiesta coach/centro», rotta `/settings`: serve anche da avviso nell'app). Mai per il demo.
- 🔴 **Ordine di pubblicazione** (lo fa il committente): migrazione → `mio-coach` → `send-reminders` →
  `ai-workout`, `ricerca-coach`, `estrai-note` → `richiesta-staff`.

### Registrazione aperta — l'ambiente di prova e la lista d'uscita (09/12/2026)

- **Demo** (`npm run demo`): `src/demoRegistrazione.js` ha le funzioni della migrazione con gli stessi
  contratti (`iscrivimi_staff`, `codice_invito_coach`, `collega_coach`, `abilita_coach`, `elenco_staff`
  con `abilitato_il`/`iscritto_il`); `mio-coach` risponde `{ haCoach, nome }`, `richiesta-staff`
  `{ inviata: false }`. Semi (versione 38: dal 10/12/2026 `demo@fleofit.it` coach e `admin@pushfit.it`
  admin; l'atleta libera **compare** nelle liste della sessione admin e legge i «tutti» degli admin; il
  coach nuovo no, è un coach): interruttore `registrazione_aperta` acceso, un coach NON
  abilitato (`coach.nuovo@fleofit.it`, codice `NUOVO001`; il coach dei semi ha `COACH001`: i codici della demo sono da 8 caratteri, quanti ne prendono le caselle del foglio; con `DEMO_ATLETA=at-libero` la sessione è Lia, un'atleta vera (email `lia@esempio.invalid`, fuori da `staff`: niente «sei staff»); a Sara, già seguita, `NUOVO001` chiede «Tieni / Passa»; qualsiasi altro codice di 8 caratteri è non valido), un'atleta libera (`at-libero`, da vedere con
  `DEMO_ATLETA=at-libero npm run demo:atleta`, metadato `iscrizione:'libera'`). Gli altri coach e admin
  dei semi hanno `abilitato_il` pieno. ⚠️ Niente RLS nella demo: serve a vedere i flussi.
  Test: `src/__tests__/demoRegistrazione.test.js`.
- ✅ **Lista d'uscita per il committente** (nell'ordine):
  0. ✅ **FATTO** (controllato il 18/12/2026 con una lettura: `admin@pushfit.it` admin, `demo@fleofit.it` coach in `staff`, Marco, Giulia e Luca Prova confermati e collegati al demo). Restano da controllare le note di revisione su App Store Connect (punto c).
     **Passo a sé, in qualunque momento** (anche prima o senza la migrazione, solo dati di `staff`,
     `athletes` e `coach_atleti`): il demo diventa coach e c'è l'admin nuovo.
     🔴 **OBBLIGATORIO prima del passo 5**: finché `tools/admin-pushfit.sql` non è eseguito il demo è
     ancora **admin** in `staff`, e con `registrazione_aperta` a `tutti` l'account del revisore Apple
     leggerebbe gli atleti di ogni coach e centro iscritto da solo (ri-revisione M-f). E `admin@pushfit.it`
     (passo a) va creato **prima** di pubblicare le Edge Function o spedire una build che lo porta in
     `ADMIN_EMAILS`: la riserva non deve nominare un indirizzo senza account.
     a. in Supabase → Authentication → Users → «Add user», «Auto Confirm User» acceso: `admin@pushfit.it`
        e i tre atleti `atleta1@pushfit.it`, `atleta2@pushfit.it`, `atleta3@pushfit.it` (password a scelta);
     b. `tools/admin-pushfit.sql` (admin@pushfit.it admin, demo@fleofit.it coach), poi
        `tools/atleti-demo.sql` (i tre atleti di prova collegati al demo; si può rieseguire);
     c. su App Store Connect, le **note di revisione**: il revisore entra con `demo@fleofit.it`, un
        **coach** con tre atleti di prova (non più un admin) — `app-store.md`.
     ⚠️ Le app già sugli Store hanno ancora il demo in `ADMIN_EMAILS`: conta solo quando `staff` non
     risponde (la riserva di `leggiRuolo`), o nelle app di prima del 16/10/2026 che decidono
     l'interfaccia da quell'elenco. Il database lo tratta da coach comunque (le policy leggono `staff`).
  1. ✅ **FATTO il 18/12/2026**: 3 liberi — uno eliminato (Silvio Berlusconi, prova) e Matteo Peschi e Giovanni Fois, che il committente conosce e che **restano senza coach** (deciso: i loro avvisi non andranno più agli admin).
     `tools/conta-atleti-liberi.sql` (sola lettura): atteso 0; se no, lo si dice al committente (gli
     avvisi di quegli atleti non arriveranno più agli admin);
  2. ✅ **GIÀ APPLICATA** (vedi in testa a «Registrazione aperta — la migrazione»); l'output della sezione 0 è stato salvato dal committente il 18/12/2026.
     **salvare** l'output della sezione 0 della migrazione (`pg_policies`, `storage.buckets`, ecc.),
     **poi** applicare `supabase/schema/registrazione_aperta_2026-12-09.sql` a mano (URL di produzione
     `riyqtcssllupakjtoehj` controllato, dopo il backup), **poi** `tools/verifica-registrazione.sql` e
     `tools/verifica-centro.sql`;
     ⚠️ **Prima di ogni SQL a mano** si controlla che l'URL del progetto Supabase sia quello di produzione
     `riyqtcssllupakjtoehj` (ce n'è un secondo). **Per tornare indietro**:
     `supabase/schema/registrazione_aperta_2026-12-09_indietro.sql`, che richiede l'output salvato della
     sezione 0. ⚠️ La policy «pdf_coach lettura» che l'indietro rimette (con `e_admin()`) è quella di
     prima **solo** se `pdf_coach` non era applicata o è stata applicata col file aggiornato il 10/12/2026;
     se era stata applicata prima, col vecchio `e_staff()`, l'indietro la lascia più stretta di com'era
     (innocuo: gli altri coach non leggono più la firma). Si vede nella lettura `pg_policies` della sezione 0
     (ri-revisione M-e);
  3. pubblicare le Edge Function nell'ordine: `mio-coach` → `send-reminders` → `ai-workout`,
     `ricerca-coach`, `estrai-note` → `richiesta-staff` (con il secret `RESEND_API_KEY`);
  4. 1.2.8 su App Store e Play Store; nelle note per la revisione: «registrazione aperta, IA dei coach
     nuovi soggetta ad abilitazione»; i controlli di §9 prima dell'archive;
     la 1.2.8 porta anche il CAPTCHA: la sua lista d'uscita è «Il CAPTCHA all'accesso — Cloudflare
     Turnstile» qui sopra (partono insieme);
  5. `registrazione_aperta` e `centro` a `tutti` in `funzioni_app` **solo** quando la migrazione e tutte le
     funzioni sono online, l'app è approvata **e il passo 0 è fatto** (`tools/admin-pushfit.sql` eseguito:
     `demo@fleofit.it` coach in `staff`, controllato con una lettura);
  6. `git push origin app:main` **solo su richiesta esplicita** del committente.
- ✅ **Revisione finale, correzioni del 10/12/2026** (una riga ciascuna):
  - App: `iscrivimi_staff`/`collega_coach` che rispondono «registrazione chiusa» → esito `chiusa`
    (`src/lib/iscrizione.js`): l'onboarding Coach/Centro resta sulla schermata col messaggio e «Atleta» entra
    come sempre; «Diventa coach» lo dice e toglie la riga; il foglio Collega coach lo dice e tiene il codice.
  - App: chi ha già il profilo aspetta l'interruttore **solo** con un codice in attesa, uno tenuto o senza
    ruolo (`src/lib/cancelloRegistrazione.js`, pigro): l'atleta di tutti i giorni non ha una lettura in più (M1).
  - Onboarding: `iscrizione:'libera'` anche se la richiesta da coach non parte (M5); la scelta
    Atleta/Coach/Centro non va all'atleta di un centro con il profilo senza ruolo (M6).
  - «Non ho un codice» (`FoglioAiuto`) con l'interruttore acceso: «Il codice è facoltativo» ed «Entra senza
    codice» (M2). La card della gara non dice «La data serve al coach» a chi non ce l'ha (M3); il testo del
    consenso resta: è una decisione del committente.
  - Home dell'iscritto libero: lo scheletro aspetta `mio-coach` al massimo 6 s (`ATTESA_MIO_COACH_MS`), poi «non so» (M9).
  - Impostazioni → Coach: il tocco dell'interruttore IA si libera anche se la chiamata lancia (T10-b);
    Collega coach: dopo «non valido» il fuoco torna sul campo (T11-b).
  - `tools/prova-registrazione/prova.sh` esce con 1 su `FALLITO` o su un errore (M12).
- ✅ **Ri-revisione finale, ultimo giro del 10/12/2026**: I-a e M-h (`niente_ripiego_admin`, sopra); M-c
  (`gia_staff` prima del cancello); M-b (`COACH_RISERVA` di `src/lib/ruoli.js`: se `staff` non risponde il
  demo è **coach**, non atleta); M-a (`tools/verifica-ipa.sh` cerca le cinque email di `ADMIN_EMAILS` e il
  demo a parte; `ruoli.test.js` tiene lo script allineato); M-d (spec §8 aggiornata); M-e e M-f (lista
  d'uscita, sopra). Resta al committente M-g: il consenso di un atleta di un centro senza coach personale
  dice «il tuo coach usa…», non «PUSHFIT usa…».
- Non verificato a mano in questa seduta (nessun browser): i flussi di iscrizione Coach, Centro, Atleta, il
  foglio di collegamento nei tre casi, la Home senza coach, l'IA bloccata e l'interruttore admin.
- ✅ **Anteprima come atleta = Home senza coach** (10/12/2026, richiesta del committente): lo staff in
  «Anteprima come atleta» non è seguito da nessuno, e vedeva «Il tuo coach ti segue da oggi». Ora in
  `Home.jsx` `inAnteprima` (da `inAnteprimaAtleta()`) vale come `senzaCoach`, senza chiedere `mio-coach`
  e senza scheletro. La card «Hai un coach?» c'è solo con `registrazione_aperta` accesa, come per l'atleta
  vero, e con `anteprima` il tocco mostra «Sei in anteprima» invece del foglio (`collega_coach` rifiuta lo
  staff). Test in `HomeSenzaCoach.test.jsx`, «anteprima come atleta».
  Nella stessa Home senza coach (anteprima e iscritto libero) **non c'è la card «Dal coach»**: nessuno lo
  segue. La bacheca `/messaggi` e le push dei messaggi «tutti» degli admin restano come prima.
- ✅ **Consenso per l'atleta di un centro e accordo dati di coach e centri** (10/12/2026, Task 14): il primo
  paragrafo del consenso ha quattro testi (`consensoDestinatari`, `testoConsenso.js`): coach, «PUSHFIT usa»,
  «il tuo centro e i suoi coach usano», «il tuo coach e il tuo centro usano». Il centro si sa senza rete:
  `viaCentro` (invito appena riscattato, stato di `ProtectedRoute`) o la cache `pushfit_tipo_atleta_<uid>`.
  Chi sceglie Coach o Centro nell'onboarding deve spuntare «accordo sul trattamento dei dati» (`SceltaProfilo`,
  link `URL_ACCORDO`): si salva in `user_metadata.accordo = { versione: VERSIONE_ACCORDO, il }`. Lo staff
  aggiunto dagli admin non lo vede. «Diventa coach» in Impostazioni non ha una casella sua: la riga esiste solo
  dopo una scelta Coach/Centro già passata dalla casella (l'`accordo` è nei metadati anche se la richiesta non è partita).

## Iscrizione guidata (10/12/2026)

La proposta «B+A» (copia `fleofit-app-prove-onboarding`), approvata dal committente, portata nell'app.

- **Perché** (decisioni del committente): **una domanda per schermata** invece della schermata unica
  «Completiamo il profilo!»; un **benvenuto prima del login** alla prima apertura dell'app; i **termini e
  condizioni per tutti**, atleti compresi — un atleta che si iscrive da solo è un nostro utente, non solo
  di un coach; l'**accordo sul trattamento dei dati solo per coach e centro**, che dei dati dei loro
  atleti sono titolari (noi responsabili, art. 28).
- **Il benvenuto** (`src/components/onboarding/Benvenuto.jsx`, pigro): logo grande, «Allenati con un piano,
  non a caso.», tre righe, «Hai un coach? Lo colleghi quando vuoi.», «Iniziamo» → `/login`. Quando lo dice
  `src/lib/benvenuto.js` (`mostraBenvenuto`), dal ramo «senza sessione» di `ProtectedRoute`, DOPO la landing:
  - **solo nell'app nativa**: sul sito quel ruolo lo fa la landing alla radice;
  - **solo sulla radice nuda** (`/`, niente `?` né `#`), **una volta per dispositivo**: segno
    `pushfit_benvenuto_visto` (CLAUDE.md §8);
  - **un deep link lo salta**: invito (`/invito/…`, `fleofit://invito/…` → `/login?invite=…`), ritorno
    OAuth o reset (token nell'hash, o già una sessione), referrer del Play Store — portano tutti fuori da `/`.
    **Decisione**: il deep link **non** scrive il segno; lo scrive invece `ProtectedRoute` appena c'è una
    sessione sul telefono (effetto su `utente.id`). Così chi entra da un link, e chi aveva già l'app prima
    di questa versione, non vede il benvenuto nemmeno dopo essere uscito; chi apre il link e poi chiude
    l'app senza entrare lo vedrà alla prossima apertura normale, ed è giusto: non ha ancora visto niente.
  - ⚠️ Limite noto: a freddo, se `appUrlOpen` arrivasse **dopo** la fine dell'apertura, il benvenuto
    lampeggerebbe un attimo prima che il link porti altrove. In pratica l'evento arriva mentre
    `getSession` è ancora in corso; non provato sul telefono.
  - **Ambiente di prova**: la demo ha sempre una sessione, quindi lì il benvenuto compare **prima del
    consenso o dell'iscrizione** finché manca il segno (ramo `import.meta.env.VITE_DEMO`, che il build di
    produzione toglie). `VITE_DEMO=1 VITE_DEMO_ATLETA=at-libero` (Lia, senza ruolo nei metadati) arriva
    così a benvenuto → consenso → iscrizione guidata. Per rivederlo: togliere `pushfit_benvenuto_visto`.
- **Le domande** (`IscrizioneGuidata.jsx`, logica pura in `src/lib/iscrizioneGuidata.js`): Chi sei? →
  nome del centro (Centro) → nome e cognome → data GG/MM/AAAA (tre caselle, niente calendario) → peso e
  altezza con «Salta» (solo atleta) → foto → «Termini e accordo sui dati» (Coach/Centro: le due caselle)
  → «Tutto pronto», il riepilogo con le righe da toccare (atleta: la casella dei termini sopra il bottone)
  → «Entra in PUSHFIT». La barra ha **sempre** 5 segmenti (4 per chi è invitato) qualunque ruolo
  (`segmentoDi`). Dal riepilogo si cambia ruolo tenendo tutto ciò che è scritto, e «Fatto» porta solo ai
  passi dove manca qualcosa (`prossimoDalRiepilogo`: da Atleta a Centro, il nome del centro e l'accordo).
  Chi arriva col codice di un coach o l'invito di un centro (`scegli` falso) salta «Chi sei?», come prima.
- **Il salvataggio non è cambiato**: `Iscrizione.jsx` è l'`Onboarding` di `App.jsx` spostato parola per
  parola (upsert prima di `updateUser`, `iscrivimi_staff`, `richiesta-staff`, «registered», `chiusa`…). In
  più: `termini: { versione: VERSIONE_TERMINI (=1), il }` nei metadati, **sempre** (`src/lib/consenso.js`),
  accanto ad `accordo` (solo Coach/Centro, invariato). Nessuna migrazione: sono metadati dell'utente.
- 🔴 **L'iscrizione sta in un portale su `document.body`** (`fixed inset-0 z-[90]`, sotto avvisi e
  apertura): il tasto indietro di Android tocca il bottone «Indietro» solo fuori da `#root`
  (`indietroAndroid.js`), e la freccia porta il testo «Indietro» nascosto (`sr-only`) perché lo trovi.
  Dentro `#root` faceva `history.back()` verso il login, e tornando `ProtectedRoute` si rimontava: dati persi.
  Sul primo passo (niente freccia) il tasto non fa niente.
- **Tolti**: la schermata unica, `SceltaProfilo.jsx` (le sue tre scelte sono in `IscrizioneGuidata`,
  `NOME_CENTRO_MAX` in `iscrizioneGuidata.js`). Nessun selettore di varianti, niente B/C né «Oggi».
- **Peso**: tutto pigro, `index` da 616,8 a **608,8 KB** (la schermata unica era nel chunk d'ingresso);
  `Iscrizione` 24,6 KB, `Benvenuto` 2,7 KB.
- **Test**: `IscrizioneGuidata.test.jsx` (era `OnboardingScelta.test.jsx`), `Benvenuto.test.jsx`,
  `lib/__tests__/benvenuto.test.js`, `lib/__tests__/iscrizioneGuidata.test.js`; `OnboardingCancello`,
  `CancelloCentro`, `CancelloRegistrazioneAperta` cercano la barra dei passi. Il percorso nei test sta in
  `src/test/percorsoIscrizione.js`. Ognuno visto fallire rompendo il codice una volta.
- Non provato sul telefono (niente simulatore in questa seduta): tastiera e salto del cursore nelle caselle
  della data, il tasto indietro di Android, il benvenuto alla prima apertura vera.

## Registrati: «Crea il tuo account» (10/12/2026)

La seconda metà della proposta approvata: la porta d'ingresso quando `registrazione_aperta` è accesa.
- **Dove**: `src/pages/Registrati.jsx`, rotta pubblica **`/registrati`**, pigra (10 KB, fuori da `index`).
  Interruttore spento → `<Navigate to="/login" />`: senza la registrazione aperta serve il codice, e lo
  chiede il login di sempre. Chi ha già una sessione va a `/` (consenso e iscrizione guidata li chiede
  `ProtectedRoute`, come per chi passa dal login).
- **Passi**: benvenuto (sul telefono la schermata dell'app, con sotto «Hai già un account? Accedi») →
  «Crea il tuo account» / «Bentornato», selettore **«Nuovo account» · «Ho già un account»** → dentro.
  `?passo=account` salta il benvenuto, `?modo=accedi` apre su «Ho già un account».
- **Zero salti di layout** fra i due modi: `Scambia` mette le due versioni nella STESSA cella di una
  griglia, l'altra resta `invisible` (e `aria-hidden`). Titolo, riga sotto e la riga sotto la password
  («Almeno 6 caratteri.» ↔ «Password dimenticata?») cambiano senza spostare niente.
- **Computer (≥1024px, `useSchermoLargo`)**: pagina divisa, a sinistra `PannelloBenvenuto` (lo stesso
  componente del benvenuto dell'app), a destra i passi in una colonna larga come il telefono. Sul
  telefono la pagina è quella dell'app, in un **portale** su `body` (tasto indietro di Android: la freccia
  «Indietro» riporta al benvenuto, come nell'iscrizione).
- 🔴 **Autenticazione: una sola, non una copia.** Le chiamate del login sono uscite in
  **`src/lib/accessoAzioni.js`** (`accediConApple`, `accediConGoogle`, `accediConEmail`, `creaAccount`,
  `mandaRecuperoPassword`, `nonConfermata`, `indirizzoRitorno`), e le usano **sia `Login.jsx` sia
  `Registrati.jsx`**: captcha (`conCaptcha`, con `<Verifica />` montato nel passo), email già registrata
  (utente senza identità → si passa ad «Accedi» e lo si dice), codice d'invito nel ritorno di Google e
  della mail — 🔴 **solo quello verificato in questa sessione** (il login lo segna in sessionStorage,
  `pushfit_invito_sessione`; `codiceDiQuestaSessione` di `codiceInvito.js`): uno rimasto sul dispositivo da
  un'altra volta `/registrati` lo toglie, come «Non ho un codice», o il cancello lo riscatterebbe di nascosto, ritorno OAuth (`login-callback` nell'app, origine sul sito).
  «Password dimenticata?» manda la stessa mail di reset del login: il link riapre il login sulla password
  nuova (`recuperoPassword.js`), lì non è cambiato niente. Dopo la mail di conferma il bottone diventa
  «Ho confermato, entra» (accede con la stessa password).
- **Apple solo su iPhone** (app nativa iOS), come nel login: sul sito servirebbero un Services ID e una
  chiave che il progetto non ha, su Android il plugin non c'è.
- **Nell'app**: «Iniziamo» del benvenuto della prima apertura porta a `/registrati?passo=account` se
  `statoFunzione('registrazione_aperta') === 'tutti'`, se no al `/login` di sempre (`ProtectedRoute`,
  stato `dopoBenvenuto`). L'interruttore si chiede già quando compare il benvenuto; se al tocco non ha
  ancora risposto, il bottone mostra i puntini (`attesa`) e dopo **3 secondi** si va al login. `/registrati` stesso rimanda al login se l'interruttore è spento: doppia guardia.
- **Cosa resta solo nel login**: il percorso col codice d'invito (passo 2, «Ho un codice invito»), il
  link `?invite=`, la password nuova del reset, «Non ho un codice». `/registrati` non li duplica: chi ha
  un codice da un link arriva comunque al login (o alla pagina ponte), e il codice salvato viaggia anche
  da `/registrati`.
- Test: `src/pages/__tests__/Registrati.test.jsx` (12: interruttore spento, benvenuto → account e segno,
  «Accedi», `?passo=account`, selettore nella stessa cella, signUp col codice + «Ho confermato, entra»,
  sessione subito, email già registrata, credenziali sbagliate/giuste, reset, Google col codice e niente
  Apple, sessione già aperta); `Benvenuto.test.jsx` (aperta → «Crea il tuo account», chiusa → `/login`);
  i 71 test del login invariati e verdi dopo il passaggio ad `accessoAzioni.js`. Ognuno visto fallire.
- Non provato su un telefono né su un browser vero: Google e Apple veri, captcha vero, la pagina divisa.


### Il profilo nuovo nasce da solo al passo 1 (14/12/2026)
- Accesa `registrazione_aperta` (14/12/2026, a mano dal committente, dopo il controllo che il demo non fosse admin),
  la prima prova sul telefono: email nuova → «Non riusciamo a farti entrare… puoi crearlo adesso, con o senza il
  codice», ma l'unica strada era «Ho un codice invito» → «Non ho un codice». Il committente: **niente bottone in più,
  deve capire da solo se l'account esiste** («il passaggio ho un codice / non ho un codice è troppo incasinato»).
- ✅ Con l'interruttore acceso, `entraConEmail`: se la password non apre (`non_riconosciuto`) e ha almeno 6
  caratteri, chiama `creaAccount` con la stessa email e password (codice solo se `invito` è verificato, mai quello
  rimasto sul dispositivo). `gia_registrata` → l'account c'era: riquadro «La password non è giusta.» con solo
  «Password dimenticata». `mail` → passo 2 «Controlla la tua mail» con «Ho confermato, entra». `dentro` → si entra.
  Password più corta: non si crea niente, il riquadro lo dice. Il codice del coach si usa dopo (`collega_coach`).
- ⚠️ Un errore di battitura nell'email crea un account a quell'indirizzo (non confermato): la schermata della mail
  mostra l'indirizzo, così ci si accorge. Rischio accettato, è l'unico modo senza una migrazione (Supabase non dice
  se un'email esiste, se non tentando `signUp`).
- Spento: come prima, percorso col codice. I test del percorso col codice (`LoginInvito`, `LoginCaptcha`,
  `LoginStatistiche`) girano a interruttore spento; quelli nuovi in `LoginSenzaCodice.test.jsx`.
- ⚠️ Nelle app già sugli Store (fino alla 1.2.8) resta il percorso vecchio: arriva con il prossimo aggiornamento.

## 9-tastiera-accesso. I campi sopra la tastiera (18/12/2026)

Segnalato dal committente: all'accesso la tastiera copriva i campi, e «Accedi» andava toccato due volte (il primo tocco chiudeva solo la tastiera).
- `useSopraLaTastiera` (`src/useTastiera.js`): il pezzo con il bottone sale sopra la tastiera quando lei arriva. Su iOS si riprova anche al `resize`, perché la webview si accorcia DOPO `keyboardDidShow`; su Android `scrollMarginBottom` e il padding del contenitore valgono quanto la tastiera copre (`useTastieraCheCopre`). La usano `CtaGialla` (Login) e il bottone di `Registrati`, che a tastiera aperta sta subito sotto i campi invece che in fondo (`mt-auto`).
- `tieniIlFuoco` (sul `mousedown` del bottone) e `chiudiTastiera` (nell'azione): un tocco solo preme il bottone e chiude la tastiera.
- Invio: sulla password entra; sull'email entra se la password c'è già, se no passa alla password (Login e Registrati).
- Test: `src/__tests__/useSopraLaTastiera.test.jsx`.
- 🔴 **26/12/2026, provato nel simulatore (iPhone 18 Pro, iOS 27.2): `tieniIlFuoco` da solo non bastava.** `App.jsx`
  chiude la tastiera al `touchstart` su tutto ciò che non è un campo, cioè PRIMA del `mousedown`: la webview si
  allungava sotto il dito e il clic cadeva su un altro elemento. Ora i bottoni che mandano avanti un modulo spargono
  `{...TIENI_TASTIERA}` (`src/useTastiera.js`: `mousedown` fermato più l'attributo `data-tieni-tastiera`, che
  quell'ascolto salta). Lo usano Login, `Registrati` e l'iscrizione guidata («Continua» e «Salta»: prima non avevano
  niente, e sulla data la tastiera numerica non ha Invio). Un bottone nuovo sotto un campo lo prende anche lui.
- La **data di nascita** dell'iscrizione (`CampoData`, tre caselle) apre da sola la tastiera con le sole cifre, e
  «12041990» scritto di fila riempie giorno, mese e anno: visto in localhost e nel simulatore.
  Test: `IscrizioneGuidata.test.jsx`, «a tastiera aperta basta un tocco».
- **Le stesse tre caselle in «Modifica profilo»** (26/12/2026, `EditAthleteModal` di `AthleteDetail.jsx`, vale anche per il
  coach che corregge un atleta): `<CampoData nelModulo />`, senza età né «almeno 14 anni». 🔴 Lì la data è facoltativa e vuota
  vuol dire «toglila»: una data a metà è `'x'`, non `''`, e `erroreDataNascita` (`profiloAtleta.js`) ferma il salvataggio.
  Una casella già piena si seleziona al tocco (`selezionaPiena`), se no una cifra in più traboccava in quella dopo.
  Test: `ModificaDataNascita.test.jsx`. Visto in localhost e nel simulatore, non su Android.
- ⚠️ Nelle prove col server di sviluppo una finestra che si chiude da sola può essere Vite che ricarica la pagina perché un
  altro lavoro sta salvando file: si riprova con `hmr: false` prima di cercare il difetto nell'app.

## 9-avviso-ia. «IA non ancora attiva» al coach non abilitato (18/12/2026)

Richiesta del committente: il coach iscritto da solo entra subito da coach (la riga `staff` la scrive `iscrivimi_staff`), ma l'IA resta spenta finché un admin non accende «IA abilitata» (`staff.abilitato_il`). Prima lo vedeva solo da un lucchetto.
- **Avviso all'avvio**: `AvvisoIaNonAbilitata` in `src/useIaAbilitata.jsx` (stesso chunk del foglio, pigro dalla Home, montato con `role === 'coach'`). Foglio `FoglioIaBloccata` con titolo «IA non ancora attiva» e `TESTO_AVVISO_IA` (testo riscritto il 18/12/2026: il primo, «Occhio: l'IA è disattivata…», il committente l'ha bocciato come goffo). Una volta per utente su questo dispositivo, segno `pushfit_avviso_ia_<uid>` scritto alla chiusura; con il coach abilitato non scrive niente.
- **Scritta sui punti IA**: card «Genera con IA» del builder → «Si attiva quando lo staff avrà verificato il tuo profilo»; tasto quadrato della scheda atleta → lucchetto + «Non attiva»; bottone desktop → «IA non ancora attiva»; voci del menu → «… con IA · non ancora attiva».
- **Demo**: `VITE_DEMO_RUOLO=coach-nuovo` entra come `coach.nuovo@fleofit.it` (configurazione `demo-coach-nuovo` di `.claude/launch.json`, porta 5223).
- Test: `useIaAbilitata.test.jsx` (avviso, visti fallire), `CreateWorkoutIaBloccata`, `AthleteDetailIaLucchetto`. Visto in localhost; non provato sul telefono.

## 9-uscita-pulita. All'uscita si cancellano le copie con i dati delle persone (20/12/2026)
- Controllo privacy: uscire, eliminare l'account o ritirare il consenso chiamava solo `signOut`, e sul dispositivo
  restavano le copie per lavorare senza rete — anche `pushfit_cache_all_aw_<id>`, con nomi, note, RPE e link ai
  vocali di tutti gli atleti assegnati a un workout.
- Ora `onAuthStateChange` in `App.jsx`, all'evento `SIGNED_OUT`, chiama `pulisciDatiPersonali` di
  `src/lib/pulisciUscita.js`: un posto solo per tutte le uscite. Toglie le chiavi di `PREFISSI_PERSONALI` (copie di
  workout e assegnazioni, nome, coach, ruolo, centri, visuale, regole del report) e, da sessionStorage,
  `pushfit_prepara_frase_*`. Restano le cose del dispositivo, le gare pubbliche, le bozze e la coda offline.
- 🔴 Una chiave nuova con dati di persone va aggiunta a `PREFISSI_PERSONALI`. Test: `pulisciUscita.test.js`.
