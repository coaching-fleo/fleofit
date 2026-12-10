# Cookie e sito web — design breve (10/12/2026)

Approvato dal committente in sessione il 10/12/2026 («Sì, approvo»).

## Perché
Il committente vuole che pushfit.it rispetti GDPR e regole sui cookie. Molti coach useranno
PUSHFIT come web app dal browser, non solo dal telefono.

## Cosa si è verificato
- Il sito pubblicato non imposta cookie (nessun `Set-Cookie`), non carica Google Fonts,
  analytics, pixel o contenuti incorporati di terzi. Nel browser resta solo la memoria locale
  (sessione, preferenze, copia offline), più le notifiche push del browser se accettate.
- Sentry: errori senza dati personali. Turnstile: solo all'accesso/registrazione (sicurezza).
- L'informativa (`public/privacy-policy.html`) vale già per la versione web («insieme chiamate
  l'app») e Vercel e Turnstile sono già fra i fornitori.
- Linee guida cookie del Garante (10/06/2021): con soli strumenti tecnici (e statistiche
  anonime equiparate) **niente banner**, basta l'informativa.

## Decisione
- **Niente banner.** Il sito resta pulito: niente analytics che riconoscono il visitatore,
  pixel o contenuti di terzi (decisione del committente).
- Riscrivere la **sezione 14** (italiano) e «Cookies and tracking» (inglese) dicendo anche:
  cosa resta nel browser e come si cancella (uscire, cancellare i dati del sito); le notifiche
  push del browser; chi visita il sito senza account (solo registri tecnici di Vercel, nessun cookie).
- Aggiornare data di versione e meta `versione-policy`. `VERSIONE_CONSENSO` **non** cambia:
  ciò che l'atleta accetta è identico.
- Regola durevole in `docs/memoria/accesso.md`: chi aggiunge statistiche che riconoscono il
  visitatore, pixel, video/mappe incorporati o font caricati da terzi aggiunge **nello stesso
  lavoro** il banner con consenso preventivo e la sezione 14 aggiornata.

## Approcci considerati
1. **Solo testo dell'informativa (scelto):** corrisponde a ciò che il sito fa davvero.
2. Banner «di cortesia» senza nulla da accettare: inutile, e chiede un consenso che non serve.
3. Banner pronto ma spento: codice morto da mantenere; si fa quando servirà.

## Fuori
DPIA, registro dei trattamenti, backlog #62 (Gemini gratuito), mail dei cambi di policy.
Pubblicazione sul sito (`app:main`) solo su richiesta del committente.
