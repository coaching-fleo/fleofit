-- ═══════════════════════════════════════════════════════════════════════════
-- PUSHFIT CHALLENGE: la challenge fissa, i tempi e la classifica pubblica
-- Scritta il 14/12/2026 · PROPOSTA: NON APPLICATA. Serve il sì ESPLICITO del
-- committente (CLAUDE.md §0, regola 0-bis: lo schema è congelato). Sarebbe la
-- VENTIQUATTRESIMA eccezione. Va applicata a mano dal SQL editor di Supabase,
-- dopo il sì e dopo aver controllato che l'URL sia quello di produzione
-- (`riyqtcssllupakjtoehj`), e subito dopo va eseguito tools/verifica-challenge.sql.
--
-- Spec: docs/superpowers/specs/2026-12-14-pushfit-challenge-design.md
-- Piano: docs/superpowers/plans/2026-12-14-pushfit-challenge.md
--
-- Migrazione ADDITIVA: tre tabelle nuove che `main` (la web app di oggi) e le
-- app già sugli Store non conoscono e non leggono, sei funzioni, una riga
-- in funzioni_app. Nessuna tabella, policy o funzione esistente cambia.
--
--  · challenge            — la challenge (oggi una sola, «PUSHFIT CHALLENGE»):
--                           le stazioni con i pesi per sesso e la soglia del
--                           tempo sospetto in SECONDI (300 = 5:00), che si
--                           cambia da qui senza aggiornare l'app.
--  · challenge_persone    — per persona: ospite ufficiale (lo scrive un admin),
--                           nome o iniziali in classifica, fuori dalla classifica.
--  · challenge_risultati  — un tentativo = una riga. Il tempo ufficiale è SOLO
--                           quello del timer dell'app (`fonte = 'app'`) o quello
--                           scritto da un admin per un ospite (`'manuale'`, con
--                           `nome_libero` e senza account). Il tempo
--                           dell'orologio sta a parte (`tempo_orologio_ms`), solo
--                           per il confronto dello staff, MAI in classifica.
--                           🔴 Niente chiave esterna verso athlete_workouts
--                           (CLAUDE.md §9, PGRST201): `athlete_workout_id` è
--                           unique e basta, ed è quello che rende idempotente
--                           challenge_salva.
--  · challenge_inizia     — crea il workout Hyrox della challenge (Cash In a un
--                           giro, i pesi del sesso scelto) e lo assegna a chi
--                           chiama, per oggi: arriva all'orologio come ogni Hyrox.
--                           Un tentativo di oggi ancora da fare (stesso sesso,
--                           senza risultato) si riusa invece di crearne un altro.
--  · challenge_salva      — salva il tempo del timer. Idempotente: un tentativo
--                           = un risultato, anche con doppio STOP o coda che riprova.
--                           Solo sul workout creato da challenge_inizia per chi
--                           salva (`creato_da`): una challenge assegnata o duplicata
--                           da un coach non entra in classifica.
--  · challenge_risultati.avvisato_il — la push «tempo da controllare» parte una
--                           volta sola: la segna la Edge Function, prima di mandarla.
--  · challenge_classifica — la classifica pubblica: SOLO nome visibile e tempo.
--  · challenge_mia_scelta — nome o iniziali, dentro o fuori dalla classifica.
--  · challenge_accesa     — l'interruttore letto dal SERVER: inizia e salva
--                           rifiutano se `challenge` è spenta (o solo admin).
--  · funzioni_app 'challenge' — parte SPENTA.
--
-- Per tornare indietro: supabase/schema/challenge_2026-12-14_indietro.sql
-- (in una transazione):
--   drop function public.challenge_classifica(text), public.challenge_mia_scelta(text, boolean),
--     public.challenge_salva(uuid, integer, jsonb), public.challenge_inizia(text);
--   drop table public.challenge_risultati, public.challenge_persone, public.challenge;
--   drop function public.challenge_risultati_regole(), public.challenge_accesa();
--   delete from public.funzioni_app where nome = 'challenge';
-- ⚠️ Toglie i tempi di tutti. I workout «PUSHFIT CHALLENGE» già creati restano
-- (sono Hyrox normali nel calendario di chi li ha fatti).
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ── 1. le tabelle ─────────────────────────────────────────────────────────

