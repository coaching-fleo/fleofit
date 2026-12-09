# Prepara workout con IA

> Progetto di sessione `docs/superpowers` / `.superpowers/sdd/2026-12-08-prepara-workout-ia/`.
> Nessuna migrazione: usa solo `workouts` e `athlete_workouts` (schema congelato, CLAUDE.md §0-bis).

## Perché esiste (08/12/2026)

Il coach descrive a parole uno o più allenamenti per un atleta, ciascuno col suo giorno
(«martedì un Hyrox, giovedì 1000 m SkiErg e una corsa facile, sabato palestra»), e li trova pronti
in anteprima da correggere e assegnare. Fino a oggi «Genera con IA» faceva un workout alla volta,
dentro il builder.

Anti-obiettivi (fallimento anche se «funziona»): l'IA inventa o cambia numeri e pesi detti dal
coach senza dirlo; un workout arriva all'atleta senza la conferma del coach; qualcosa che non si è
capito sparisce in silenzio.

## Stato

✅ Codice su `app` (commit da `2b80789` a «Prepara workout: ambiente di prova e memoria»).
⏳ **`ai-workout` col modo `piu`: NON pubblicata, aspetta il sì del committente.** Il deploy è
additivo (senza `modo: 'piu'` la funzione risponde come prima), ma finché non c'è, il foglio
riceve la funzione vecchia: una risposta **senza `modo: 'piu'`** vale come errore («L'IA non ha
risposto»), non come un workout (`FoglioPreparaWorkout.jsx`, in testa). Il foglio non va messo in
mano al coach (sito o Store) prima del deploy.

**Prima del deploy**, i controlli che qui non si sono potuti fare:
1. `deno check supabase/functions/ai-workout/index.ts` in un ambiente dove `npm:` si risolve
   (non sul Mac di sviluppo, dove non si risolve);
2. una prova vera della **riserva Groq** col prompt di `promptPiu` (circa 16.000 caratteri: ci sono
   le istruzioni di tutte le categorie): va verificato che stia nei limiti del modello e che la
   risposta passi da `piuDaTesto`;
3. **misurare il tempo di risposta con 7 workout** (il massimo, `MASSIMO_WORKOUT_PIU`), con Gemini e
   con la riserva Groq: le Edge Function hanno un limite di tempo, e una risposta lunga che lo
   supera arriva al foglio come «L'IA non ha risposto».
Poi `supabase functions deploy ai-workout`, una richiesta vera dal sito di preview e la versione
annotata qui.

### L'interruttore `prepara_workout` (09/12/2026)

La funzione si vede **solo con l'interruttore acceso** (`funzioni_app`, `src/lib/funzioniApp.js`):
la voce «Prepara workout con IA» del menu della scheda (`AthleteDetail.jsx`, `preparaAcceso`),
`?prepara=1`, e in «Chiedi all'IA» la schermata `prepara_workout` (dichiarazioni e istruzioni di
`dialogoRicerca.js` con `prepara`, l'esempio «Preparagli…» di `esempiAtleta`; e `apri`, che con
l'interruttore spento risponde «Schermata sconosciuta: prepara_workout» invece di portare a una scheda
senza foglio). Riga assente = spenta:
**oggi è spenta per tutti**, senza migrazione.
🔴 **Si accende solo DOPO il deploy di `ai-workout`** col modo `piu`: prima il foglio riceve la
funzione vecchia e risponde «non è ancora attiva sul server».
Come accenderla (SQL editor, progetto `riyqtcssllupakjtoehj`; la tabella la scrivono gli admin):
```sql
insert into public.funzioni_app (nome, stato) values ('prepara_workout', 'admin')
  on conflict (nome) do update set stato = excluded.stato, aggiornato_at = now();
```
`admin` per provarla (la vedono solo gli admin), poi `'tutti'`. Vale dal **prossimo avvio** dell'app
(lo stato si legge una volta per avvio). Nell'ambiente di prova è accesa (`demoSemi.js`, semi 36).

## Come funziona

1. **Scheda atleta → menu ⋯ → «Prepara workout con IA»** (solo staff, non sul proprio profilo), o
   dalla ricerca «Chiedi all'IA» (`apri { schermata: 'prepara_workout' }` → `?prepara=1`,
   `ricerca.md` 9-prepara-dall-ia).
2. Il coach scrive o detta la frase (`useDettatura` + `trascrizioneCoach.js`, la stessa
   trascrizione della ricerca) e preme «Prepara».
