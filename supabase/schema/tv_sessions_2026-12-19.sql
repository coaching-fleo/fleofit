-- ─────────────────────────────────────────────────────────────────────────────
-- tv_sessions — chiude il «🟡 buco» della policy globale (19/12/2026)
-- ─────────────────────────────────────────────────────────────────────────────
-- ⚠️ RESTRITTIVA, non additiva: cambia le policy di una tabella in produzione.
--    Lo schema è congelato (CLAUDE.md §0-bis): da applicare SOLO dopo un sì
--    esplicito del committente, a mano dal SQL editor.
--
-- PERCHÉ. Oggi tv_sessions ha un'unica policy «Permetti accesso globale»
--   (for all to public using(true) with check(true)). Risultato, verificato il
--   19/12/2026 con la sola chiave anon, SENZA login:
--     • si legge l'INTERA tabella (290 righe): tutti i codici TV a 4 cifre,
--       i workout_id e gli athlete_id (gli UUID degli utenti);
--     • si può SOVRASCRIVERE o CANCELLARE la riga di chiunque → dirottare un cast.
--
-- COSA NON DEVE CAMBIARE (requisito del committente, 19/12/2026):
--   «da QUALSIASI TV si deve sempre poter proiettare il workout». La TV gira
--   senza account (clientTV, anon). Quindi l'anon resta capace di:
--     • creare la propria riga (upsert di `code` + `updated_at`);
--     • leggere il `workout_id` del proprio codice (e ricevere il tempo reale);
--     • cancellare la propria riga quando si spegne.
--   Chi ASSEGNA il workout alla TV è SEMPRE il telefono loggato (WorkoutDetail,
--   client autenticato): è l'unico che scrive `workout_id` + `athlete_id`.
--
-- COSA CAMBIA:
--   1) l'anon non legge più la colonna `athlete_id` (grant per colonna): gli UUID
--      degli utenti non escono più. La TV legge solo `workout_id`, il telefono
--      che assegna è loggato e vede tutto.
--   2) l'anon può INSERIRE/AGGIORNARE una riga solo se `workout_id` e `athlete_id`
--      restano NULL: può prenotare il proprio codice vuoto, non piazzare un cast.
--   3) assegnare un workout (scrivere `workout_id`/`athlete_id`) è riservato agli
--      utenti autenticati.
--
-- LIMITE RESIDUO (onesto): la lettura per codice dell'anon serve alla TV e al
--   tempo reale, e la RLS non vede il filtro `.eq('code', …)`: quindi l'anon può
--   ancora elencare codici e workout_id (non gli athlete_id) e cancellare/toccare
--   la riga di un altro (disturbo, non furto di dati). Per chiudere ANCHE questo
--   tenendo la TV senza login servirebbe togliere l'accesso diretto all'anon e
--   passare da due funzioni security-definer — `tv_prenota()` e `tv_leggi(code)` —
--   più una modifica a TVDashboard.jsx: è un lavoro più grosso, vedi in fondo.

alter table public.tv_sessions enable row level security;

-- Via la vecchia policy unica.
drop policy if exists "Permetti accesso globale a tv_sessions" on public.tv_sessions;

-- 1) L'anon non vede più athlet_id. Il telefono loggato sì (gli serve).
revoke select on public.tv_sessions from anon;
grant  select (code, workout_id, updated_at) on public.tv_sessions to anon;
grant  select on public.tv_sessions to authenticated;

-- ── SELECT ──────────────────────────────────────────────────────────────────
-- La TV (anon) legge il workout in onda del proprio codice e riceve il tempo
-- reale. La RLS non può legare la riga al codice richiesto: resta using(true),
-- ma sulle sole colonne concesse sopra.
create policy "tv_sessions lettura anon" on public.tv_sessions
  as permissive for select to anon
  using (true);

create policy "tv_sessions lettura staff" on public.tv_sessions
  as permissive for select to authenticated
  using (true);

-- ── INSERT ──────────────────────────────────────────────────────────────────
-- La TV prenota il proprio codice VUOTO (upsert di `code` + `updated_at`).
-- Non può nascere una riga già collegata a un workout o a un atleta.
create policy "tv_sessions inserimento anon" on public.tv_sessions
  as permissive for insert to anon
  with check (workout_id is null and athlete_id is null);

create policy "tv_sessions inserimento staff" on public.tv_sessions
  as permissive for insert to authenticated
  with check (true);

-- ── UPDATE ──────────────────────────────────────────────────────────────────
-- L'anon può solo rinfrescare la propria riga (l'upsert on conflict tocca
-- `code`/`updated_at`), MAI piazzare o cambiare un cast.
create policy "tv_sessions aggiornamento anon" on public.tv_sessions
  as permissive for update to anon
  using (true)
  with check (workout_id is null and athlete_id is null);

-- Assegnare il workout alla TV è solo del telefono loggato.
create policy "tv_sessions aggiornamento staff" on public.tv_sessions
  as permissive for update to authenticated
  using (true)
  with check (true);

-- ── DELETE ──────────────────────────────────────────────────────────────────
-- La TV cancella la propria riga quando si spegne (anon). Il filtro per codice
-- lo mette il client; la RLS non lo vede (limite residuo: disturbo, non furto).
create policy "tv_sessions cancellazione anon" on public.tv_sessions
  as permissive for delete to anon
  using (true);

create policy "tv_sessions cancellazione staff" on public.tv_sessions
  as permissive for delete to authenticated
  using (true);

-- ─────────────────────────────────────────────────────────────────────────────
-- ALTERNATIVA PIÙ FORTE (non in questo file): chiudere del tutto l'elenco dei
-- codici e il dirottamento, tenendo la TV senza login.
--   • revoke all on public.tv_sessions from anon;
--   • create function public.tv_prenota() returns text  -- codice nuovo, riga vuota
--   • create function public.tv_leggi(p_code text) returns uuid  -- solo workout_id
--     entrambe `security definer`, che vedono/ritornano SOLO la riga del codice.
--   • TVDashboard.jsx: da `.from('tv_sessions')` a `.rpc('tv_prenota'/'tv_leggi')`.
--   ⚠️ Il tempo reale (postgres_changes) richiede comunque una SELECT per l'anon:
--     o si tiene la policy di lettura qui sopra, o si passa a un canale broadcast.
--   È una modifica di app oltre che di schema: da valutare a parte.