create table public.challenge (
  id                uuid primary key default gen_random_uuid(),
  nome              text not null unique check (char_length(btrim(nome)) between 1 and 60),
  -- { "uomo": [esercizio, …], "donna": [esercizio, …] }, ogni esercizio nel
  -- formato Hyrox di `sections.blocks[].exercises[]` (CLAUDE.md §5), senza `id`:
  -- challenge_inizia lo copia così com'è nel workout.
  stazioni          jsonb not null,
  soglia_sospetto_s integer not null default 300 check (soglia_sospetto_s > 0),
  attiva            boolean not null default true
);

create table public.challenge_persone (
  utente_id        uuid primary key references auth.users (id) on delete cascade,
  ospite           boolean not null default false,
  mostra           text not null default 'nome' check (mostra in ('nome', 'iniziali')),
  fuori_classifica boolean not null default false,
  aggiornato_il    timestamptz not null default now()
);

create table public.challenge_risultati (
  id                 uuid primary key default gen_random_uuid(),
  -- Se manca (la riga manuale scritta dall'app dell'admin) la mette il trigger.
  challenge_id       uuid not null references public.challenge (id) on delete cascade,
  utente_id          uuid references auth.users (id) on delete cascade,
  nome_libero        text check (nome_libero is null or char_length(btrim(nome_libero)) between 1 and 80),
  sesso              text not null check (sesso in ('uomo', 'donna')),
  tempo_ms           integer not null check (tempo_ms > 0),
  parziali           jsonb not null default '[]'::jsonb,
  fonte              text not null default 'app' check (fonte in ('app', 'manuale')),
  tempo_orologio_ms  integer check (tempo_orologio_ms is null or tempo_orologio_ms > 0),
  fonte_orologio     text,
  athlete_workout_id uuid unique,
  giorno             date not null default ((now() at time zone 'Europe/Rome')::date),
  sospetto           boolean not null default false,
  nascosto           boolean not null default false,
  ospite_manuale     boolean not null default false,
  creato_il          timestamptz not null default now(),
  -- Quando gli admin sono stati avvisati di un tempo sospetto. Lo segna SOLO la
  -- Edge Function (send-reminders, modo challenge_sospetto) con un update
  -- «where avvisato_il is null»: chi lo segna per primo manda la push, gli altri
  -- no. Così la richiesta si può ripetere (risposta persa, coda che riprova)
  -- senza mai avvisare due volte. Il trigger lo chiude al client.
  avvisato_il        timestamptz,
  -- Chi è: un account oppure un nome scritto a mano. Mai nessuno dei due.
  check (utente_id is not null or nome_libero is not null)
);
create index challenge_risultati_classifica on public.challenge_risultati (challenge_id, sesso, tempo_ms);
create index challenge_risultati_utente on public.challenge_risultati (utente_id);
create index challenge_risultati_sospetti on public.challenge_risultati (creato_il desc) where sospetto;

-- La challenge di oggi. I pesi: uomini Sandbag Lunges 20 kg e Wall Balls 6 kg,
-- donne 10 kg e 4 kg; SkiErg e Rowing 500 m, lunges e wall ball 50.
-- I nomi sono quelli di src/lib/esercizi.js (il timer, la TV e l'orologio li riconoscono).
insert into public.challenge (nome, stazioni, soglia_sospetto_s, attiva) values (
  'PUSHFIT CHALLENGE',
  '{
     "uomo": [
       {"name": "SkiErg",         "meters": "500m"},
       {"name": "Sandbag Lunges", "reps": "50", "kg": "20"},
       {"name": "Rowing",         "meters": "500m"},
       {"name": "Wall Balls",     "reps": "50", "kg": "6"}
     ],
     "donna": [
       {"name": "SkiErg",         "meters": "500m"},
       {"name": "Sandbag Lunges", "reps": "50", "kg": "10"},
       {"name": "Rowing",         "meters": "500m"},
       {"name": "Wall Balls",     "reps": "50", "kg": "4"}
     ]
   }'::jsonb,
  300,
  true);