3. `FoglioPreparaWorkout` chiama `ai-workout` con `{ modo: 'piu', prompt, oggi }`.
4. `vociDaRisposta` (`src/lib/preparaWorkout.js`) trasforma la risposta in voci della bozza,
   con gli stessi `prepara` di «Genera con IA» (`iaCategorie.js`) e intensità di partenza.
   Il giorno **nominato dal coach** vince su quello scelto dall'IA («Data corretta: …»), con la
   regola del 09/12/2026: si raccolgono TUTTI i giorni nominati nella `frase` della voce; la data
   dell'IA si tiene se è «oggi»/«domani»/«dopodomani» nominati, o se cade in uno dei giorni della
   settimana nominati dalla sua **prossima** volta in poi (oggi escluso). Altrimenti va sul primo
   giorno nominato. Così «martedì e giovedì corsa facile» tiene due voci in due giorni e «martedì 22
   dicembre» tiene il 22, ma «martedì» detto di martedì non è mai oggi.
   Senza `titolo` dell'IA il nome è quello che darebbe il builder (`scegliNome(candidatiNome(…))`,
   `nomeCasuale.js`); Custom resta senza nome. Il `contenuto` si accetta nudo (array, o `{ testo }`
   / stringa per Custom) o avvolto nella chiave della categoria (`{ "steps": [...] }`).
   Scarta con motivo categorie non preparabili, contenuto vuoto, data passata o oltre 12 settimane.
5. Anteprima: una riga per workout col suo giorno (si può cambiare), il **titolo che verrà salvato**
   (il nome col codice, o per un Custom senza nome «Allenamento libero · giorno», calcolato al
   disegno), le «aggiunte» dell'IA, il
   marcatore **«✨ tutto dall'IA»** quando il coach ha detto solo giorno e categoria (`tuttoDallIA`),
   e **«Non ritrovo nel workout: …»** per numeri con unità ed esercizi dichiarati che nel
   contenuto non ci sono (`controlloFrase.js`, `mancantiNelWorkout`). ⚠️ Questo avviso si
   **ricalcola a ogni disegno** dalla `frase` e dal workout della voce, non si salva nella bozza:
   dopo «Ritocca» guarda il workout corretto (fino al 09/12/2026 restava quello di prima).
   «Ritocca» apre il builder
   sulla voce (un nome GENERATO dal contenuto non va nel campo: resta finché i blocchi lo
   giustificano e si rifà se cambiano, come in modifica — `statoDaVoce` in `CreateWorkout.jsx`) e riporta al foglio (come Duplica, `bozzaWorkout.js` è parallelo a `bozzaSettimana.js`).
   Una bozza con tutte le voci tolte, riaprendo, riparte dalla frase.
6. «Assegna N workout» scrive con `assegnaSettimana` (condiviso con Duplica, deposito
   `DEPOSITO_WORKOUT`). Dopo l'assegnazione la bozza si cancella.
7. I giorni già occupati si contano con `occupatiPerData`: **gli eventi (gare) non contano, le
   lezioni del Centro sì** (sono un allenamento quel giorno).

## Il contratto `piu` di `ai-workout`

Richiesta: `{ modo: 'piu', prompt: <frase, max 4000 caratteri>, oggi: 'yyyy-MM-dd' }`.

Risposta: `{ modo: 'piu', workout: [...], nonCapito: string[], troncati: number }`, con al massimo
7 workout (`MASSIMO_WORKOUT_PIU`, il resto in `troncati`). Ogni workout:
`{ data, categoria, titolo, frase, contenuto, aggiunte: string[], giornoDaIA: boolean }`.
- `categoria`: una chiave di `CATEGORIE_IA` (`regole.ts`): Hyrox, Running, Gym, Custom, e quelle
  che verranno da sole (regola 5-bis).
- `contenuto`: la forma della chiave della categoria (`blocks`, `steps`, `gym`; per Custom
  `{ testo }` o una stringa). Il prompt dice che le istruzioni di formato delle categorie valgono
  solo per `contenuto`; il client accetta anche l'array avvolto nella sua chiave.
- Le voci di `workout` che non sono oggetti non spariscono: `piuDaTesto` le conta in `nonCapito`
  («N workout illeggibili»), che il foglio mostra come «Non ho capito: …».
