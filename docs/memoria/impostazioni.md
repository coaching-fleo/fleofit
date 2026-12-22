# Le Impostazioni

> Spostato da `CLAUDE.md` il 07/10/2026, **senza cambiare il testo**. I rimandi
> «§9-…» puntano a sezioni che ora stanno in altri file di questa cartella:
> si trovano con `grep -rn '^## 9-<nome>' docs/memoria`. L'indice è in `CLAUDE.md`.

## 9-duoetvicies. Il rework delle Impostazioni (01/09/2026)

Stesso progetto Claude Design degli altri otto schermi
(`4a238081-a3ee-4f59-ae34-100f29d55601`), artboard `Impostazioni.dc.html`,
opzione **1b**. Come per gli altri: **nessun campo di Supabase cambia forma**,
e nessun percorso di quelli che funzionavano è stato riscritto — permessi
push, BLE, export/import, cambio password sono gli stessi. Cambia il JSX,
cambia l'ordine, e per la prima volta la pagina dice con quale account sei
dentro.

### Il problema, in una riga
Cinque card dello stesso peso in un ordine che non è quello dell'uso: la prima
schermata era occupata dai **codici invito**, cioè la cosa che il coach fa una
volta al mese. Ogni voce — anche un semplice acceso/spento — era un bottone
alto 76px con titolo e sottotitolo, quindi niente si leggeva come più
importante di altro. E la pagina non diceva mai la cosa che una schermata
Impostazioni deve dire per prima: **chi sei, e cosa è attivo su questo
telefono**.

### Cosa c'è ora, nell'ordine in cui sta in pagina
1. **L'eroe: account e stato del dispositivo.** Nome, email, la pillola del
   ruolo, e sotto «Su questo iPhone» i due interruttori che valgono solo qui —
   notifiche e fascia cardio. È l'unica parte della pagina che contiene
   **informazione** e non destinazioni.
2. **Account**: modifica password e anteprima come atleta.
3. **Solo coach**: codici invito, esporta database, importa backup atleta.
4. **Ripristina database totale**, fuori dal gruppo e rosso.
5. **Strumenti sviluppo**, chiuso.
6. **Esci dall'account**, e il piede con versione e email.

### ⚠️ Le sette cose da sapere prima di rimetterci mano

1. 🔴 **Un interruttore è un interruttore, e ha `aria-checked`.** Prima il
   testo del bottone cambiava da «Abilita Notifiche» a «Disabilita Notifiche»
   per dire dov'era: un comando travestito da stato, che si legge al contrario
   la metà delle volte. Senza `role="switch"` + `aria-checked`, chi usa
   VoiceOver sente «Notifiche push, pulsante» e non ha modo di sapere se le
   notifiche arrivano — che è **tutta** l'informazione della riga.
2. 🔴 **Il banner giallo «Operazione in corso, attendere prego...» è
   sparito, e non è pulizia.** Lo stato di caricamento vive nella riga che
   l'ha causato (`operazione` è una stringa, non un booleano): con nove
   comandi in pagina, una rotella in cima costringe a ricordarsi cosa si è
   appena premuto. ⚠️ Il test che lo protegge deve **tenere aperta l'attesa a
   mano** — con il finto Supabase l'export finisce dentro la stessa
   `userEvent.click`, e un `waitFor` dopo il clic troverebbe la riga già
   tornata a riposo, cioè passerebbe anche rimettendo il banner (§9-sexies,
   ancora).
3. 🔴 **Il testo sul Garmin è quello di prima, parola per parola.** È l'unica
   spiegazione dell'app su come si collega un orologio, e riassumerlo
   butterebbe via proprio la parte che dice cosa fare — è la stessa lezione
   dell'avviso sul riscaldamento (§9-duodecies). Quello che cambia è che non
   lo si rilegga a ogni apertura: sta sotto «Come si collega». Esce solo
   l'emoji 💡, che DESIGN.md dichiara anti-riferimento.
4. 🔴 **I numeri delle righe non si inventano mai.** `riassuntoCodici` torna
   `null` finché i codici non sono arrivati — «0 attivi · 0 usati» durante il
   caricamento è un dato, ed è falso — e `riassuntoBackup` fa **sparire** un
   conteggio mancante invece di scriverlo `0`: «0 atleti · 0 workout» accanto
   a «Esporta database» si legge come «non c'è niente da salvare», che è il
   messaggio peggiore possibile sulla riga di un backup. Quinta comparsa della
   regola di `rpeAtteso` (§9-octies, §9-undecies, §9-terdecies,
   §9-unetvicies).
   ⚠️ E i due conteggi sono quelli **grezzi** delle tabelle, non quelli della
   rubrica: descrivono il **file**, non la squadra. La rubrica filtra
   `deleted_at` e l'account del coach; prendere il suo numero farebbe
   promettere all'export un contenuto che non ha.
5. 🔴 **«Ultimo export» è una memoria LOCALE, non un registro dei backup.**
   `fleofit_ultimo_export` dice «l'hai esportato da questo iPhone», che è
   l'unica cosa che si possa sapere senza una colonna nuova (regola 0-bis).
   Chi cambia telefono non vede la data, e la riga non gli promette niente di
   falso — ma se un giorno si vuole «esiste un backup del 28 ago», quello è
   un'altra affermazione e richiede il database.
