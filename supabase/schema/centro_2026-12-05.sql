-- ═══════════════════════════════════════════════════════════════════════════
-- Centro: box, palestre e studi (classi, lezioni, prenotazioni, inviti)
-- Scritta il 05/12/2026 · PROPOSTA: NON APPLICATA. Serve il sì ESPLICITO del
-- committente (CLAUDE.md §0, regola 0-bis: lo schema è congelato). Sarebbe la
-- DICIASSETTESIMA eccezione. Va applicata a mano dal SQL editor di Supabase,
-- dopo il sì e dopo il backup, e subito dopo va eseguito tools/verifica-centro.sql.
-- Provata prima in locale con tools/prova-centro/prova.sh.
--
-- Spec: docs/superpowers/specs/2026-12-05-centro-design.md
-- Piano: docs/superpowers/plans/2026-12-05-centro-1-database.md
--
-- ADDITIVA:
--  · centri               — il centro e il suo titolare.
--  · centro_membri        — chi ci sta: titolare · coach · atleta (con la
--                           scadenza dell'abbonamento). Un atleta può stare in
--                           più centri. Si scrive SOLO con le funzioni.
--  · centro_classi        — l'orario fisso (giorni, ora, durata, posti).
--  · centro_lezioni       — la classe in una data, generata 28 giorni avanti.
--                           Il workout si cambia SOLO con centro_assegna.
--  · centro_prenotazioni  — chi viene. Si scrive SOLO con prenota/cancella.
--  · centro_inviti        — il link d'invito per UN atleta, monouso. ⚠️ Tabella
--                           separata da invitation_codes apposta: App.jsx legge
--                           `invitation_codes … used_by = io` con maybeSingle(),
--                           che si romperebbe con due codici usati dallo stesso
--                           utente (chi entra in un secondo centro).
--  · centri.segnaposto_id — il workout vuoto «Allenamento al <centro>»: la riga
--                           di una lezione punta a lui, e il workout vero sta in
--                           athlete_workouts.workout_lezione (decisione «B»: il
--                           coach personal e le app vecchie leggono il segnaposto).
--  · athlete_workouts.lezione_id e .workout_lezione, workouts.centro_id — colonne nuove, nullable:
--                           `main` e le app vecchie non le conoscono e non le mandano.
--  · funzioni_app 'centro' — parte SPENTA.
--  · cron 'centro-lezioni' — 00:20 UTC: genera le lezioni e toglie le
--                           prenotazioni future di chi è sospeso o non c'è più.
--
-- ⚠️ NON ADDITIVA (ridefinisce cose che ci sono):
--  · vedo_workout — il coach personal vede la riga di una lezione al centro
--    del suo atleta, ma NON il workout (spec §9); in più la vedono i coach del
--    centro e gli atleti attivi (anche prima di prenotarsi).
--  · athlete_workouts — una policy di sola lettura in più (i coach del centro
--    vedono le righe delle lezioni dei SUOI atleti, finché sono suoi).
--  · workouts — «modifica staff» e «cancellazione staff» ridefinite: in più
--    ogni coach del centro modifica i workout del centro.
--
-- Per tornare indietro (in quest'ordine, in una transazione):
--   select cron.unschedule('centro-lezioni');
--   drop policy "athlete_workouts del centro" on public.athlete_workouts;
--   drop policy "workouts modifica staff" on public.workouts;
--   drop policy "workouts cancellazione staff" on public.workouts;
--   -- e si rimettono quelle di multi_coach_2026-10-15.sql (§5, «workouts»)
--   -- e la vedo_workout di workout_tutti_hotmail_2026-10-26.sql
--   drop trigger athlete_workouts_lezione_valida on public.athlete_workouts;
--   drop trigger workouts_centro_valido on public.workouts;
--   alter table public.athlete_workouts drop column lezione_id, drop column workout_lezione;
--   alter table public.centri drop column segnaposto_id;  -- poi i workout segnaposto
--   alter table public.workouts drop column centro_id;
--   drop table public.centro_inviti, public.centro_prenotazioni,
--     public.centro_lezioni, public.centro_classi, public.centro_membri, public.centri;
--   drop function public.oggi_roma(), public.membro_centro(uuid),
--     public.staff_centro(uuid), public.titolare_centro(uuid),
--     public.atleta_attivo(uuid, uuid), public.vedo_riga_centro(uuid, uuid),
--     public.centro_crea(text, text), public.centro_aggiungi_coach(uuid, text),
--     public.centro_togli_membro(uuid, uuid), public.centro_rinnova(uuid, uuid, date),
--     public.centro_atleti(uuid), public.centro_prenotati(uuid), public.centro_occupati(uuid, date, date),
--     public.prenota(uuid), public.cancella_prenotazione(uuid),
--     public.centro_assegna(uuid[], uuid), public.crea_invito_centro(uuid, text, date),
--     public.info_invito_centro(text), public.riscatta_invito_centro(text),
--     public.centro_genera_lezioni(uuid), public.centro_pulizia_giornaliera(),
--     public.centro_classe_cambiata(), public.centro_prenotazione_cambiata(),
--     public.centro_lezione_workout_cambiato(), public.athlete_workouts_lezione_valida(),
--     public.workouts_centro_valido(), public.centro_del_workout(uuid);
--   delete from public.funzioni_app where nome = 'centro';
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 0. Controlli (letture). Da guardare a occhio PRIMA di applicare. ───────
-- Le policy che ci sono OGGI su workouts e athlete_workouts. Attese:
--   workouts: workouts lettura · workouts creazione · workouts modifica staff ·
--             workouts cancellazione staff · workouts lettura TV
--   athlete_workouts: athlete_workouts proprio, del coach, admin
-- Una policy in più che qui non si nomina si somma in OR e può riaprire quello
-- che questa migrazione tiene chiuso: se compare, ci si ferma.
-- select tablename, policyname, cmd, roles, qual, with_check
--   from pg_policies
--  where schemaname = 'public' and tablename in ('workouts', 'athlete_workouts')
--  order by tablename, policyname;
--
-- E la vedo_workout di oggi (deve essere quella di workout_tutti_hotmail):
-- select pg_get_functiondef('public.vedo_workout(uuid)'::regprocedure);


begin;

-- ── 1. le tabelle ─────────────────────────────────────────────────────────
create table public.centri (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (char_length(btrim(nome)) between 1 and 60),
  -- set null: il cron che a mezzanotte cancella gli account non deve fermarsi su un titolare.
  titolare_id uuid references auth.users (id) on delete set null,
  creato_il   timestamptz not null default now()
);

create table public.centro_membri (
  centro_id  uuid not null references public.centri (id) on delete cascade,
  utente_id  uuid not null references auth.users (id) on delete cascade,
  ruolo      text not null check (ruolo in ('titolare', 'coach', 'atleta')),
  scadenza   date,                       -- solo per gli atleti; null = non scade
  creato_il  timestamptz not null default now(),
  primary key (centro_id, utente_id)
);
create index centro_membri_utente on public.centro_membri (utente_id);
create unique index centro_un_titolare on public.centro_membri (centro_id) where ruolo = 'titolare';

create table public.centro_classi (
  id         uuid primary key default gen_random_uuid(),
  centro_id  uuid not null references public.centri (id) on delete cascade,
  nome       text not null check (char_length(btrim(nome)) between 1 and 40),
  giorni     smallint[] not null check (cardinality(giorni) between 1 and 7 and giorni <@ array[1,2,3,4,5,6,7]::smallint[]),
  ora        time not null,
  durata_min smallint not null check (durata_min between 15 and 240),
  posti      smallint not null check (posti between 1 and 500),
  attiva     boolean not null default true,
  creato_il  timestamptz not null default now()
);
create index centro_classi_centro on public.centro_classi (centro_id);

create table public.centro_lezioni (
  id         uuid primary key default gen_random_uuid(),
  classe_id  uuid not null references public.centro_classi (id) on delete cascade,
  centro_id  uuid not null references public.centri (id) on delete cascade,
  data       date not null,
  ora        time not null,
  durata_min smallint not null,
  posti      smallint not null check (posti between 1 and 500),
  workout_id uuid references public.workouts (id) on delete set null,
  annullata  boolean not null default false,
  spostata   boolean not null default false,   -- ora cambiata a mano: il generatore non la riporta
  unique (classe_id, data)
);
create index centro_lezioni_centro_data on public.centro_lezioni (centro_id, data);
create index centro_lezioni_workout on public.centro_lezioni (workout_id);

create table public.centro_prenotazioni (
  lezione_id uuid not null references public.centro_lezioni (id) on delete cascade,
  atleta_id  uuid not null references public.athletes (id) on delete cascade,
  creato_il  timestamptz not null default now(),
  primary key (lezione_id, atleta_id)
);
create index centro_prenotazioni_atleta on public.centro_prenotazioni (atleta_id);

create table public.centro_inviti (
  codice      text primary key check (codice ~ '^[A-Z0-9]{8}$'),
  centro_id   uuid not null references public.centri (id) on delete cascade,
  nome_atleta text check (char_length(nome_atleta) <= 80),
  scadenza    date,
  creato_da   uuid references auth.users (id) on delete set null,
  creato_il   timestamptz not null default now(),
  usato_da    uuid references auth.users (id) on delete set null,
  usato_il    timestamptz
);
create index centro_inviti_centro on public.centro_inviti (centro_id);

-- La riga del workout di una lezione. `restrict`: una lezione con una storia
-- non si cancella (si annulla).
alter table public.athlete_workouts
  add column lezione_id uuid references public.centro_lezioni (id) on delete restrict;
create index athlete_workouts_lezione on public.athlete_workouts (lezione_id) where lezione_id is not null;

-- Il workout nato per un centro: lo modificano tutti i coach di quel centro.
alter table public.workouts
  add column centro_id uuid references public.centri (id) on delete set null;
create index workouts_centro on public.workouts (centro_id) where centro_id is not null;

-- Il SEGNAPOSTO del centro (decisione del committente del 05/12/2026, «B»):
-- un workout vuoto «Allenamento al <centro>», leggibile da tutti. La riga di
-- una lezione punta a LUI in `workout_id`, e il workout vero sta in
-- `workout_lezione`. Così il coach personal e le app già sugli Store trovano
-- sempre un workout da mostrare (le versioni vecchie vanno in errore su una
-- riga senza workout leggibile), e il contenuto del centro non esce.
-- `restrict`: cancellarlo porterebbe via le righe di tutti gli atleti.
alter table public.centri
  add column segnaposto_id uuid references public.workouts (id) on delete restrict;

-- Il workout vero della lezione, per l'atleta e lo staff del centro. Segue la
-- lezione finché la riga non è fatta; da fatta resta quello che ha fatto.
alter table public.athlete_workouts
  add column workout_lezione uuid references public.workouts (id) on delete set null;
create index athlete_workouts_workout_lezione on public.athlete_workouts (workout_lezione)
  where workout_lezione is not null;

insert into public.funzioni_app (nome, stato) values ('centro', 'spenta')
  on conflict (nome) do nothing;


-- ── 2. le funzioni che usano le policy ────────────────────────────────────
-- security definer + search_path vuoto, come multi_coach: leggono senza
-- passare dalla RLS (niente ricorsione fra policy) e non si fidano dello
-- schema di chi le chiama.

-- Il giorno di oggi in Italia: il server ragiona in UTC, e fra mezzanotte e
-- l'una (le due d'estate) il «giorno» sarebbe ancora ieri.
create or replace function public.oggi_roma() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Rome')::date
$$;

-- Chi chiama sta nel centro (in qualunque ruolo, anche da sospeso)?
create or replace function public.membro_centro(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or exists (select 1 from public.centro_membri m
                 where m.centro_id = c and m.utente_id = auth.uid())
$$;

-- Chi chiama è titolare o coach del centro?
create or replace function public.staff_centro(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or exists (select 1 from public.centro_membri m
                 where m.centro_id = c and m.utente_id = auth.uid()
                   and m.ruolo in ('titolare', 'coach'))
$$;

create or replace function public.titolare_centro(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or exists (select 1 from public.centro_membri m
                 where m.centro_id = c and m.utente_id = auth.uid() and m.ruolo = 'titolare')
$$;

-- L'atleta `u` è nel centro e NON è sospeso: scadenza assente, o oggi entro
-- scadenza + 3 giorni di tolleranza (dal 4° giorno è sospeso). Stessa regola
-- di statoAbbonamento in src/lib/centro.js.
create or replace function public.atleta_attivo(c uuid, u uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.centro_membri m
                 where m.centro_id = c and m.utente_id = u and m.ruolo = 'atleta'
                   and (m.scadenza is null or public.oggi_roma() <= m.scadenza + 3))
$$;

-- La riga di `a` per la lezione `l` la vede chi è staff di quel centro,
-- finché `a` è ancora atleta del centro (tolto lui, il centro non vede più
-- la sua storia: spec §9).
create or replace function public.vedo_riga_centro(l uuid, a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.centro_lezioni x
                 where x.id = l and public.staff_centro(x.centro_id)
                   and exists (select 1 from public.centro_membri m
                               where m.centro_id = x.centro_id and m.utente_id = a
                                 and m.ruolo = 'atleta'))
$$;

-- Ridefinita: i rami di oggi (admin; federico_leo legge tutto; l'atleta della
-- riga; il coach dell'atleta) MA il ramo del coach personal vale solo per le
-- righe che non sono di una lezione al centro (per quelle legge il segnaposto).
-- In più: i segnaposto; il workout vero delle mie lezioni; lo staff del centro
-- (lezioni e workout del centro); l'atleta attivo, sulle lezioni non passate.
create or replace function public.vedo_workout(w uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or public.email_corrente() = 'federico_leo@hotmail.it'
      or exists (select 1 from public.athlete_workouts aw
                 where aw.workout_id = w
                   and (aw.athlete_id = auth.uid()
                        or (aw.lezione_id is null and public.mio_atleta(aw.athlete_id))))
      -- il segnaposto di un centro: vuoto, lo legge chiunque
      or exists (select 1 from public.centri c where c.segnaposto_id = w)
      -- il workout vero di una lezione che ho (anche dopo l'uscita: è la mia storia)
      or exists (select 1 from public.athlete_workouts aw
                 where aw.workout_lezione = w and aw.athlete_id = auth.uid())
      or exists (select 1 from public.workouts x
                 where x.id = w and x.centro_id is not null and public.staff_centro(x.centro_id))
      or exists (select 1 from public.centro_lezioni l
                 where l.workout_id = w
                   and (public.staff_centro(l.centro_id)
                        or (l.data >= public.oggi_roma() and not l.annullata
                            and public.atleta_attivo(l.centro_id))))
$$;


-- ── 3. le funzioni che l'app chiama ───────────────────────────────────────

-- Un admin crea il centro e ne nomina il titolare (account già esistente).
-- Il titolare diventa coach in staff, se non lo è già: serve per creare workout.
-- Non il demo: il revisore App Store non deve creare centri veri.
create or replace function public.centro_crea(p_nome text, p_email_titolare text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  u uuid; c uuid; s uuid; e text := lower(btrim(coalesce(p_email_titolare, '')));
begin
  if not public.e_admin() or public.email_corrente() = 'demo@fleofit.it' then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select id into u from auth.users where lower(email) = e;
  if u is null then
    raise exception 'account non trovato' using errcode = 'P0002';
  end if;
  insert into public.centri (nome, titolare_id) values (btrim(p_nome), u) returning id into c;
  -- Il segnaposto: senza autore e senza centro, così lo cambia solo un admin.
  -- `date` è obbligatoria in produzione (scoperto applicando, 05/12/2026).
  insert into public.workouts (title, date, sections, coach_notes, creato_da)
  values ('Allenamento al ' || btrim(p_nome), public.oggi_roma(),
          '{"category": "Custom", "isAutonomous": true, "segnapostoCentro": true}'::jsonb,
          'Il workout di questa lezione si vede con l''app aggiornata.',
          null)
  returning id into s;
  update public.centri set segnaposto_id = s where id = c;
  insert into public.centro_membri (centro_id, utente_id, ruolo) values (c, u, 'titolare');
  insert into public.staff (email, ruolo) values (e, 'coach') on conflict (email) do nothing;
  return c;
end $$;

-- Il titolare aggiunge un coach (account già esistente: altrimenti false).
create or replace function public.centro_aggiungi_coach(p_centro uuid, p_email text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  u uuid; e text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.titolare_centro(p_centro) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select id into u from auth.users where lower(email) = e;
  if u is null then
    return false;
  end if;
  -- Diventare coach del centro vuol dire entrare in `staff` (serve per creare
  -- workout): l'atleta di un coach personal non ci finisce per mano di un titolare.
  if exists (select 1 from public.coach_atleti where athlete_id = u) then
    raise exception 'è l''atleta di un coach personal' using errcode = '42501';
  end if;
  insert into public.centro_membri (centro_id, utente_id, ruolo) values (p_centro, u, 'coach')
    on conflict (centro_id, utente_id) do update set ruolo = 'coach', scadenza = null
    where public.centro_membri.ruolo = 'atleta';
  insert into public.staff (email, ruolo) values (e, 'coach') on conflict (email) do nothing;
  return true;
end $$;

-- Il titolare toglie qualcuno. Un atleta perde le prenotazioni delle lezioni
-- non ancora iniziate (il trigger gli toglie le righe non fatte) e il centro non vede più la
-- sua storia; la storia resta a lui. Un coach esce dal centro ma resta in
-- staff (può avere atleti personal): lo toglie un admin, se serve.
create or replace function public.centro_togli_membro(p_centro uuid, p_utente uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.titolare_centro(p_centro) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if exists (select 1 from public.centro_membri
             where centro_id = p_centro and utente_id = p_utente and ruolo = 'titolare') then
    raise exception 'il titolare non si toglie' using errcode = '42501';
  end if;
  delete from public.centro_prenotazioni p
   using public.centro_lezioni l
   where p.lezione_id = l.id and l.centro_id = p_centro
     and p.atleta_id = p_utente
     and ((l.data + l.ora) at time zone 'Europe/Rome') > now();
  delete from public.centro_membri where centro_id = p_centro and utente_id = p_utente;
end $$;

-- «Ha rinnovato»: la nuova data. Solo il titolare (spec §9, «Scadenze»).
create or replace function public.centro_rinnova(p_centro uuid, p_atleta uuid, p_scadenza date) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.titolare_centro(p_centro) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  update public.centro_membri set scadenza = p_scadenza
   where centro_id = p_centro and utente_id = p_atleta and ruolo = 'atleta';
end $$;

-- Gli atleti del centro con nome e stato dell'abbonamento: l'atleta legge
-- solo la propria riga di `athletes`, quindi i nomi passano da qui. Vuota per
-- chi non è staff del centro.
create or replace function public.centro_atleti(p_centro uuid)
returns table(utente_id uuid, nome text, cognome text, scadenza date, stato text)
language sql stable security definer set search_path = '' as $$
  select m.utente_id, a.name, a.surname, m.scadenza,
         case when m.scadenza is null or public.oggi_roma() <= m.scadenza then 'attivo'
              when public.oggi_roma() <= m.scadenza + 3 then 'scaduto'
              else 'sospeso' end
    from public.centro_membri m
    left join public.athletes a on a.id = m.utente_id
   where m.centro_id = p_centro and m.ruolo = 'atleta'
     and public.staff_centro(p_centro)
   order by a.surname, a.name
$$;

-- Chi è prenotato a una lezione. Vuota per chi non è staff di quel centro.
create or replace function public.centro_prenotati(p_lezione uuid)
returns table(atleta_id uuid, nome text, cognome text)
language sql stable security definer set search_path = '' as $$
  select p.atleta_id, a.name, a.surname
    from public.centro_prenotazioni p
    join public.centro_lezioni l on l.id = p.lezione_id
    left join public.athletes a on a.id = p.atleta_id
   where p.lezione_id = p_lezione and public.staff_centro(l.centro_id)
   order by p.creato_il
$$;

-- Quanti sono prenotati a ogni lezione, per i membri del centro: l'atleta
-- vede solo le SUE prenotazioni (RLS), ma deve sapere quanti posti restano.
-- Solo i numeri, nessun nome.
create or replace function public.centro_occupati(p_centro uuid, p_dal date, p_al date)
returns table(lezione_id uuid, prenotati int)
language sql stable security definer set search_path = '' as $$
  select l.id, count(p.atleta_id)::int
    from public.centro_lezioni l
    left join public.centro_prenotazioni p on p.lezione_id = l.id
   where l.centro_id = p_centro and l.data between p_dal and p_al
     and public.membro_centro(p_centro)
   group by l.id
$$;

-- Prenotare: 'ok' | 'piena' | 'chiusa' | 'non_attivo'. Il `for update` sulla
-- lezione mette in fila due prenotazioni contemporanee: sull'ultimo posto
-- ne entra una sola.
create or replace function public.prenota(p_lezione uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  io uuid := auth.uid();
  l public.centro_lezioni%rowtype;
  presi int;
begin
  select * into l from public.centro_lezioni where id = p_lezione for update;
  if not found or io is null then
    return 'chiusa';
  end if;
  if not public.atleta_attivo(l.centro_id, io) then
    return 'non_attivo';
  end if;
  if l.annullata or ((l.data + l.ora) at time zone 'Europe/Rome') <= now() then
    return 'chiusa';
  end if;
  if exists (select 1 from public.centro_prenotazioni where lezione_id = p_lezione and atleta_id = io) then
    return 'ok';
  end if;
  select count(*) into presi from public.centro_prenotazioni where lezione_id = p_lezione;
  if presi >= l.posti then
    return 'piena';
  end if;
  insert into public.centro_prenotazioni (lezione_id, atleta_id) values (p_lezione, io);
  return 'ok';
end $$;

-- Cancellare: fino all'inizio della lezione. 'ok' | 'chiusa'.
create or replace function public.cancella_prenotazione(p_lezione uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  l public.centro_lezioni%rowtype;
begin
  select * into l from public.centro_lezioni where id = p_lezione;
  if not found or ((l.data + l.ora) at time zone 'Europe/Rome') <= now() then
    return 'chiusa';
  end if;
  delete from public.centro_prenotazioni where lezione_id = p_lezione and atleta_id = auth.uid();
  return 'ok';
end $$;

-- Le quattro assegnazioni della spec §6.2 sono tutte questa chiamata: una
-- lezione, tutte quelle del giorno, quelle scelte, una per volta.
-- `p_workout` null = togli. Rifiuta le lezioni passate e quelle di centri dove
-- chi chiama non è staff. Un workout che non è del centro si assegna come
-- copia «del centro» (la modificano tutti i coach del centro; l'originale
-- resta di chi l'ha scritto). Ritorna quante lezioni sono cambiate.
create or replace function public.centro_assegna(p_lezioni uuid[], p_workout uuid) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
  centro uuid;
  copia uuid;
begin
  if exists (select 1 from public.centro_lezioni l
             where l.id = any(p_lezioni) and not public.staff_centro(l.centro_id)) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if exists (select 1 from public.centro_lezioni l
             where l.id = any(p_lezioni) and l.data < public.oggi_roma()) then
    raise exception 'lezione passata' using errcode = '22023';
  end if;
  if (select count(distinct l.centro_id) from public.centro_lezioni l where l.id = any(p_lezioni)) > 1 then
    raise exception 'lezioni di centri diversi' using errcode = '22023';
  end if;
  if p_workout is not null then
    if not exists (select 1 from public.workouts w
                   where w.id = p_workout
                     and (w.creato_da = auth.uid() or public.vedo_workout(w.id))) then
      raise exception 'workout non trovato' using errcode = '42501';
    end if;
    select l.centro_id into centro from public.centro_lezioni l where l.id = any(p_lezioni) limit 1;
    -- Un workout che non è di questo centro si COPIA: quello di partenza può
    -- essere assegnato ad atleti personal, e non deve diventare modificabile
    -- (o cancellabile, con la loro storia) da tutti i coach del centro.
    if (select w.centro_id from public.workouts w where w.id = p_workout) is distinct from centro then
      insert into public.workouts (title, date, sections, coach_notes, creato_da, centro_id)
      select w.title, coalesce(w.date, public.oggi_roma()), w.sections, w.coach_notes, auth.uid(), centro
        from public.workouts w where w.id = p_workout
      returning id into copia;
      p_workout := copia;
    end if;
  end if;
  update public.centro_lezioni set workout_id = p_workout
   where id = any(p_lezioni) and workout_id is distinct from p_workout;
  get diagnostics n = row_count;
  return n;
end $$;

-- Il link d'invito per un atleta: codice di 8 caratteri senza 0/O/1/I.
create or replace function public.crea_invito_centro(p_centro uuid, p_nome text, p_scadenza date) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  nuovo text;
begin
  if not public.staff_centro(p_centro) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  loop
    select string_agg(substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1), '')
      into nuovo from generate_series(1, 8);
    exit when not exists (select 1 from public.centro_inviti where centro_inviti.codice = nuovo);
  end loop;
  insert into public.centro_inviti (codice, centro_id, nome_atleta, scadenza, creato_da)
  values (nuovo, p_centro, nullif(btrim(p_nome), ''), p_scadenza, auth.uid());
  return nuovo;
end $$;

-- La pagina del link, anche prima del login: il nome del centro e se
-- l'invito vale ancora. Nient'altro.
create or replace function public.info_invito_centro(p_codice text)
returns table(centro text, valido boolean)
language sql stable security definer set search_path = '' as $$
  select c.nome, i.usato_da is null
    from public.centro_inviti i join public.centri c on c.id = i.centro_id
   where i.codice = upper(btrim(p_codice))
$$;

-- Chi ha fatto login entra nel centro con la scadenza dell'invito. Torna il
-- centro, o null se l'invito non c'è o l'ha già usato un altro. Lo stesso
-- utente può ripassare (idempotente). Non tocca invitation_codes né
-- coach_atleti: entrare in un centro non dà un coach personal.
create or replace function public.riscatta_invito_centro(p_codice text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  io uuid := auth.uid();
  v public.centro_inviti%rowtype;
begin
  if io is null then
    return null;
  end if;
  select * into v from public.centro_inviti where codice = upper(btrim(p_codice)) for update;
  if not found then
    return null;
  end if;
  if v.usato_da is not null then
    return case when v.usato_da = io then v.centro_id end;
  end if;
  insert into public.centro_membri (centro_id, utente_id, ruolo, scadenza)
  values (v.centro_id, io, 'atleta', v.scadenza)
  on conflict (centro_id, utente_id) do update set scadenza = excluded.scadenza
    where public.centro_membri.ruolo = 'atleta';
  update public.centro_inviti set usato_da = io, usato_il = now() where codice = v.codice;
  return v.centro_id;
end $$;

-- Le lezioni da oggi a oggi + 28 (Italia), per una classe o per tutte.
-- Le lezioni future SENZA prenotazioni seguono la classe (ora, durata, posti,
-- giorni, classe spenta); quelle con prenotazioni restano come sono; quelle
-- spostate a mano tengono la loro ora.
create or replace function public.centro_genera_lezioni(p_classe uuid default null) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
  oggi date := public.oggi_roma();
begin
  -- Via quelle che la classe non ha più (giorno tolto, classe spenta).
  delete from public.centro_lezioni l
   using public.centro_classi k
   where l.classe_id = k.id and (p_classe is null or k.id = p_classe)
     and l.data >= oggi
     and (not k.attiva or not (extract(isodow from l.data)::smallint = any(k.giorni)))
     and not exists (select 1 from public.centro_prenotazioni p where p.lezione_id = l.id)
     and not exists (select 1 from public.athlete_workouts aw where aw.lezione_id = l.id);

  -- Le altre future senza prenotazioni seguono la classe.
  update public.centro_lezioni l
     set ora = case when l.spostata then l.ora else k.ora end,
         durata_min = k.durata_min, posti = k.posti
    from public.centro_classi k
   where l.classe_id = k.id and (p_classe is null or k.id = p_classe)
     and l.data >= oggi
     and not exists (select 1 from public.centro_prenotazioni p where p.lezione_id = l.id)
     and ((l.durata_min, l.posti) is distinct from (k.durata_min, k.posti)
          or (not l.spostata and l.ora <> k.ora));

  insert into public.centro_lezioni (classe_id, centro_id, data, ora, durata_min, posti)
  select k.id, k.centro_id, d::date, k.ora, k.durata_min, k.posti
    from public.centro_classi k
   cross join generate_series(oggi::timestamp, (oggi + 28)::timestamp, interval '1 day') d
   where k.attiva and (p_classe is null or k.id = p_classe)
     and extract(isodow from d)::smallint = any(k.giorni)
  on conflict (classe_id, data) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Ogni notte: le lezioni nuove, e via le prenotazioni delle lezioni non ancora
-- iniziate di chi è sospeso o non è più nel centro (il trigger toglie le righe).
create or replace function public.centro_pulizia_giornaliera() returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.centro_genera_lezioni();
  delete from public.centro_prenotazioni p
   using public.centro_lezioni l
   where p.lezione_id = l.id
     and ((l.data + l.ora) at time zone 'Europe/Rome') > now()
     and not public.atleta_attivo(l.centro_id, p.atleta_id);
end $$;


-- ── 4. i trigger ──────────────────────────────────────────────────────────

-- Una classe nuova o cambiata rigenera le sue lezioni.
create or replace function public.centro_classe_cambiata() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.centro_genera_lezioni(new.id);
  return new;
end $$;
create trigger centro_classi_lezioni
  after insert or update on public.centro_classi
  for each row execute function public.centro_classe_cambiata();

-- Prenotato a una lezione con un workout = ha la sua riga in athlete_workouts
-- (così fatto, RPE, storico, timer e scheda funzionano come oggi), con il
-- giorno della lezione in completed_date: è il giorno programmato, come nelle
-- assegnazioni del coach (AthleteDetail), e calendario e Storico lo leggono lì.
create or replace function public.centro_prenotazione_cambiata() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  w uuid;
  giorno date;
  seg uuid;
begin
  if tg_op = 'INSERT' then
    select l.workout_id, l.data, c.segnaposto_id into w, giorno, seg
      from public.centro_lezioni l join public.centri c on c.id = l.centro_id
     where l.id = new.lezione_id;
    if w is not null and not exists (select 1 from public.athlete_workouts
                                     where lezione_id = new.lezione_id and athlete_id = new.atleta_id) then
      insert into public.athlete_workouts (athlete_id, workout_id, workout_lezione, lezione_id, status, completed_date)
      values (new.atleta_id, seg, w, new.lezione_id, 'pending', giorno);
    end if;
    return new;
  end if;
  -- Una riga «fatta» resta solo se la lezione è già cominciata: segnarla fatta
  -- in anticipo non deve lasciare il workout a chi esce o è sospeso.
  delete from public.athlete_workouts aw
   using public.centro_lezioni l
   where l.id = old.lezione_id and aw.lezione_id = old.lezione_id and aw.athlete_id = old.atleta_id
     and (aw.status is distinct from 'completed'
          or ((l.data + l.ora) at time zone 'Europe/Rome') > now());
  return old;
end $$;
create trigger centro_prenotazioni_righe
  after insert or delete on public.centro_prenotazioni
  for each row execute function public.centro_prenotazione_cambiata();

-- Cambia il workout di una lezione: le righe non fatte lo seguono (o vanno
-- via se è tolto); chi non l'aveva ancora la riceve; quelle fatte restano.
create or replace function public.centro_lezione_workout_cambiato() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.workout_id is null then
    delete from public.athlete_workouts
     where lezione_id = new.id and status is distinct from 'completed';
    return new;
  end if;
  update public.athlete_workouts set workout_lezione = new.workout_id
   where lezione_id = new.id and status is distinct from 'completed';
  insert into public.athlete_workouts (athlete_id, workout_id, workout_lezione, lezione_id, status, completed_date)
  select p.atleta_id, c.segnaposto_id, new.workout_id, new.id, 'pending', new.data
    from public.centro_prenotazioni p
    join public.centri c on c.id = new.centro_id
   where p.lezione_id = new.id
     and not exists (select 1 from public.athlete_workouts aw
                     where aw.lezione_id = new.id and aw.athlete_id = p.atleta_id);
  return new;
end $$;
create trigger centro_lezioni_workout
  after update of workout_id on public.centro_lezioni
  for each row when (old.workout_id is distinct from new.workout_id)
  execute function public.centro_lezione_workout_cambiato();

-- Il centro di un workout: il suo `centro_id`, o quello di una lezione che lo
-- usa. Null = non è del centro. (security definer: il trigger qui sotto gira
-- come chi scrive, che non vede tutte le lezioni.)
create or replace function public.centro_del_workout(w uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select x.centro_id from public.workouts x where x.id = w),
    (select l.centro_id from public.centro_lezioni l where l.workout_id = w limit 1))
$$;

-- Le righe delle lezioni le scrivono SOLO prenota, centro_assegna e i
-- trigger (girano come proprietario e qui passano). Dal client:
--  · nessuno crea o stacca una riga di lezione (staccata, il coach personal
--    leggerebbe il workout; copiata, l'atleta lo terrebbe dopo l'uscita);
--  · nessuno si assegna il workout di un centro di cui non è staff;
--  · il coach personal non modifica né cancella la riga di una lezione del
--    suo atleta (la vede soltanto); l'atleta la segna fatta, lo staff del centro sì.
create or replace function public.athlete_workouts_lezione_valida() returns trigger
language plpgsql set search_path = '' as $$
declare
  centro uuid;
begin
  if current_user not in ('authenticated', 'anon') then
    return coalesce(new, old);
  end if;
  if tg_op = 'INSERT' and new.lezione_id is not null then
    raise exception 'le righe delle lezioni nascono dalla prenotazione' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.lezione_id is distinct from old.lezione_id then
    raise exception 'la lezione di una riga non si cambia' using errcode = '42501';
  end if;
  if (tg_op = 'INSERT' and new.workout_lezione is not null)
     or (tg_op = 'UPDATE' and new.workout_lezione is distinct from old.workout_lezione) then
    raise exception 'il workout di una lezione lo decide il centro' using errcode = '42501';
  end if;
  if tg_op in ('UPDATE', 'DELETE') and old.lezione_id is not null
     and old.athlete_id is distinct from auth.uid()
     and not exists (select 1 from public.centro_lezioni l where l.id = old.lezione_id
                     and public.staff_centro(l.centro_id)) then
    raise exception 'riga di una lezione al centro' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'INSERT' or new.workout_id is distinct from old.workout_id then
    centro := public.centro_del_workout(new.workout_id);
    if centro is not null and not public.staff_centro(centro) then
      raise exception 'workout di un centro' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger athlete_workouts_lezione_valida
  before insert or update or delete on public.athlete_workouts
  for each row execute function public.athlete_workouts_lezione_valida();

-- Un workout non cambia autore dal client (salvo un admin), e si attacca a un
-- centro solo da chi ne è staff: altrimenti un coach del centro si prenderebbe
-- i workout dei colleghi, o uno esterno li farebbe modificare a un centro.
create or replace function public.workouts_centro_valido() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.creato_da is distinct from old.creato_da and not public.e_admin() then
    raise exception 'l''autore di un workout non si cambia' using errcode = '42501';
  end if;
  if new.centro_id is not null
     and (tg_op = 'INSERT' or new.centro_id is distinct from old.centro_id)
     and not public.staff_centro(new.centro_id) then
    raise exception 'centro non tuo' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger workouts_centro_valido
  before insert or update on public.workouts
  for each row execute function public.workouts_centro_valido();


-- ── 5. le policy ──────────────────────────────────────────────────────────
alter table public.centri              enable row level security;
alter table public.centro_membri       enable row level security;
alter table public.centro_classi       enable row level security;
alter table public.centro_lezioni      enable row level security;
alter table public.centro_prenotazioni enable row level security;
alter table public.centro_inviti       enable row level security;

-- Le scritture passano dalle funzioni: dal client si tolgono proprio.
revoke insert, update, delete on public.centri, public.centro_membri,
  public.centro_prenotazioni from anon, authenticated;
revoke insert, update on public.centro_inviti from anon, authenticated;
revoke all on public.centri, public.centro_membri, public.centro_classi,
  public.centro_lezioni, public.centro_prenotazioni, public.centro_inviti from anon;
-- Della lezione il client cambia solo l'annullamento e lo spostamento: il
-- workout passa da centro_assegna, che tiene allineate le righe degli atleti.
revoke insert, update, delete on public.centro_lezioni from authenticated;
grant update (annullata, ora, spostata) on public.centro_lezioni to authenticated;

create policy "centri dei membri" on public.centri
  for select to authenticated using (public.membro_centro(id));

create policy "centro_membri propria o dello staff" on public.centro_membri
  for select to authenticated
  using (utente_id = auth.uid() or public.staff_centro(centro_id));

create policy "centro_classi lettura membri" on public.centro_classi
  for select to authenticated using (public.membro_centro(centro_id));
create policy "centro_classi scrittura staff" on public.centro_classi
  for all to authenticated
  using (public.staff_centro(centro_id)) with check (public.staff_centro(centro_id));

create policy "centro_lezioni lettura membri" on public.centro_lezioni
  for select to authenticated using (public.membro_centro(centro_id));
create policy "centro_lezioni modifica staff" on public.centro_lezioni
  for update to authenticated
  using (public.staff_centro(centro_id)) with check (public.staff_centro(centro_id));

create policy "centro_prenotazioni proprie o dello staff" on public.centro_prenotazioni
  for select to authenticated
  using (atleta_id = auth.uid()
         or exists (select 1 from public.centro_lezioni l
                    where l.id = lezione_id and public.staff_centro(l.centro_id)));

create policy "centro_inviti dello staff" on public.centro_inviti
  for select to authenticated using (public.staff_centro(centro_id));
create policy "centro_inviti cancellazione staff" on public.centro_inviti
  for delete to authenticated using (public.staff_centro(centro_id));

-- In più a quella di oggi (in OR): lo staff del centro LEGGE le righe delle
-- lezioni dei suoi atleti, finché sono suoi.
create policy "athlete_workouts del centro" on public.athlete_workouts
  for select to authenticated
  using (lezione_id is not null and public.vedo_riga_centro(lezione_id, athlete_id));

-- Modifica e cancellazione: come oggi, più ogni coach del centro sui
-- workout del centro.
drop policy "workouts modifica staff" on public.workouts;
drop policy "workouts cancellazione staff" on public.workouts;
create policy "workouts modifica staff" on public.workouts
  for update to authenticated
  using (public.e_admin()
         or (public.e_staff() and creato_da = auth.uid())
         or (centro_id is not null and public.staff_centro(centro_id)))
  with check (public.e_staff());
create policy "workouts cancellazione staff" on public.workouts
  for delete to authenticated
  using (public.e_admin()
         or (public.e_staff() and creato_da = auth.uid())
         or (centro_id is not null and public.staff_centro(centro_id)));


-- ── 6. i permessi sulle funzioni ──────────────────────────────────────────
-- Il grant di default è a PUBLIC (anche anon): si toglie e si dà a chi serve.
revoke execute on function
  public.membro_centro(uuid), public.staff_centro(uuid), public.titolare_centro(uuid),
  public.atleta_attivo(uuid, uuid), public.vedo_riga_centro(uuid, uuid),
  public.centro_crea(text, text), public.centro_aggiungi_coach(uuid, text),
  public.centro_togli_membro(uuid, uuid), public.centro_rinnova(uuid, uuid, date),
  public.centro_atleti(uuid), public.centro_prenotati(uuid), public.centro_occupati(uuid, date, date),
  public.prenota(uuid), public.cancella_prenotazione(uuid),
  public.centro_assegna(uuid[], uuid), public.crea_invito_centro(uuid, text, date),
  public.info_invito_centro(text), public.riscatta_invito_centro(text),
  public.centro_genera_lezioni(uuid), public.centro_pulizia_giornaliera(),
  public.centro_del_workout(uuid)
  from public, anon;
-- Su Supabase le funzioni nuove hanno EXECUTE diretto anche ad `authenticated`
-- (default privileges): per quelle di servizio non basta toglierlo a PUBLIC.
-- atleta_attivo(c, u) direbbe a chiunque se un altro utente è iscritto e se è
-- sospeso: la usano solo le funzioni qui (come proprietario).
revoke execute on function public.centro_genera_lezioni(uuid), public.centro_pulizia_giornaliera(),
  public.atleta_attivo(uuid, uuid) from authenticated;
grant execute on function
  public.membro_centro(uuid), public.staff_centro(uuid), public.titolare_centro(uuid),
  public.vedo_riga_centro(uuid, uuid), public.centro_del_workout(uuid),
  public.centro_crea(text, text), public.centro_aggiungi_coach(uuid, text),
  public.centro_togli_membro(uuid, uuid), public.centro_rinnova(uuid, uuid, date),
  public.centro_atleti(uuid), public.centro_prenotati(uuid), public.centro_occupati(uuid, date, date),
  public.prenota(uuid), public.cancella_prenotazione(uuid),
  public.centro_assegna(uuid[], uuid), public.crea_invito_centro(uuid, text, date),
  public.info_invito_centro(text), public.riscatta_invito_centro(text)
  to authenticated;
-- La pagina del link si apre anche senza login.
grant execute on function public.info_invito_centro(text) to anon;
-- centro_genera_lezioni e centro_pulizia_giornaliera: solo il cron e i trigger.


-- ── 7. la pulizia della notte ─────────────────────────────────────────────
-- 00:20 UTC: dopo il backup (22:30), cleanup-expired-athletes (00:00) e lo
-- svuotamento del cestino (00:10).
select cron.schedule(
  'centro-lezioni',
  '20 0 * * *',
  $$select public.centro_pulizia_giornaliera()$$
);

commit;
