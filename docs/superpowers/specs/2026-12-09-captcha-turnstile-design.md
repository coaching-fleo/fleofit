# CAPTCHA all'accesso (Cloudflare Turnstile) — design

> 09/12/2026 · Stato: **approvata dal committente il 09/12/2026** · Voce del BACKLOG «Captcha sul login (Cloudflare Turnstile)»

## Perché

Al lancio la registrazione sarà **aperta, senza codice invito**, sia per gli atleti sia per i
coach. Senza un freno un bot può creare account a raffica: righe finte nel database, mail di
conferma che bruciano il limite di Resend (30 l'ora) e, quando i coach si iscriveranno da soli,
accesso all'IA. Il CAPTCHA di Supabase Auth con Cloudflare Turnstile è il freno all'ingresso:
gratuito, quasi invisibile per le persone, nessuna migrazione.

Va fatto **adesso** per via dei tempi. Quando il CAPTCHA è acceso nel pannello, Supabase
rifiuta ogni chiamata senza token, e le app già sugli Store non ne mandano. Quindi prima il codice
deve uscire in una release (1.2.8), poi gli utenti devono aggiornare, e solo dopo si accende.

## Obiettivi

- L'app (web, iOS, Android) manda un `captchaToken` valido in tutte le chiamate che Supabase
  protegge: registrazione, accesso con password, «Password dimenticata», più la verifica della
  password attuale quando la si cambia.
- Finché la protezione è spenta nel pannello, non cambia niente per chi usa l'app.
- Una persona vera non deve quasi accorgersene.

## Fuori da questo lavoro

- Il limite d'uso dell'IA per utente: progetto a parte, con una tabella e una migrazione.
- La registrazione senza codice invito: progetto a parte.
- Accendere la protezione nel pannello: lo farà il committente, dopo l'adozione della 1.2.8.

## Cosa sarebbe un fallimento anche se «funziona»

- Qualcuno non riesce più a entrare perché il widget non si carica, e non capisce perché.
- Un riquadro di verifica visibile, o un salto fuori dall'app, a ogni accesso.
- Il login rotto sulle app vecchie perché la protezione è stata accesa troppo presto.

## Il vincolo che decide tutto

Turnstile accetta solo **domini veri** (`pushfit.it`). Nell'app la pagina gira su
`capacitor://localhost` (iOS) e `https://localhost` (Android), che Turnstile non accetta. La
guida di Cloudflare per le app dice di caricare il widget da una pagina sul proprio dominio.

## Approcci considerati

| | Come | Pro | Contro |
|---|---|---|---|
| **A — scelto** | Una paginetta `https://pushfit.it/verifica` con il solo widget, mostrata in un **iframe** dentro il login; il token torna all'app con `postMessage` | Invisibile, resta tutto dentro l'app, un solo percorso per web, iOS e Android | La documentazione non dice se Turnstile controlla il dominio dell'iframe o quello della pagina che lo contiene: **va provato sul telefono prima di costruire** |
| B — riserva | La stessa pagina aperta nel browser interno (`@capacitor/browser`), ritorno con un link `pushfit://` | Funziona di sicuro | Un salto fuori dall'app a ogni accesso; c'è chi resta bloccato a metà |
| C — scartato | Dare all'app un dominio vero (`server.hostname` di Capacitor) | Il widget girerebbe direttamente nella pagina | Cambia l'origine: all'aggiornamento ogni utente perde la sessione e **tutto** il localStorage |

Il committente ha scelto **A** (09/12/2026), partendo dalla prova sul telefono.

## Come funziona (A)

1. **`public/verifica.html`**, pubblicata su `pushfit.it/verifica` (rewrite in `vercel.json`,
   come `/privacy`). Carica `challenges.cloudflare.com/turnstile/v0/api.js`, mostra il widget in
   modalità *managed* (di solito non chiede niente) e, quando ha il token, lo manda alla pagina
   madre con `postMessage`. Accetta un messaggio «dammi un token nuovo» per rifarlo dopo
   l'uso (ogni token si usa una volta sola e scade in 5 minuti).
2. **Header di sicurezza** su `/verifica`: `Content-Security-Policy: frame-ancestors` solo per
   `capacitor://localhost`, `https://localhost`, `https://pushfit.it`,
   `https://fleofit.vercel.app`. Così un altro sito non può incorporarla per farsi dare token.
3. **Nell'app**: un componente piccolo (es. `components/Verifica.jsx`) monta l'iframe nascosto
   nella schermata del login, ascolta i messaggi **solo** dall'origine `https://pushfit.it`, e
   tiene il token più recente. Una funzione in `src/lib/` (es. `captcha.js`, logica pura e
   testata) dice quale token passare e quando chiederne uno nuovo.
4. **Le quattro chiamate** passano `options: { captchaToken }`: `signUp`,
   `signInWithPassword` (le due di `Login.jsx` e quella di `Settings.jsx`),
   `resetPasswordForEmail`. Dopo ogni chiamata, riuscita o no, si chiede un token nuovo.
5. **Se il widget non risponde** (rete, Cloudflare giù): la chiamata parte lo stesso senza token.
   Con la protezione spenta va tutto bene. Con la protezione accesa Supabase rifiuta, e l'app mostra
   un messaggio chiaro («Non siamo riusciti a verificare che sei una persona. Controlla la
   connessione e riprova»), invece dell'errore inglese di Supabase.
6. **Se Cloudflare chiede un'interazione** (raro): l'iframe si mostra nella schermata, al posto
   del bottone, finché la persona non spunta la casella.
7. **Ambiente di prova** (`npm run demo`): niente iframe, niente token.

## Prova sul telefono, prima di costruire

Una pagina di prova minima e un iframe nel login, solo per rispondere a quattro domande:
1. Su iPhone (`capacitor://localhost`) l'iframe di `pushfit.it/verifica` carica il widget e
   restituisce un token?
2. Lo stesso su Android (`https://localhost`).
3. Quel token passato a Supabase viene accettato? (Si prova accendendo il CAPTCHA per pochi
   minuti, oppure con la verifica di Cloudflare `siteverify` da riga di comando.)
4. Con la protezione spenta, un `captchaToken` in più non dà fastidio a Supabase.

⚠️ La pagina di prova deve stare su `pushfit.it`, cioè su `main`: per pubblicarla serve un sì
esplicito del committente. La preview di `app` su Vercel è protetta da login e non va bene.
Se la prova fallisce si passa a **B**, e questo documento si aggiorna.

## Cosa serve dal committente

- Account Cloudflare (gratuito) e un widget Turnstile *managed* con i domini `pushfit.it` e
  `fleofit.vercel.app`. La **chiave pubblica** (site key) va nel codice. La **chiave segreta**
  la incolla lui in Supabase → Authentication → Attack Protection, **solo alla fine**.
- Il sì a pubblicare `verifica.html` su `main` per la prova.
- Le prove su iPhone e Android.

## Uscita

1. Prova sul telefono → codice → **1.2.8** sugli Store e sul sito.
2. Quando quasi tutti hanno aggiornato, alzare `minima` in `versione.json` a 1.2.8, così
   l'aggiornamento obbligatorio porta gli ultimi.
3. Solo allora: chiave segreta nel pannello e protezione accesa. Poi una prova di login, di
   registrazione e di «Password dimenticata» su tutte e tre le piattaforme.

## Lasciato a chi costruisce

- Nomi dei file e dei componenti, testi esatti dei messaggi.
- Da verificare: se Supabase protegge anche `signInWithIdToken` (Apple) e `signInWithOAuth`
  (Google). Se sì, anche quelle chiamate passano il token.
- Aggiungere `challenges.cloudflare.com` alla privacy policy fra i servizi usati (come Sentry).
- Aggiornare `docs/memoria/accesso.md` e la voce del BACKLOG.