6. **La versione arriva da `App.getInfo()` di Capacitor, e sul web non
   compare.** `package.json` dice `0.0.0` e il numero vero vive nel `pbxproj`,
   che Xcode incrementa **da solo** a ogni archive (§9-ter): una costante
   scritta a mano qui sarebbe la quarta copia di un numero destinato a essere
   sbagliato.
7. **La fascia cardio resta di chi si allena.** L'artboard la disegna anche
   nella vista coach, ma il gate `role === 'athlete' || isSimulatingAthlete`
   è quello di prima ed è rimasto: il coach non ha allenamenti propri (il suo
   account è escluso da chi si segue), e un interruttore che non serve a
   niente è comunque un interruttore da leggere. Cambiarlo è una decisione di
   prodotto, non di design.

### I codici invito: una riga, e un foglio
Erano una card con **due accordion dentro** — un pozzetto dentro un pozzetto,
contro la Regola dei Gradini. Ora la pagina porta solo il numero («3 attivi ·
11 usati») e la lista si apre in un bottom sheet, con `src/useBottomSheet.js`
come il menu della scheda.

⚠️ **Un foglio e non una rotta nuova**: l'artboard descrive una schermata
dedicata, ma il suo `dv-next` la dà fra i **prossimi** pezzi di design. Vale la
stessa scelta del pannello filtri dell'archivio (§9-sedecies) e del foglio del
giorno del calendario (§9-octodecies): si implementa ciò che è disegnato, non
ciò che è annunciato.

⚠️ **I codici si leggono all'apertura della PAGINA, non del foglio**: il numero
della riga deve esserci prima che qualcuno la tocchi, o la riga non dice niente
più di quanto dicesse la card. La lettura è una sola per apertura, e per
l'atleta **non parte affatto** — c'è un test che conta le query, perché la
guardia sul ruolo sta in due punti e verificarne uno solo lascia passare una
versione che scarica gli inviti sul telefono di chi non deve vederli
(§9-vicies, stessa lezione).

⚠️ **`riassuntoCodici` dice «Nessun codice generato» solo sulla tabella
VUOTA**, non quando attivi e usati sono entrambi zero: un codice spento che
nessuno ha riscattato esiste, non compare in nessuna delle due liste del
foglio, e invitare a generarne uno nuovo sarebbe l'unica frase della riga che
si può smentire aprendola.

### Il codice morto che il rework ha lasciato indietro, ed è stato rimosso
`InviteCodeManager` (in `Settings.jsx`) è sparito: la sua metà visiva è
`FoglioCodici` in `ImpostazioniUI.jsx`, la sua metà di dati è salita in
`Settings` — dove serviva comunque, per il numero della riga. Nella stessa
passata i due `JSON.parse(localStorage.getItem(...))` non c'erano già più, ma
la scrittura di `fleofit_ultimo_export` passa da un `try/catch` che **non**
fa fallire l'export: il file a quel punto è già stato scritto.

### 🔴 La cancellazione dell'account è salita qui (09/09/2026)

Linea guida **5.1.1(v)**: un'app che permette di creare un account deve offrire
la cancellazione **dentro l'app**, e Apple chiede che sia «easy to find».
Esisteva già, funzionava, e nessuno l'avrebbe trovata: stava dentro la modale
«Modifica profilo» della scheda atleta, cioè dietro un menu, dentro un foglio di
modifica, in fondo a un modulo. Ora è una `RigaPericolo` **sopra «Esci
dall'account»**, che è dove la si cerca.

⚠️ **Si mostra a TUTTI i ruoli, coach compreso.** Non è una svista: nasconderla a
chi è in `ADMIN_EMAILS` vorrebbe dire nasconderla a `demo@fleofit.it`, cioè
esattamente all'account con cui entra il revisore di Apple. C'è un test.

⚠️ **Nella scheda atleta è rimasto SOLO il coach che elimina un atleta**
(`proprioProfilo` in `EditAthleteModal`), che è un gesto diverso e ha il suo
cestino in «Eliminati di recente». Due porte per lo stesso gesto sarebbero state
peggio di una sola nascosta: la seconda smette di essere aggiornata (§9 punto 1).

🔴 **Il messaggio NON promette che riaccedendo si annulla, perché è falso.**
`ProtectedRoute` non filtra `deleted_at`: si rientra e la riga resta comunque
marcata, e dopo 7 giorni `delete_expired_athletes()` la elimina in cascata con
tutto lo storico (§4). L'unica via indietro è **Atleti → «Eliminati di recente»**,
che ce l'ha il coach — ed è quello che il testo dichiara. C'è un test che cade se
qualcuno ci rimette la promessa comoda.