-- ── 2. le regole dei risultati ────────────────────────────────────────────
-- 🔴 Il tempo ufficiale di un risultato dell'app non cambia MAI dal client:
-- un admin può solo nasconderlo e rimetterlo. Le righe manuali restano
-- manuali. SQL editor ed Edge Function (service role, nessun utente) passano:
-- è da lì che arriva il tempo dell'orologio.
create or replace function public.challenge_risultati_regole() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.challenge_id is null then
      new.challenge_id := (select c.id from public.challenge c where c.nome = 'PUSHFIT CHALLENGE');
    end if;
    new.creato_il := now();
    return new;
  end if;

  if auth.uid() is null then return new; end if;
  if new.id <> old.id or new.fonte <> old.fonte then
    raise exception 'challenge_risultati: non si cambia il tipo di una riga';
  end if;
  if old.fonte = 'app' and (to_jsonb(new) - 'nascosto') <> (to_jsonb(old) - 'nascosto') then
    raise exception 'challenge_risultati: di un tempo dell''app si cambia solo «nascosto»';
  end if;
  if new.fonte = 'manuale' and (new.utente_id is not null or new.athlete_workout_id is not null) then
    raise exception 'challenge_risultati: una riga manuale non ha account né workout';
  end if;
  return new;
end $$;

create trigger challenge_risultati_regole
  before insert or update on public.challenge_risultati
  for each row execute function public.challenge_risultati_regole();

-- ── 3. le funzioni che l'app chiama ───────────────────────────────────────
-- security definer + search_path vuoto, come centro_2026-12-05.sql: scrivono
-- in workouts, athlete_workouts e nelle tabelle della challenge senza passare
-- dalla RLS, e non si fidano dello schema di chi le chiama.
-- `#variable_conflict use_column`: le colonne di RETURNS TABLE hanno gli stessi
-- nomi di colonne vere (workout_id, sospetto…), e senza la direttiva ogni query
-- che le nomina fallirebbe con «column reference is ambiguous».

-- L'interruttore vale ANCHE qui, non solo nell'app (come registrazione_aperta,
-- registrazione_aperta_2026-12-09.sql): spento o riga assente, nessuno comincia
-- né salva, nemmeno chiamando le funzioni a mano via REST; con 'admin' solo gli
-- admin. Così prima del lancio nessuno mette tempi nella classifica pubblica, ed
-- è anche il freno d'emergenza. Il client riconosce il messaggio «challenge_spenta».
create or replace function public.challenge_accesa() returns boolean
language sql stable security definer set search_path = '' as $$
  select case coalesce((select f.stato from public.funzioni_app f where f.nome = 'challenge'), 'spenta')
           when 'tutti' then true
           when 'admin' then public.e_admin()
           else false
         end
$$;

