# Piano IA (PUSHFIT coach-led + IA) — memoria

> Solo sul branch **`pushfit-ai`** (dal 27/11/2026). Spec: `docs/superpowers/specs/2026-11-27-pushfit-ai-design.md`. Piano: `docs/superpowers/plans/2026-11-27-pushfit-ai.md`.

## Cosa c'è (fase 0, 27/11/2026)
Solo logica pura e un banco di prova: **nessuna schermata, nessuna tabella, nessuna Edge Function pubblicata**. L'app di oggi non cambia.

| File | Cosa fa |
|---|---|
| `src/lib/pianoIA/questionario.js` | valida le 11 risposte, ferma sotto i 18 anni o con un sì alle domande di sicurezza, prepara il profilo **pseudonimizzato** per l'IA |
| `src/lib/pianoIA/programmi.js` | punteggio 0–100 (sedute 40, livello 30, settimane 30), soglia 60; allunga ripetendo le settimane di base, accorcia togliendo le prime (mai scarichi né le ultime 2). Gara passata = «senza gara» |
| `src/lib/pianoIA/regole.js` | progressione +10%, scarico ogni 4 settimane a −30%, gara più leggera della precedente, mai due dure di fila (domenica→lunedì compreso) |
| `src/lib/pianoIA/attrezzatura.js` · `validaSeduta.js` | il validatore: formato (le `prepara*IA` del builder), nomi del picker, durata ±15% con `durataStimataReale`, attrezzatura, esclusioni |
| `src/lib/pianoIA/differenze.js` | l'IA risponde con differenze (`sostituisci`, `numero`, `togli`); se la seduta non passa, resta quella del team |
| `src/lib/pianoIA/riassunto.js` | aderenza, scarto RPE (solo `rpeDichiarato`), carichi, «Come stai»; allarmi `come_stai_basso`, `due_saltate`, `rpe_alto`, `dolore` |
| `src/lib/pianoIA/costi.js` | prezzi e costo per utente al mese (spec §9) |
| `supabase/functions/_shared/pianoIA/richieste.ts` | le richieste a Claude (system uguale per tutti, in cache; JSON con schema), il modello per compito (`PIANO_IA_MODELLO_<COMPITO>`) |
| `tools/prova-piano-ia/` | 30 utenti e 4 programmi INVENTATI; `npx jiti tools/prova-piano-ia/prova.mjs --secco` è gratis |

## Trappole già trovate
- **Node da solo non esegue `src/lib`** (import senza estensione): il banco si lancia con `npx jiti`.
- **Lo schema delle differenze esiste due volte** (`differenze.js` e `richieste.ts`, che non può importare da `src`): un test controlla che coincidano.
- **Haiku 5.5 non ha il fallback lato server**, e il Batch rifiuta `fallbacks`: `richieste.ts` li mette solo su Sonnet/Opus fuori batch.
- Un For Time a time cap dura il suo time cap: la durata di una seduta Hyrox d'esempio si calcola, non si scrive a mano (`programmi.mjs`).

## Ancora da fare
- I giri veri del banco (costano, serve il sì sul budget), poi i numeri misurati nella spec §8–§10.
- Lo staging (Task 11) prima di qualunque tabella.

## Staging (fase 0-bis, dal 01/12/2026)
- Progetto Supabase `pushfit-staging`, ref **`wzjbdkbgjarajtgvomvs`**, piano gratuito (va in pausa dopo una settimana ferma).
- `.env.staging` (escluso da git, come `.env.*`): URL e chiave **publishable** (`sb_publishable_…`), verificata con un 200 su `/auth/v1/settings`.
- Lo schema si copia con `tools/staging/copia-schema.sh` (lo lancia il committente: chiede le due stringhe del *Session pooler*, password comprese, senza salvarle). Sulla produzione solo `pg_dump --schema-only --schema=public`; sullo staging una transazione sola. `--secco` fa solo dump e pulizia. Uscite in `tools/staging/out/` (esclusa da git).
- 🔴 Il trigger Garmin chiama `net.http_post` con l'URL della produzione scritto dentro: lo script lo sostituisce con lo staging e si ferma se ne resta traccia.
- Il dump non porta: i trigger su `auth.users` (lo script li elenca in `out/trigger-auth.txt`), i bucket e le policy di `storage`, i cron, i segreti del Vault.
- `pg_dump`/`psql` da `brew install libpq` (in `/opt/homebrew/opt/libpq/bin`, non nel PATH).
- ✅ **Schema copiato il 01/12/2026**: 31 tabelle, 60 policy, nessun trigger su `auth.users`; le tabelle rispondono 200 dalla REST con la chiave publishable. Il `pg_dump` 19 scrive `CREATE SCHEMA public` e i `GRANT … ON SCHEMA public`: lo script li toglie (lo staging li ha già). Si usa SEMPRE la stringa *Session pooler*: quella diretta (`db.<ref>.supabase.co`) è solo IPv6 e dalla rete del committente non si risolve.
- Dati inventati: `tools/staging/dati-inventati.sql`, caricato da `dati-inventati.sh` (solo staging; rilanciabile, cancella prima tutto ciò che è `@pushfit.test`). 14 utenti (`sistema@` admin, `coach1–3@`, `atleta01–10@pushfit.test`), id fissi `md5('pushfit-staging:'||email)`, una password per tutti generata in `tools/staging/out/password-utenti-finti.txt`. Ultime 4 settimane lun/mer/ven, e un caso per atleta per il riassunto: 02 Marco `rpe_alto`, 03 Sara `come_stai_basso`, 04 Luca `due_saltate`, 05 Elena `dolore`, 06 Davide nessuna seduta, 08 Paolo note senza RPE, 10 Matteo principiante.
- Il SQL si prova in locale prima di darlo al committente: Postgres 17 da Homebrew (serve `LC_ALL=en_US.UTF-8`, e senza socket Unix se la cartella ha un percorso lungo) con uno schema `auth`/`storage`/`vault`/`net` finto; il primo giro del 01/12 è passato così senza errori.
- L'app legge `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` (`src/supabaseClient.js`, tutte e due o nessuna); senza, il database vero. `npm run staging` = `vite --mode staging`, che carica `.env.staging`. Verificato il 01/12: build normale senza traccia dello staging, build `--mode staging` che punta allo staging (l'indirizzo vero resta nel bundle come riserva, ma non si usa). Su Vercel le due variabili stanno SOLO in Preview filtrata sul branch `pushfit-ai`: messe in Production, il sito per tutti parlerebbe con lo staging. Controllo pre-archivio in CLAUDE.md §9.