### ⚠️ Cosa questa cancellazione NON fa ancora
Due limiti da conoscere prima di dire che è chiusa del tutto:
1. **La riga in `auth.users` sopravvive.** Dal client non si può togliere: serve
   `supabase.auth.admin.deleteUser`, quindi la service role key, quindi una Edge
   Function nuova. Non è bloccata dalla regola 0-bis (non è schema) ma è un
   deploy, e va fatta con la stessa cautela di `send-reminders` (§1.1). Finché
   non c'è, l'identità con cui si accedeva resta viva: chi ha cancellato il
   profilo e rientra con Apple o Google finisce sul passo del codice invito.
   ⚠️ E `delete_expired_athletes()` **non è nel repository** (§4), quindi non è
   verificabile da qui se tocchi anche `auth.users`: si legge con
   `select prosrc from pg_proc where proname = 'delete_expired_athletes';`
2. **Per un indirizzo in `ADMIN_EMAILS` non cancella davvero l'accesso.** Il
   ruolo coach viene dall'elenco hardcodato, non dal database (§9-ter): un admin
   che si cancella viene disconnesso, ma rientrando è ancora coach perché
   `ProtectedRoute` per lui salta del tutto il controllo sulla riga `athletes`.
   È una proprietà dell'elenco hardcodato, non di questo gesto.

### I file nuovi
`src/lib/rigaImpostazioni.js` (logica pura, 12 test) e
`src/components/ImpostazioniUI.jsx` (sola presentazione).
`src/pages/__tests__/Impostazioni.test.jsx` porta 17 test, tutti verificati per
mutazione.

---

## 9-segnalazioni. «Segnala un problema» (07-08/10/2026)

Gruppo **«Aiuto»** fra le righe del coach e «Elimina il mio account», per
**tutti** i ruoli: i problemi li trova soprattutto l'atleta. Apre
`FoglioSegnalazione`, una modale **a schermo intero** in tre passi: tipo →
domande a scelta rapida, descrizione, fino a 3 screenshot → riepilogo → invio.
I dati tecnici partono ma **non si mostrano** (committente, 08/10/2026). Specifica
e piano: `docs/superpowers/specs/2026-10-07-segnalazioni-design.md` e
`docs/superpowers/plans/2026-10-07-segnalazioni.md`.

### ⚠️ Le dieci cose da sapere prima di rimetterci mano

1. 🔴 **La mail la manda il SERVER, non il telefono.** Edge Function nuova
   `supabase/functions/segnalazione` → API di Resend. Il compositore di posta del
   telefono è stato scartato: su Android apre Gmail (si esce dall'app), richiede
   un account configurato e un secondo «Invia». Niente tabella, per la regola
   0-bis; niente riga in `notifications`, perché la policy `auth.uid() = user_id`
   non lascia scrivere a un atleta una riga del coach (ed è scritta bene).
2. 🔴 **È una funzione NUOVA apposta.** Una modalità in `send-reminders` avrebbe
   voluto dire ridistribuire la funzione condivisa con la web app in produzione.
   Questa la usa solo il foglio. Secret: `RESEND_API_KEY`; facoltativi
   `SEGNALAZIONI_MITTENTE` e `SEGNALAZIONI_DESTINATARIO`. Con il mittente
   predefinito `onboarding@resend.dev` Resend consegna **solo** all'indirizzo
   dell'account Resend: per un mittente `@federicoleo.it` serve verificare il dominio.
3. 🔴 **Chi scrive lo dice il server, con `auth.getUser(token)`.** Non la lettura
   dei claim del JWT (come `identificaChiamante` in `send-reminders`), che
   chiunque può fabbricare. Il nome e l'indirizzo stanno nel testo della mail
   (riga «Da:»), ma la mail **non ha `reply_to`**: alle segnalazioni non si
   risponde (committente, 08/10/2026). Un test su `messaggioResend` lo verifica.
4. **I limiti esistono due volte** (`src/lib/segnalazione.js` e `regole.ts`) e un
   test li confronta. `regole.ts` è puro (niente import Deno) apposta: così Vitest
   lo prova.
   🔴 **Limite di invio: 3 all'ora e 10 al giorno per utente** (committente,
   08/10/2026), salvato in `auth.users.app_metadata.segnalazioni_invii` — un
   campo che esiste già e che l'utente **non può scrivere** (solo il service
   role), quindi niente tabella e niente regola 0-bis violata. `auth.getUser`
   rilegge l'utente dal database, quindi il conteggio è quello di adesso anche
   con un JWT vecchio. Si conta solo l'invio **riuscito**; le altre chiavi degli
   `app_metadata` (`provider`, letto da `App.jsx`) si conservano. Sopra resta il
   `limitatore` in memoria, che ferma una raffica parallela sulla stessa istanza.
5. 🔴 **Su un non-2xx `supabase-js` non riempie `data`**: mette la Response in
   `error.context`. `inviaSegnalazione` legge il messaggio da lì, o «Troppe
   segnalazioni» (429) e gli errori di validazione non arriverebbero mai a chi
   scrive. Trovato scrivendo la funzione, dopo aver collegato il foglio.