-- Crea il workout della challenge e lo assegna a chi chiama, per oggi (in
-- Italia). Serve la riga in `athletes`: coach e admin senza riga vedono solo
-- la classifica. Il titolo porta il codice in coda come ogni titolo
-- (CLAUDE.md §5): per questo workout fisso `codiceWorkout` di
-- src/lib/codiceWorkout.js dà «15′ @9», uguale per uomini e donne.
create or replace function public.challenge_inizia(p_sesso text)
returns table (workout_id uuid, athlete_workout_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid      uuid := auth.uid();
  oggi     date := (now() at time zone 'Europe/Rome')::date;
  ch       public.challenge%rowtype;
  esercizi jsonb;
  w        uuid;
  aw       uuid;
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if not public.challenge_accesa() then
    raise exception 'challenge_spenta' using errcode = '42501';
  end if;
  if p_sesso is null or p_sesso not in ('uomo', 'donna') then
    raise exception 'sesso non valido' using errcode = '22023';
  end if;
  if not exists (select 1 from public.athletes a where a.id = uid and a.deleted_at is null) then
    raise exception 'senza_profilo_atleta' using errcode = 'P0002';
  end if;
  select * into ch from public.challenge c where c.nome = 'PUSHFIT CHALLENGE' and c.attiva;
  if not found then
    raise exception 'challenge_non_attiva' using errcode = 'P0002';
  end if;

  -- Un tentativo di oggi ancora da fare (stesso sesso, senza risultato) si
  -- riusa: chi tocca «Fai la challenge» e poi chiude, e ci riprova, non lascia
  -- nel calendario (e all'orologio) un workout in più da fare, che risulterebbe
  -- saltato. Solo i propri, creati da challenge_inizia (`creato_da`).
  select w0.id, aw0.id into w, aw
    from public.athlete_workouts aw0 join public.workouts w0 on w0.id = aw0.workout_id
   where aw0.athlete_id = uid and w0.creato_da = uid
     and aw0.status = 'pending' and aw0.completed_date = oggi
     and w0.sections ->> 'challenge' = ch.id::text and w0.sections ->> 'sesso' = p_sesso
     and not exists (select 1 from public.challenge_risultati x where x.athlete_workout_id = aw0.id)
   order by aw0.id
   limit 1;
  if found then
    return query select w, aw;
    return;
  end if;

  -- Gli esercizi del sesso scelto, nell'ordine, ognuno con il suo `id` come
  -- quelli creati dal builder (Math.random()).
  select jsonb_agg(s.e || jsonb_build_object('id', random()) order by s.n)
    into esercizi
    from jsonb_array_elements(ch.stazioni -> p_sesso) with ordinality as s(e, n);

  insert into public.workouts (title, date, sections, creato_da)
  values ('PUSHFIT CHALLENGE · 15′ @9', oggi,
          jsonb_build_object(
            'category', 'Hyrox',
            'intensity', '9',
            'challenge', ch.id,
            'sesso', p_sesso,
            'durataStimata', 15,
            'blocks', jsonb_build_array(jsonb_build_object(
              'id', random(),
              'type', 'Cash In',
              'params', jsonb_build_object('rounds', '1'),
              'notes', '',
              'exercises', esercizi))),
          uid)
  returning id into w;

  insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
  values (uid, w, 'pending', oggi)
  returning id into aw;

  insert into public.challenge_persone (utente_id) values (uid)
  on conflict (utente_id) do nothing;

  return query select w, aw;
end $$;

-- Salva il tempo del timer. Solo sul PROPRIO athlete_workout di un workout
-- della challenge creato da challenge_inizia per chi salva. Idempotente: se il risultato di quel tentativo c'è già lo
-- restituisce com'è (nuovo = false), senza toccarlo. Sotto la soglia il
-- risultato entra lo stesso, segnato `sospetto` (lo staff può nasconderlo).
create or replace function public.challenge_salva(p_athlete_workout uuid, p_tempo_ms integer, p_parziali jsonb)
returns table (risultato_id uuid, sospetto boolean, nuovo boolean)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid    uuid := auth.uid();
  oggi   date := (now() at time zone 'Europe/Rome')::date;
  atleta uuid;
  autore uuid;
  sez    jsonb;
  ch     public.challenge%rowtype;
  r      public.challenge_risultati%rowtype;
  storti integer;
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if not public.challenge_accesa() then
    raise exception 'challenge_spenta' using errcode = '42501';
  end if;
  select aw.athlete_id, w.sections, w.creato_da into atleta, sez, autore
    from public.athlete_workouts aw join public.workouts w on w.id = aw.workout_id
   where aw.id = p_athlete_workout;
  if atleta is null or atleta <> uid then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  -- Solo sul workout che challenge_inizia ha creato PER chi salva: uno arrivato
  -- con «Assegna ad atleta» o con una copia («Duplica») di un coach salterebbe
  -- l'avviso e la scelta del sesso. Non si guarda `sez ->> 'challenge'` da solo.
  if autore is distinct from uid then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if coalesce(sez ->> 'challenge', '') = '' then
    raise exception 'non è una challenge' using errcode = '22023';
  end if;

  -- Già salvato (doppio STOP, coda che riprova): lo stesso risultato.
  select * into r from public.challenge_risultati x where x.athlete_workout_id = p_athlete_workout;
  if found then
    return query select r.id, r.sospetto, false;
    return;
  end if;

  if p_tempo_ms is null or p_tempo_ms <= 0 then
    raise exception 'tempo non valido' using errcode = '22023';
  end if;
  -- I parziali: null, oppure una lista di al massimo 4 numeri non negativi (ms,
  -- uno per stazione). ⚠️ Il conteggio si fa PRIMA dell'if: in plpgsql la
  -- condizione di un `if` finisce al primo `then`, e un `case … then` lì
  -- dentro la tronca (team_2026-11-06.sql, 09/11/2026).
  if p_parziali is not null then
    if jsonb_typeof(p_parziali) <> 'array' then
      raise exception 'parziali non validi' using errcode = '22023';
    end if;
    select count(*) into storti
      from jsonb_array_elements(p_parziali) e
     where case when jsonb_typeof(e) = 'number' then (e #>> '{}')::numeric < 0 else true end;
    if jsonb_array_length(p_parziali) > 4 or storti > 0 then
      raise exception 'parziali non validi' using errcode = '22023';
    end if;
  end if;
  select * into ch from public.challenge c where c.id = (sez ->> 'challenge')::uuid;
  if not found then
    raise exception 'challenge inesistente' using errcode = 'P0002';
  end if;

  insert into public.challenge_risultati
    (challenge_id, utente_id, sesso, tempo_ms, parziali, fonte, athlete_workout_id, giorno, sospetto)
  values
    (ch.id, uid, sez ->> 'sesso', p_tempo_ms, coalesce(p_parziali, '[]'::jsonb), 'app',
     p_athlete_workout, oggi, p_tempo_ms < ch.soglia_sospetto_s * 1000)
  on conflict (athlete_workout_id) do nothing
  returning * into r;

  -- Due chiamate in parallelo: la seconda trova la riga della prima.
  if not found then
    select * into r from public.challenge_risultati x where x.athlete_workout_id = p_athlete_workout;
    return query select r.id, r.sospetto, false;
    return;
  end if;

  -- Fatto, e nel giorno del risultato: calendario e classifica non si
  -- contraddicono mai (chi la fa un altro giorno la vede in quel giorno).
  update public.athlete_workouts aw set status = 'completed', completed_date = oggi
   where aw.id = p_athlete_workout;

  return query select r.id, r.sospetto, true;
end $$;

-- La classifica di un sesso: il miglior tempo NON nascosto di ogni persona
-- (chiave = md5 dell'account, così l'id dell'utente non esce; 'm:<id>' per una
-- riga manuale, che è una persona a sé; la propria riga la dice `mio`), senza
-- chi è fuori dalla classifica e senza gli atleti eliminati. A pari tempo vince
-- il risultato salvato prima. Restituisce SOLO il nome visibile (nome e
-- cognome, o le iniziali «M. R.» se la persona le ha scelte) e il tempo: le
-- tabelle restano chiuse a chi non è admin.
create or replace function public.challenge_classifica(p_sesso text)
returns table (posizione integer, chiave text, nome text, tempo_ms integer, ospite boolean, mio boolean)
language sql stable security definer set search_path = '' as $$
  with righe as (
    select r.id, r.utente_id, r.nome_libero, r.tempo_ms, r.creato_il, r.ospite_manuale,
           coalesce(md5(r.utente_id::text), 'm:' || r.id::text) as chiave
      from public.challenge_risultati r
      join public.challenge c on c.id = r.challenge_id and c.nome = 'PUSHFIT CHALLENGE'
      left join public.athletes a on a.id = r.utente_id
      left join public.challenge_persone p on p.utente_id = r.utente_id
     where r.sesso = p_sesso
       and not r.nascosto
       and (r.utente_id is null or (a.id is not null and a.deleted_at is null))
       and not coalesce(p.fuori_classifica, false)
  ), migliori as (
    select distinct on (x.chiave) x.*
      from righe x
     order by x.chiave, x.tempo_ms, x.creato_il, x.id
  )
  select (row_number() over (order by m.tempo_ms, m.creato_il, m.id))::integer,
         m.chiave,
         case
           when m.utente_id is null then m.nome_libero
           when p.mostra = 'iniziali' then
             coalesce(nullif(concat_ws(' ',
               upper(left(nullif(btrim(a.name), ''), 1)) || '.',
               upper(left(nullif(btrim(a.surname), ''), 1)) || '.'), ''), '—')
           else coalesce(nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), ''), '—')
         end,
         m.tempo_ms,
         case when m.utente_id is null then m.ospite_manuale else coalesce(p.ospite, false) end,
         coalesce(m.utente_id = auth.uid(), false)
    from migliori m
    left join public.athletes a on a.id = m.utente_id
    left join public.challenge_persone p on p.utente_id = m.utente_id
   order by 1
$$;

-- La propria scelta: nome o iniziali, fuori dalla classifica sì/no. Non tocca
-- `ospite` (lo decide un admin).
create or replace function public.challenge_mia_scelta(p_mostra text, p_fuori boolean)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if p_mostra is null or p_mostra not in ('nome', 'iniziali') then
    raise exception 'scelta non valida' using errcode = '22023';
  end if;
  insert into public.challenge_persone (utente_id, mostra, fuori_classifica, aggiornato_il)
  values (uid, p_mostra, coalesce(p_fuori, false), now())
  on conflict (utente_id) do update
    set mostra = excluded.mostra,
        fuori_classifica = excluded.fuori_classifica,
        aggiornato_il = now();
end $$;

-- ── 4. le policy ──────────────────────────────────────────────────────────
alter table public.challenge           enable row level security;
alter table public.challenge_persone   enable row level security;
alter table public.challenge_risultati enable row level security;

-- Le tabelle non servono a chi non ha un account.
revoke all on public.challenge, public.challenge_persone, public.challenge_risultati from anon;

-- challenge: la legge chiunque abbia l'app (stazioni, pesi, soglia). La
-- cambia il committente dal SQL editor.
create policy "challenge lettura" on public.challenge
  as permissive for select to authenticated
  using (true);

-- 🔴 Gli admin LEGGONO tutto, ma SCRIVONO (ospiti, nascosti, righe manuali)
-- solo gli admin MENO l'account del revisore Apple, come funzioni_app
-- (scarpe_2026-11-02.sql): il demo non deve toccare una classifica pubblica.

-- challenge_persone: ognuno legge la propria riga e la scrive SOLO con
-- challenge_mia_scelta; gli admin leggono tutto e segnano gli ospiti.
create policy "challenge_persone lettura" on public.challenge_persone
  as permissive for select to authenticated
  using (utente_id = auth.uid() or public.e_admin());
create policy "challenge_persone admin inserimento" on public.challenge_persone
  as permissive for insert to authenticated
  with check (public.e_admin() and public.email_corrente() <> 'demo@fleofit.it');
create policy "challenge_persone admin modifica" on public.challenge_persone
  as permissive for update to authenticated
  using      (public.e_admin() and public.email_corrente() <> 'demo@fleofit.it')
  with check (public.e_admin() and public.email_corrente() <> 'demo@fleofit.it');

-- challenge_risultati: ognuno legge i propri; gli admin leggono tutto,
-- nascondono e rimettono (il trigger lascia cambiare solo `nascosto` sui tempi
-- dell'app) e scrivono, correggono e tolgono le righe manuali. Nessun altro
-- scrive: i tempi dell'app passano SOLO da challenge_salva.
create policy "challenge_risultati lettura" on public.challenge_risultati
  as permissive for select to authenticated
  using (utente_id = auth.uid() or public.e_admin());
create policy "challenge_risultati admin manuale" on public.challenge_risultati
  as permissive for insert to authenticated
  with check (public.e_admin() and public.email_corrente() <> 'demo@fleofit.it'
              and fonte = 'manuale' and utente_id is null and athlete_workout_id is null);
create policy "challenge_risultati admin modifica" on public.challenge_risultati
  as permissive for update to authenticated
  using      (public.e_admin() and public.email_corrente() <> 'demo@fleofit.it')
  with check (public.e_admin() and public.email_corrente() <> 'demo@fleofit.it');
create policy "challenge_risultati admin cancella manuale" on public.challenge_risultati
  as permissive for delete to authenticated
  using (public.e_admin() and public.email_corrente() <> 'demo@fleofit.it' and fonte = 'manuale');

-- ── 5. i permessi delle funzioni ──────────────────────────────────────────
-- Il grant di default è a PUBLIC e (su Supabase) anche ad anon: si toglie e
-- si dà solo a chi ha un account.
revoke execute on function public.challenge_inizia(text), public.challenge_salva(uuid, integer, jsonb),
  public.challenge_classifica(text), public.challenge_mia_scelta(text, boolean) from public, anon;
grant execute on function public.challenge_inizia(text), public.challenge_salva(uuid, integer, jsonb),
  public.challenge_classifica(text), public.challenge_mia_scelta(text, boolean) to authenticated;
revoke execute on function public.challenge_accesa() from public, anon;
grant execute on function public.challenge_accesa() to authenticated;
-- Solo il trigger la esegue.
revoke execute on function public.challenge_risultati_regole() from public, anon, authenticated;

-- ── 6. l'interruttore ─────────────────────────────────────────────────────
insert into public.funzioni_app (nome, stato) values ('challenge', 'spenta')
  on conflict (nome) do nothing;

commit;

-- Dopo, per verificare (deve stampare OTTO policy: challenge 1,
-- challenge_persone 3, challenge_risultati 4):
--   select tablename, policyname, cmd from pg_policies
--    where tablename in ('challenge', 'challenge_persone', 'challenge_risultati')
--    order by tablename, policyname;
-- L'interruttore: select * from public.funzioni_app where nome = 'challenge';  -- spenta
-- Poi eseguire tools/verifica-challenge.sql.
