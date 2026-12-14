# Compleanno, avviso al coach e «Il tuo 2026» — design

Approvato dal committente il 14/12/2026 («Sì, aggiornamento prima di Natale, vai così»).

## Perché
Dare all'app un tono più umano (gli auguri firmati dal coach, il coach che si ricorda) e,
a Capodanno, un resoconto dell'anno da condividere come story: fa girare PUSHFIT.

## Le tre cose

### 1. Auguri di compleanno all'atleta
- Parte nel giro `morning` di `send-reminders` (cron delle 6 UTC, 7 in Italia), prima del
  promemoria normale. Nessun cron nuovo, nessuna migrazione.
- Chi: gli atleti con `athletes.birth_date` il cui giorno e mese sono oggi (fuso Europe/Rome,
  come `oggiRoma()`). Fuori i cancellati (`deleted_at`) e lo staff.
- Nati il 29/02: negli anni non bisestili festeggiano il 28/02.
- Testo: titolo «Buon compleanno, <nome>!», corpo «Oggi si festeggia. — <nome del coach>».
  Firma dal primo coach (`primoCoachDi` + `nomeDi` di `_shared/staff.ts`); senza coach o senza
  nome: «— PUSHFIT». Rotta `/`. Riga in `notifications` + push su tutti i dispositivi.
- Il promemoria del mattino parte comunque: sono due notifiche diverse.

### 2. Avviso al coach la sera prima
- Nel giro `evening` (21 in Italia). Per ogni atleta che compie gli anni **domani**, il suo
  coach (tutti i coach in `coach_atleti`) riceve: «Domani <Nome Cognome> compie N anni».
  Più atleti lo stesso giorno: **una** notifica, «Domani compiono gli anni: Marco, Giulia e Luca».
  Rotta: con un atleta solo `/athletes/<id>`, con più `/athletes`.
- Atleti senza coach: nessun avviso (coerente con `niente_ripiego_admin`).
- Età calcolata solo se l'anno di nascita è plausibile; se no il testo senza età.

### 3. «Il tuo 2026» (nell'app, esce con l'aggiornamento prima di Natale)
- Card in Home atleta dal 28/12 al 07/01, per l'anno appena chiuso (a gennaio l'anno prima).
- Solo con **almeno 5** allenamenti completati nell'anno; sotto, niente card.
- Contenuto (logica pura in `src/lib/`, coperta da test): allenamenti completati, ore
  (con `durataBlocco`/stimatore unico dove manca un tempo vero), km di corsa (solo se > 0),
  categoria più fatta, mese migliore, RPE medio con `rpeDichiarato` (solo se dichiarato).
  Nessuno zero mostrato, nessun numero inventato.
- Tocco: si apre la schermata del resoconto, con «Condividi» come story (stesso sistema
  di `StoriaUI`/`recapStoria`, `html-to-image` caricato in modo pigro).
- Push il 31/12 nel giro `morning`: «Il tuo 2026 con PUSHFIT è pronto», solo a chi ha i 5
  allenamenti, rotta `/?anno=2026`.
- La card si chiude con la X (chiave del dispositivo `pushfit_anno_visto_<uid>`).

## Card di compleanno in Home
Il giorno del compleanno la Home dell'atleta mostra una card di auguri (palette attuale,
niente librerie nuove), chiudibile. Solo client, legge `birth_date` già caricato.

## Approcci considerati
- **Giro esistente del mattino/sera (scelto)**: niente cron, niente migrazione, schema congelato rispettato.
- Cron nuovo dedicato: più pulito, ma è una scrittura su `cron.job` → serve un sì.
- Resoconto calcolato sul server e mandato in push: inutile, i dati li ha già l'app.

## Non-obiettivi
- Festività classiche (rimandate), compleanni dello staff, interruttore in `funzioni_app`.
- Un'opzione «non voglio gli auguri»: per ora no.

## Lasciato a chi costruisce
Disposizione grafica di card e schermata del resoconto (dentro il design system §6),
ordine dei passi, nomi dei file.