6. 🔴 **Schermo intero, e si esce SOLO da «Annulla» (con conferma) o da «Chiudi»
   dopo l'invio** (committente, 08/10/2026; fino ad allora era un foglio dal basso
   con maniglia e velo). La conferma dice «Vuoi annullare la segnalazione?» con
   «No» / «Sì, annulla» — `CustomConfirm` ha preso per questo un `cancelLabel`
   facoltativo: un «Annulla» per dire «non annullare» sarebbe stato ambiguo — e
   confermando la bozza si butta. Il tasto indietro di Android cerca le parole nel
   **testo** dei bottoni, nell'ordine del DOM: per questo «Indietro» è scritto (non
   un'icona con `aria-label`) e sta prima di «Annulla», e la conferma vive in un
   portale **suo**, o il tasto troverebbe prima l'«Indietro» che sta sotto.
   La bozza (`fleofit_segnalazione_bozza`: tipo, risposte, descrizione, **non** le
   immagini) si cancella dopo un invio riuscito o un annullamento confermato.
7. 🔴 **Il foglio non nomina mai una persona e non promette risposte** (decisione del
   committente, 08/10/2026). Ringrazia e basta: «Grazie per il feedback». La riga
   dice «Un problema o un'idea per l'app». C'è un test che cerca «Federico» e
   «rispond» nel testo del foglio.
8. 🔴 **Niente link, codice o caratteri invisibili** (committente, 08/10/2026).
   `testoProibito` rifiuta indirizzi web ed email (anche i domini «nudi» con i
   suffissi più comuni), tag HTML (`<` + lettera: «<3» passa) e caratteri di
   controllo o di direzione (U+202E ecc.). Le tre regex sono **identiche** in
   `segnalazione.js` e `regole.ts`, e un test fa passare gli stessi casi da tutte
   e due — il 08/10 ha preso davvero una divergenza. Il telefono lo dice sotto la
   descrizione, in rosso; il server rifiuta comunque (descrizione **e** risposte).
   I dati tecnici non si rifiutano ma si **disinnescano** (`://` → `[:]//`,
   `www.` → `www[.]`, `@` → `[at]`): i client di posta fanno link anche del testo.
9. **Il ringraziamento si chiude da solo dopo 2,2 secondi** (`DURATA_GRAZIE`);
   «Chiudi» resta. Ogni uscita (tempo scaduto, «Chiudi», «Sì, annulla») passa da
   `esci`: la schermata **sfuma e scende di poco** (`.schermata-esce` in
   `src/index.css`, 280ms) e solo dopo si smonta; una volta sola, anche se tempo e
   tocco arrivano insieme. Con «riduci movimento» l'uscita è istantanea.
10. **Fra un passo e l'altro il contenuto scivola**: `passo-entra` andando avanti,
   `ritorno-entra` tornando indietro, le stesse classi del builder (già spente da
   «riduci movimento»). All'apertura niente: sale già tutta la schermata (`sheet-in`). Il
   contenitore ha `key={passo}`, quindi si rimonta e lo scorrimento torna in cima.

### I file nuovi
`src/lib/segnalazione.js` (18 test) · `src/lib/immagineRidotta.js` (3) ·
`src/components/FoglioSegnalazione.jsx` (13) · `src/pages/__tests__/Segnalazione.test.jsx` (6) ·
`supabase/functions/segnalazione/{index,regole}.ts` (`segnalazioneServer.test.js`, 14).
Ogni test nuovo è stato visto fallire rompendo apposta il codice che copre.

## 9-impostazioni-desktop. Le Impostazioni sul desktop (13/10/2026)