- Senza giorno detto dal coach, il prompt chiede date dal giorno dopo oggi, su giorni diversi.
- `frase`: il pezzo di richiesta da cui nasce il workout (serve a `tuttoDallIA` e al controllo).
- Funzioni: `promptPiu`, `piuDaTesto`, `richiestaPiuGroq` in `supabase/functions/ai-workout/regole.ts`
  (test: `src/lib/__tests__/iaPiu.test.js`).

## Chiavi sul dispositivo

- `pushfit_bozza_workout_<athleteId>` (localStorage, `bozzaWorkout.js`): la bozza
  `{ frase, creata, voci, avvisi, scartate }`, finché il coach non assegna o annulla. Separata da
  `pushfit_bozza_settimana_<athleteId>`. Le voci non portano più `mancanti` (09/12/2026); in una
  bozza di prima il campo c'è ancora, e nessuno lo legge.
- `pushfit_prepara_frase_<athleteId>` (**sessionStorage**, `ricercaCoach.js`): la frase che
  «Chiedi all'IA» passa al foglio; la legge e la toglie la **scheda** (`AthleteDetail.jsx`, insieme
  al parametro `?prepara=1`), che la dà al foglio come `fraseIniziale`.

## Quale IA risponde: `_shared/iaJson.ts`

`chiediJson` è il punto unico per i modi **nuovi**: Gemini 2.5 Flash per primo, e se è senza quota o
sovraccarico la riserva Groq. Per passare a Claude basta cambiare lì.
⚠️ Onestamente: il modo `mosse` (Duplica), il ramo per categoria e la trascrizione audio hanno
**ancora la propria catena** in `ai-workout/index.ts`; portarle in `iaJson.ts` è un lavoro a parte,
e per passare davvero a Claude vanno cambiate anche quelle.
🔒 **Gemini per primo, rischio privacy accettato dal committente:** la frase del coach (giorni,
esercizi, pesi, qualche volta il nome dell'atleta) va a Gemini gratuito, che può usare i dati.
Non ci sono note degli atleti nel prompt (a differenza di `estrai-note`, solo Groq). Gemini gratuito
= 20 richieste al giorno, condivise con le altre funzioni sulla stessa chiave.

## Ambiente di prova

`npm run demo`: `src/demoPrepara.js` (`rispostaPiuFinta`) risponde al modo `piu` con tre workout —
una Corsa con «aggiunte» (martedì), un Hyrox dettagliato (giovedì) la cui frase chiede 6 kg che il
contenuto non ha («Non ritrovo nel workout: 6 kg»), una Gym con la frase «sabato palestra»
(«✨ tutto dall'IA») — più un `nonCapito`. Le date partono da oggi, mai fisse.
Test: `src/__tests__/demoPrepara.test.js`.

## Limiti noti

- **Numeri scritti a parole** («mille metri», «sei chili») non si controllano: `controlloFrase.js`
  vede solo cifre con unità.
- **«Martedì prossimo»**: si tiene il martedì scelto dall'IA, purché non sia prima del martedì più
  vicino (oggi escluso). Il controllo guarda solo il giorno della settimana: «mercoledì 22 dicembre»
  (il 22 è un martedì) finisce sul mercoledì più vicino, con l'avviso.
- Con più giorni nella stessa `frase` («martedì e giovedì») il controllo non sa quale voce va con
  quale giorno: due voci messe dall'IA tutte e due di giovedì restano così. Non è più in silenzio:
  ogni voce dice «Stesso giorno di un altro workout della bozza» (o «di altri N»), accanto a «Già N
  workout quel giorno» che conta quelli già assegnati (09/12/2026).
- **Due soglie di 12 settimane**, non una: `vociDaRisposta` scarta oltre oggi + 12 settimane, mentre
  il calendario dell'anteprima (`limitiData`) arriva alla domenica della dodicesima settimana dopo il
  lunedì di questa, qualche giorno in più. Voluto: il coach a mano può spostare un po' più in là.
- **Pagina aperta da un link** (prima voce della cronologia, `location.key === 'default'`): al ritorno
  da «Ritocca» il foglio non si riapre da solo; la bozza resta, e si riapre dal menu.
- **«Lungo» e «medio»** (e gli altri aggettivi d'intensità) sono contati come parole d'intensità, non
  come contenuto: «martedì una corsa lunga» è «tutto dall'IA», anche se il coach ha detto che è lunga.
- Gemini con candidati bloccati e `candidates[0].content` mancante: stesso difetto noto di Duplica
  (`duplica-settimana.md`, «Lasciato aperto»).
