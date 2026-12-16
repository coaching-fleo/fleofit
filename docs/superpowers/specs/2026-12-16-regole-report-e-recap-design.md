# Regole del report decise dal coach, e Recap dall'orologio — disegno

16/12/2026 · approvato dal committente in sessione («Sì, approvo»).

## Perché

1. **Regole del report.** Le indicazioni in cima al report atleta («Come programmare la
   prossima») escono da soglie scritte nel codice, uguali per tutti (`proposteDi` in
   `src/lib/reportAtleta.js`, soglie in `src/lib/reportSettimanale.js`). Il committente vuole
   che **le decida il coach**: è lui che conosce i suoi atleti. Salvate **nel database**
   (scelto contro «sul dispositivo»), così valgono su ogni dispositivo del coach.
2. **Recap.** Nel report atleta, una vista che riassume cosa l'atleta ha fatto davvero, con i
   dati di Garmin o Apple Watch quando ci sono, scegliendo **settimana, giorni o allenamenti**.
   Prima proposta già nella copia `../fleofit-app-prove-recap` (porta 5221, voce `prove-recap`).

## Obiettivi
- Il coach cambia sette soglie e spegne le indicazioni che non vuole.
- Le stesse soglie valgono in **report atleta, report squadra e Analisi**: due schermate non
  devono dare due verdetti diversi sullo stesso atleta.
- Chi non tocca niente non vede nessuna differenza.

## Non obiettivi
- Regole diverse per singolo atleta (forse dopo).
- La previsione del builder (`src/lib/previsione.js`, stesse soglie): resta sui valori
  iniziali in questo giro, e lo si dice nel foglio. Da allineare in un secondo momento.
- Nessuna IA: restano regole.

## Anti-obiettivi
- Una riga mancante, una tabella non ancora applicata o la rete giù non devono mai rompere il
  report né mostrare «—» al posto delle indicazioni: si ripiega sui valori di oggi.
- Valori assurdi (es. soglia di sovraccarico 0,2×) non devono poter entrare: limiti sia
  nell'interfaccia sia nel database.

## Le regole

| Chiave (JS) | Colonna | Iniziale | Limiti, passo | Frase nel foglio |
|---|---|---|---|---|
| `acwrAlto` | `acwr_alto` | 1,5 | 1,1–2,5 · 0,1 | Ti dico di scaricare quando il carico supera **1,5×** la sua media |
| `acwrBasso` | `acwr_basso` | 0,8 | 0,5–0,95 · 0,05 | Ti dico che puoi caricare quando il carico è sotto **0,8×** |
| `aumentoMassimo` | `aumento_massimo` | 15 | 5–30 · 5 | Ma non ti propongo mai più di **+15%** di volume in una settimana |
| `aderenzaAlta` | `aderenza_alta` | 80 | 50–100 · 5 | …e solo se ha seguito almeno l'**80%** della settimana |
| `aderenzaBassa` | `aderenza_bassa` | 50 | 20–80 · 5 | Ti dico di assegnare meno sedute sotto il **50%** |
| `scartoRpe` | `scarto_rpe` | 1,5 | 0,5–3 · 0,5 | Conta uno scarto di RPE da **1,5** punti fra previsto e sentito |
| `giorniTrascurato` | `giorni_trascurato` | 21 | 7–56 · 7 | Un esercizio è trascurato dopo **21** giorni |

Vincoli fra due regole: `acwr_basso < acwr_alto`, `aderenza_bassa < aderenza_alta`.

**Indicazioni spegnibili** (`spente`, elenco di chiavi): `scarica`, `carica`, `piuLeggero`,
`piuDuro`, `meno`, `trascurati`, `rpe`. **Non** spegnibili: `fermo` e `vuota` (sono fatti, non
soglie) e `ripeti` (compare quando non scatta niente). Spegnere una chiave toglie anche il
verdetto corrispondente nel report squadra (`scarica` da carico → `scarica`, `piuLeggero` →
`scarica` da RPE, `meno` → `aderenza`, `carica`/`piuDuro` → `carica`).

## Database (trentunesima eccezione, da applicare a mano)

`supabase/schema/regole_coach_2026-12-16.sql` + `…_indietro.sql`. Additiva.