Solo coach su web ≥ 1024px. Con ruolo `admin` due colonne: a sinistra account, aiuto,
elimina ed esci; a destra «Solo coach» (codici invito, export, import, ripristino,
strumenti). Senza `admin` resta una colonna sola: la destra sarebbe vuota.
`TestataImpostazioni` senza `onIndietro` non disegna la freccia (c'è la barra laterale).
I pezzi (`pCarta`, `pCoach`…) sono scritti una volta: ⚠️ una sezione nuova va in ENTRAMBE
le disposizioni. Test: «Impostazioni — versione desktop» in `Impostazioni.test.jsx`.
- ⚠️ La colonna sinistra apre con l'etichetta «Profilo» (`EtichettaSezione`) sopra la carta
  dell'account: senza, la destra — che apre con «Solo coach» — partiva un'etichetta più in
  basso (segnalato dal committente). «Profilo» esiste solo sul desktop.

## 9-password-apple. La password per chi è entrato con Apple (13/10/2026)

Sign in with Apple c'è **solo sull'app iPhone** (`accesso.md`): chi si è registrato
così, sul sito non aveva un modo di entrare. Il foglio «Modifica password» chiedeva la
password attuale e la verificava con `signInWithPassword`, che per un account Apple
fallisce sempre — quindi non poteva nemmeno sceglierne una.

Ora `senzaPassword(user)` (`rigaImpostazioni.js`) guarda `app_metadata.providers`
(ripiego: `identities`): se `email` non c'è, la riga diventa **«Password per il sito»**
e il foglio non chiede la password attuale, mostra l'indirizzo di accesso con «Copia»
(con «Nascondi la mia email» è un `…@privaterelay.appleid.com` che nessuno ricorda) e
salva con `updateUser({ password })`. Da lì, sul web, si entra con email e password.
Vale anche per chi è entrato solo con Google.
- ⚠️ Dopo il salvataggio `providers` resta senza `email` (Supabase scrive la password
  sull'utente, non aggiunge un'identità): la riga resta «Password per il sito», ed è
  voluto, il foglio serve anche a cambiarla.
- ⚠️ Con «Secure password change» attivo su Supabase, una sessione più vecchia di 24 ore
  riceve `reauthentication_needed`, e il codice di conferma andrebbe all'indirizzo relay,
  che può non riceverlo. Il foglio dice di uscire, rientrare con Apple e riprovare.
- ⚠️ Non provato su un account Apple vero: i test usano un utente finto. La prima prova
  sul telefono è da fare (salvare, poi entrare dal sito con l'indirizzo mostrato).
Test: `senzaPassword` in `rigaImpostazioni.test.js`, «La password per chi è entrato con
Apple» in `Impostazioni.test.jsx`.

## 9-gestione-coach. La voce «Coach» (multi-coach, 16/10/2026)

⏳ **Dipende dalla migrazione `supabase/schema/multi_coach_2026-10-15.sql`, NON applicata.**
Solo `eAdmin(role)` vede «Coach» in «Solo coach» (insieme al backup); un coach no.
La riga apre `FoglioGestioneCoach` (`src/components/FoglioCoach.jsx`): lo staff con
ruolo e numero di atleti, il campo email con «Aggiungi coach», «Togli» con `CustomConfirm`.
- **L'elenco viene da `supabase.rpc('elenco_staff')`**, non da `from('staff')`: il client
  non legge `auth.users`, quindi da solo non saprebbe a che account (id, nome) corrisponde
  un'email. La funzione (security definer, righe solo se `e_admin()`) sta nella migrazione.
  Se la funzione non c'è ancora, il foglio dice «La gestione dei coach sarà disponibile dopo
  l'aggiornamento del database» e il resto della pagina non cambia.
- Le scritture sono in `src/lib/coachAtleti.js` (`aggiungiCoach`, `togliCoach`, `assegnaAtleta`,
  `normalizzaEmail`); la RLS le permette ai soli admin. `togliCoach` rifiuta («Ha ancora
  atleti») se `coach_atleti` ha righe per quell'id; il foglio lo blocca già dal conteggio.
- ⚠️ Un coach si aggiunge per email PRIMA che abbia l'account: senza `user_id` non ha
  conteggio e non compare nella scelta della scheda atleta.
Test: «La voce «Coach»» in `Impostazioni.test.jsx`, `coachAtleti.test.js`.

## «Un contenuto da togliere» (09/11/2026)

Settimo tipo di «Segnala un problema» (`contenuto`, icona `Flag`, prima di «Un'idea»): la segnalazione di
una foto, un audio o un testo illecito, offensivo o non proprio, che il **Digital Services Act** chiede di
rendere semplice. Due domande (*Che cosa?* · *Perché va tolto?*), niente «quanto spesso»; la descrizione
resta obbligatoria (almeno 10 caratteri) e il segnaposto chiede quale contenuto, di chi e dove. Il
sottotitolo della riga in Impostazioni ora la nomina, così si trova.

- 🔴 **Il tipo sta in due posti**: `TIPI` di `src/lib/segnalazione.js` e `TITOLI_TIPO` di
  `supabase/functions/segnalazione/regole.ts`. Finché la Edge Function non è ripubblicata, il server
  **rifiuta** il tipo nuovo e l'utente vede un errore.
  ✅ Ripubblicata il 09/11/2026 (versione 16 su Supabase). Non provata con un invio vero.
- Le segnalazioni restano **senza link** (regola dell'08/10): il contenuto si descrive a parole.
- Arrivano solo a `coaching@federicoleo.it` (mittente `onboarding@resend.dev`).
- Il codice fa solo arrivare la segnalazione: chi la legge, in quanto tempo, come si toglie il contenuto
  e come si avvisa chi l'ha caricato è una procedura del committente (e dell'avvocato).

## Il foglio «Coach» e la tastiera (11/11/2026)

Segnalato dal committente: nell'app, toccando «Nuovo coach» la tastiera copriva il campo.
Il `Foglio` condiviso di `FoglioCoach.jsx` non faceva niente per la tastiera. Ora fa come
`FoglioDaTesto`: su Android si solleva di `useTastieraCheCopre` (la webview lì non si
accorcia); su iOS, dove si accorcia da sé, riporta in vista il campo **e** il bottone
«Aggiungi coach» scrivendo `scrollTop` della lista a mano, ripetendo per ~1 s a tastiera
aperta (in Capacitor `resize` non arriva e la nuova altezza si assesta quando vuole).
Il campo ha `enterKeyHint="send"`: Invio manda il modulo. ⚠️ Non provato sul telefono.

## «Visualizza come atleta» non sopravvive all'uscita (18/11/2026)
Segnalazione del committente: sullo stesso telefono, admin con la spunta accesa → esce →
entra un atleta vero, e la spunta era ancora lì. Le Impostazioni leggono
`role === 'athlete'` + `adminRoleOverride` come «admin in anteprima» (`adminReale`,
`atletaVero`), quindi all'atleta mostravano le righe admin e nascondevano Garmin e consenso.
Ora `src/lib/anteprimaAtleta.js`: `chiudiAnteprimaSeNonAdmin` in `ProtectedRoute` (anche nel
ramo senza rete) e `chiudiAnteprima` dopo ogni `signOut` delle Impostazioni.

## «Anteprima come atleta» anche per i coach (09/12/2026)
Richiesta del committente: l'interruttore deve esserci per tutto lo staff, così anche un
coach vede l'app come la vede un atleta. In `App.jsx` l'override vale per `eStaff(ruoloDb)`
(anche nel ramo senza rete); `chiudiAnteprimaSeNonAdmin` è diventata
`chiudiAnteprimaSeNonStaff` (spegne la spunta a chi entra come atleta); in Settings
`adminReale` è diventato `staffReale`. Il coach in anteprima vede **i soli dati suoi**: lo
limita la RLS (la sua riga `athletes` e ciò che gli è assegnato), l'interruttore non sblocca
niente. ⚠️ Non provato sul telefono.

## La riga «Vista» di admin@pushfit.it (10/12/2026)
Richiesta del committente: dall'account `admin@pushfit.it` passare non solo all'atleta ma anche
al **titolare di un centro**, sul centro demo. Spec `docs/superpowers/specs/2026-12-10-vista-centro-admin-design.md`,
piano `docs/superpowers/plans/2026-12-10-vista-centro-admin.md`.
- Per **quell'email sola** (`haVisteAdmin`, `src/lib/vistaAdmin.js`) l'interruttore diventa `RigaVista`
  (`ImpostazioniUI`): **Coach · Atleta · Centro**, toggle segmentato. Tutti gli altri (admin e coach)
  tengono l'interruttore. Si decide dall'**email**, non da `role` (in anteprima è `'athlete'`).
- **Centro**: legge i centri (`leggiMieiCentri`), apre il demo se ne è titolare (`centroDaAprire`,
  nome `NOME_CENTRO_DEMO` = «PUSHFIT Demo Box»), se no il primo di cui è titolare; se non ne ha,
  chiede conferma e lo crea con `creaCentro` (RPC `centro_crea`). Poi scrive `pushfit_visuale_<uid>`
  e `pushfit_miei_centri_<uid>` e ricarica su `/`: la Home del centro compare subito.
- **Coach** scrive SEMPRE la visuale `coach`: in anteprima `centriMiei` è vuoto (ruolo athlete) e una
  visuale `centro` rimasta riaprirebbe il centro.
- Il Centro si guarda col ruolo vero (`funzioneVisibile(stato, 'admin')`), non con `useFunzione`:
  con l'interruttore a «admin» `useFunzione` direbbe spento proprio in anteprima. Spento → la voce
  Centro è disattivata e la riga lo dice.
- Test: `vistaAdmin.test.js`, «La vista di admin@pushfit.it» in `Impostazioni.test.jsx`.
  ⚠️ Nell'ambiente di prova la sessione è `coaching@federicoleo.it`: la riga lì non si vede.

## Promemoria notifiche — il foglio per chi non le ha (19/11/2026)

Fino ad allora le notifiche si accendevano **solo** dall'interruttore delle
Impostazioni: l'app non le chiedeva mai, e chi non ci andava restava senza per
sempre. Progetto: `docs/superpowers/specs/2026-11-19-promemoria-notifiche-design.md`.

- **Chi e quando.** `InvitoNotifiche`, montato una volta in `ProtectedRoute`,
  aspetta l'evento `pushfit:momento-notifiche` (`segnalaMomentoNotifiche` di
  `src/lib/permessoNotifiche.js`). Lo lanciano la Home dell'atleta quando ha un
  allenamento `pending` da oggi in poi (`haAllenamentiDaFare`) e le tre
  assegnazioni del coach (CreateWorkout, WorkoutDetail, AthleteDetail).
  `momentiNotifiche.test.js` fallisce se un'assegnazione nuova (`mode:
  'immediate'`) non segnala. CalendarioTeam no: è solo desktop, cioè web.
- **Cadenza** (`src/lib/promemoriaNotifiche.js`): dopo ogni «Non ora» 3, 7, 14,
  30, 60 giorni; al sesto non si chiede più. «Non chiedermelo più» dalla seconda
  volta. Al massimo una volta per apertura dell'app (flag del modulo). Se le
  notifiche risultano attive, il conteggio si azzera.
- **«Attiva».** Permesso mai chiesto → richiesta del sistema, e se concesso il
  token lo salva `rinfrescaTokenPush` (un solo posto che scrive
  `push_subscriptions`). Permesso già negato → «Apri Impostazioni», con il
  metodo `impostazioni` del plugin del **lettore QR** (c'è su iOS e Android); al
  ritorno nell'app (`appStateChange`) si ricontrolla. Un «no» del sistema conta
  come «Non ora».
- **Solo app nativa**: sul web `statoPermesso` dice `non-disponibile` e il foglio
  non compare. **Niente database**: lo stato è `pushfit_promemoria_notifiche`.
- ⚠️ L'interruttore delle Impostazioni, spento, toglie le righe di
  `push_subscriptions` ma lascia il permesso del telefono: per il promemoria
  quella persona ha le notifiche «attive» e non vede il foglio. È voluto: le ha
  spente lei.
- **Peso** (misurato il 19/11/2026): `index` da 635,98 a 639,12 KB (già sopra il
  `chunkSizeWarningLimit` di 620 **prima** di questo lavoro); `FoglioNotifiche`
  è pigro, 2,43 KB in un chunk suo.

## 9-notifica-di-prova (20/11/2026)

Solo admin, in «Strumenti sviluppo»: **«Notifica di prova»** manda una push vera **solo al
dispositivo da cui la si chiede**, dopo 5 secondi (il tempo di chiudere l'app o bloccare il
telefono e vederla come un atleta, icona e nome compresi).
- L'app legge il SUO token (`tokenDiQuestoDispositivo` di `src/lib/notificaTest.js`: FCM
  nell'app, endpoint Web Push nel browser) e chiama `send-reminders` con
  `mode: 'notifica_test'`. Il server (`send-reminders/notificaTest.ts`) cerca quella riga di
  `push_subscriptions` **fra quelle di chi chiede**: un token altrui non vale.
- Risponde subito, la push parte in sottofondo con `EdgeRuntime.waitUntil`. Non scrive in
  `notifications`; se Firebase la rifiuta, scrive lì «Notifica di prova non consegnata» col motivo.
- ✅ `send-reminders` pubblicata il 20/11/2026 con questo modo (è la stessa funzione del sito e dei promemoria: controllare che il `morning` del giorno dopo sia andato).

## Calendario del telefono (03/12/2026)

Richiesta del committente, sul modello di Runna: l'atleta accende **«Calendario del
telefono»** (dal 03/12/2026, scelta del committente, nel profilo: «App e dispositivi
connessi» → gruppo **Calendari**, che sul web non c'è; il primo giorno stava in
Impostazioni sotto Live Activity; solo atleta vero e solo app, `calendarioPossibile()`) e i
suoi workout compaiono nel calendario di iPhone o Android come **promemoria di tutta la
giornata**. Il workout si legge solo nell'app: l'evento ha titolo **«PUSHFIT - nome»**
(nome senza codice, **niente emoji**: scelta del committente dopo la prova su iPhone del
03/12/2026; all'inizio c'era l'emoji della categoria) e la nota «Apri PUSHFIT per
vederlo». Cambiare il titolo cambia la firma: gli eventi già scritti si aggiornano da
soli alla prossima apertura. ✅ Provato su iPhone dal committente il 03/12/2026. Design e piano:
`docs/superpowers/specs/2026-12-03-calendario-telefono-design.md`,
`docs/superpowers/plans/2026-12-03-calendario-telefono.md`.

- **Libreria**: `@ebarooni/capacitor-calendar` **8.12.1** (versione esatta: la 9 vuole
  Capacitor 9). Scelta del committente al posto di un plugin nostro.
- **Calendario dedicato «PUSHFIT»** giallo `#f1c517` (su Android un account locale):
  l'atleta lo nasconde con un tocco, e spegnere lo cancella tutto. Se l'atleta lo cancella
  a mano, la sincronizzazione lo ricrea e riscrive gli eventi.
- 🔴 **iOS chiede l'accesso COMPLETO** (`NSCalendarsFullAccessUsageDescription`), non quello
  di sola scrittura: con la sola scrittura iOS non lascia creare un calendario né ritrovare
  gli eventi per spostarli o cancellarli, e i workout spostati dal coach diventerebbero
  doppioni. Android: `READ_CALENDAR` + `WRITE_CALENDAR`.
- **Cosa entra**: gli `athlete_workouts` dell'atleta con `completed_date` da oggi in avanti,
  gare comprese. Il passato no.
- **Quando si aggiorna**: all'avvio, al ritorno in primo piano (`appStateChange`) e dopo un
  allenamento libero salvato in Home. Con l'app chiusa no: un workout spostato dal coach si
  sistema alla prossima apertura.
- **Come**: `calendarioTelefono.js` (puro) calcola gli eventi voluti e la differenza con la
  mappa salvata (`pushfit_calendario_<uid>`: workout → id evento + firma); `calendarioNativo.js`
  la applica senza mai lanciare; quello che fallisce resta fuori dalla mappa e si riprova.
- 🔒 **Il lucchetto** (`sincronizzaCalendario.js`): una sincronizzazione per utente alla
  volta, chi arriva intanto chiede un altro giro. Senza, avvio e ritorno in primo piano
  ravvicinati scrivevano ogni evento due volte.
- ⚠️ `sincronizzaCalendario.js` si carica **pigro** (`sincronizzaPigro`): porta il plugin, e
  il chunk `index` non deve crescere (CLAUDE.md §2). Misurato il 03/12: il plugin sta in un
  chunk suo da 5,4 KB.
- 🔴 **Fine evento = inizio** (revisione del 03/12): per la libreria la fine di un evento di
  tutta la giornata è INCLUSA. Con la mezzanotte dopo, ogni workout occupava due giorni.
- 🔴 **Spegnere passa da `spegniCalendario`**, nella stessa coda: segna spento, aspetta la
  sincronizzazione in corso (che controlla `vivo()` prima di ogni scrittura), poi cancella.
  Su iOS un evento scritto su un calendario già cancellato finisce nel calendario
  **personale**. Se il telefono rifiuta la cancellazione l'id resta, per ritrovarlo.
- Il permesso si legge con lo scope di **lettura**: su iOS 17 «Solo aggiunta di eventi»
  risponde «granted» alla scrittura. Con il permesso tolto, il tocco sulla riga lo
  richiede e **non spegne**.
- Su iPhone il calendario nasce **«Sul mio iPhone»** se c'è (in iCloud un iPad farebbe il
  suo e i workout comparirebbero due volte); se manca finisce in iCloud: limite noto.
  Un «PUSHFIT» locale già presente si riprende invece di farne un secondo.
- `modifyEvent` fallito: si ricrea l'evento solo se è «non trovato» (`EB-CLDR-0002`).
- Nessuna modifica al database. Arriva agli atleti solo con una versione nuova sugli Store.
- ⏳ Da provare sul telefono (committente): accendere e accettare il permesso; vedere gli
  eventi nel calendario «PUSHFIT»; dal coach spostare e cancellare un workout, riaprire
  l'app e controllare; negare il permesso dalle impostazioni del telefono e rileggere la
  riga; spegnere e controllare che il calendario sparisca. Su iPhone **e** Android.

## «Disattiva notifiche» (21/12/2026)

Quattro difetti, corretti insieme (review delle notifiche del 21/12):
- **Chiedeva «Sei sicuro?»** per una cosa che si riaccende dalla stessa riga: ora si spegne subito, con
  «Annulla» nell'avviso (`mostraAvviso({ onAnnulla })`, che riaccende).
- **Diceva «su questo telefono» ma cancellava tutti i telefoni** della persona (`auth = capacitor_ios`): ora
  `spegniNotificheTelefono` di `src/lib/pushToken.js` cancella solo la riga col token FCM di questo telefono. Se il
  token non si legge ripiega su tutti, e l'avviso dice «sui tuoi telefoni».
- **Toglieva il tocco sulle push**: `PushNotifications.removeAllListeners()` (anche nell'accensione) toglieva
  l'ascolto di App.jsx che apre la pagina giusta. 🔴 Mai più `removeAllListeners`: l'accensione tiene i suoi
  ascolti in `ascoltiAccensione` e toglie solo quelli.
- **Sul telefono lo spegnimento durava fino al riavvio**: l'interruttore guardava solo il permesso del sistema e
  `rinfrescaTokenPush` all'avvio rimetteva il token. Ora c'è il segno `pushfit_notifiche_spente_<uid>`: con il segno
  l'avvio non rimette il token e l'interruttore è spento; lo tolgono l'accensione da Impostazioni e
  `rinfrescaTokenPush(uid, { daUtente: true })` (foglio delle notifiche, permesso del sistema).
- Test: `notificheSpente.test.js`, `permessoNotifiche.test.js`.

## Notifiche per categoria (21/12/2026)

La scelta sta nei **metadati dell'account**, `user_metadata.notifiche = { promemoria, dal_coach, allenamenti }`, come
il consenso: **nessuna tabella né colonna nuova**, quindi niente migrazione. La scrive la persona (`updateUser`, solo
la sua), la legge il server con `auth.admin.getUserById`. Senza scelta, o con un valore strano: tutto acceso, riepilogo.
- **App**: `src/lib/preferenzeNotifiche.js`; in Impostazioni, sotto «Notifiche push» quando è accesa, l'intestazione
  «Su tutti i tuoi dispositivi» e: per l'atleta «Promemoria» e «Dal coach»; per lo staff (non in anteprima atleta)
  «Allenamenti degli atleti», La sera / Subito.
- **Server**: `send-reminders/preferenze.ts` (copia, un test confronta le due) e `conPreferenza` in `index.ts`.
  - `promemoria` spenti: mattina e sera saltati del tutto, nemmeno la riga nella campanella.
  - `dal_coach` spenti: niente push per assegnazioni (una o più), spostamenti, note vocali, messaggi a tutti; la riga
    nella campanella resta.
  - `allenamenti: 'subito'`: `coach_notification` completed/custom_workout manda la push a quei coach come prima del
    21/12, e il riepilogo della sera li salta.
  - Una lettura dell'Auth che fallisce = preferenze iniziali: un guasto non deve zittire le notifiche.
  - ⚠️ Il giro della sera e del mattino legge le preferenze di ogni dispositivo iscritto (a gruppi di 20): con molti
    utenti è la parte lenta. Oltre qualche migliaio conviene `listUsers` a pagine.
- Non toccati: compleanni, team, centro, challenge, «Nuovo atleta», avvisi dell'admin.
- Test: `preferenzeNotifiche.test.js`, `ImpostazioniCategorie.test.jsx`.