```
regole_coach (
  coach uuid primary key references auth.users on delete cascade default auth.uid(),
  acwr_alto numeric(3,2) not null default 1.5 check (between 1.1 and 2.5),
  acwr_basso numeric(3,2) not null default 0.8 check (between 0.5 and 0.95),
  aumento_massimo smallint not null default 15 check (between 5 and 30),
  aderenza_alta smallint not null default 80 check (between 50 and 100),
  aderenza_bassa smallint not null default 50 check (between 20 and 80),
  scarto_rpe numeric(2,1) not null default 1.5 check (between 0.5 and 3),
  giorni_trascurato smallint not null default 21 check (between 7 and 56),
  spente text[] not null default '{}' (solo chiavi ammesse),
  aggiornato_at timestamptz not null default now(),
  check (acwr_basso < acwr_alto), check (aderenza_bassa < aderenza_alta)
)
```
Una policy, come `modelli_blocco`: `coach = auth.uid() and e_staff()` in USING e WITH CHECK —
anche un admin vede solo la sua. Nel backup notturno (`regole_coach:coach`). `main` non la conosce.
Un admin che apre il report di un atleta seguito da un altro coach usa **le proprie** regole.

## Codice

- `src/lib/regoleReport.js` (nuovo, puro): `REGOLE_PREDEFINITE`, `LIMITI`, `SPEGNIBILI`,
  `normalizzaRegole(riga)` (riga del db → oggetto JS; valori fuori limite o mancanti → iniziali),
  `rigaDaRegole(regole)`, `attiva(regole, chiave)`.
- `src/lib/regoleReportDb.js`: `leggiRegole(supabase, uid)` (errore, riga assente, 42P01 →
  predefinite), `salvaRegole(supabase, uid, regole)` (upsert).
- `src/useRegoleReport.js`: legge una volta per apertura, tiene l'ultima risposta in
  `pushfit_regole_report_<uid>` per l'avvio senza rete.
- `verdettoAtleta(m, regole = REGOLE_PREDEFINITE)`, `reportSettimanale(…, { regole })`,
  `reportAtleta(…, { regole })`, `correzioneVolume(acwr, regole)`, `proposteDi({…, regole})`,
  `movimentiTrascurati(movimenti, regole.giorniTrascurato)`. Il parametro è facoltativo:
  tutti i test di oggi restano verdi senza toccarli. Le costanti esportate restano come
  valori iniziali.
- Analisi: la fascia ACWR usa `regole.acwrBasso`/`acwrAlto`.
- UI: `FoglioRegoleReport.jsx`, nello stile del modal dei feedback degli atleti (regola
  globale del committente). Bottone «Regole» nella card delle indicazioni del report atleta e
  nella testata del report squadra (telefono e desktop). **Non** in Impostazioni: il
  committente le vuole dentro la scheda report (16/12/2026). Ogni regola: frase + stepper con i limiti +
  interruttore dove spegnibile. In fondo «Ripristina i valori iniziali» e «Salva».
  Senza tabella (lettura 42P01) il foglio dice che le regole non si possono ancora salvare.
- Testi del report: le frasi che citano le soglie («Oltre il 15%…») usano i valori del coach.
- Demo: tabella in memoria con una riga per il coach della demo.

## Report nella Libreria

Richiesta del committente (16/12/2026): «Report» è una voce fissa della Libreria del coach,
dopo Modelli (`src/pages/Libreria.jsx`).

## Recap (già nella copia di prova)

`src/lib/recapOrologio.js` + `src/components/RecapOrologioUI.jsx`, sezione «Recap» del report
atleta. Selettore Settimana · Giorni · Allenamenti. Tempo vero dall'orologio, stimato con «≈»
dove manca; previsto contro fatto; corsa km e passo, FC media (pesata sulla durata) e max,
calorie, salita, RPE medio, ognuno «su N»; barre dei sette giorni; recupero (sonno, HRV, FC a
riposo) contro la media personale di 28 giorni; attività fuori programma incluse, saltate
escluse; fonte sempre visibile. Nessuna migrazione: legge `garmin_attivita`, `apple_attivita`,
`garmin_giornate`, `apple_giornate`. Restano da fare, quando si porta nell'app: test della
logica e documentazione in `docs/memoria/report.md`.

## Approcci considerati
- **Database** (scelto): vale su ogni dispositivo, richiede la migrazione.
- **Sul dispositivo**: niente migrazione, ma le regole si perdono cambiando telefono. Scartato
  dal committente.
- **Regole per atleta**: rimandato, la tabella si potrà estendere con una colonna `atleta`.

## Ordine
1. Tutto nella copia di prova (regole in memoria nella demo, Recap). Il committente guarda.
2. Poi nell'app: codice, test, SQL scritto; il committente applica lo SQL a mano.

## Lasciato al costruttore
Disposizione esatta del foglio, testi minori, come mostrare lo stato «salvato».
