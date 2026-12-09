-- ═══════════════════════════════════════════════════════════════════════════
-- Una copia MINIMA del database di produzione, per provare in locale
-- supabase/schema/centro_2026-12-05.sql e tools/verifica-centro.sql
-- prima di toccare quello vero (CLAUDE.md §0, 0-bis: non c'è staging).
--
-- ⚠️ SOLO per un Postgres usa e getta sul proprio computer. Mai su Supabase.
--
-- Contiene quello che la migrazione del centro tocca o legge: gli schemi
-- `auth` e `cron` finti, i ruoli `anon`/`authenticated`, le tabelle di oggi
-- con le sole colonne che servono, e le funzioni e policy di
-- multi_coach_2026-10-15.sql + workout_tutti_hotmail_2026-10-26.sql.
-- Uso: tools/prova-centro/prova.sh
-- ═══════════════════════════════════════════════════════════════════════════

-- I ruoli valgono per tutto il server: alla seconda prova ci sono già.
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
-- Come su Supabase: anche le funzioni nuove hanno EXECUTE diretto ad anon e authenticated
-- (revocarlo a PUBLIC non basta).
alter default privileges in schema public grant execute on functions to anon, authenticated;

-- ── auth finto ─────────────────────────────────────────────────────────────
create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  aud text, role text
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

-- ── cron finto: registra soltanto ──────────────────────────────────────────
create schema cron;
create table cron.job (jobname text primary key, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$
  insert into cron.job values (n, s, c) on conflict (jobname) do update set schedule = s, command = c;
  select 1::bigint
$$;

-- ── tabelle di oggi (colonne ridotte) ──────────────────────────────────────
create table public.athletes (
  id uuid primary key references auth.users (id) on delete cascade,
  name text, surname text, notes text, deleted_at bigint
);
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  title text not null, date date not null, sections jsonb default '{}', coach_notes text,  -- date obbligatoria come in produzione (05/12/2026)
  athlete_id uuid,
  creato_da uuid references auth.users (id) on delete set null default auth.uid()
);
create table public.athlete_workouts (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid references public.athletes (id) on delete cascade,
  workout_id uuid references public.workouts (id) on delete cascade,
  status text default 'pending', completed_date date, notes text
);
create table public.invitation_codes (
  id uuid primary key default gen_random_uuid(),
  code text unique, is_active boolean default true,
  created_by uuid, used_by uuid, used_at timestamptz, used_by_email text
);
create table public.staff (
  email text primary key, ruolo text not null check (ruolo in ('admin', 'coach')),
  creato_at timestamptz not null default now()
);
create table public.coach_atleti (
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  coach_id uuid not null references auth.users (id) on delete restrict,
  creato_at timestamptz not null default now(),
  primary key (athlete_id, coach_id)
);
create table public.funzioni_app (
  nome text primary key,
  stato text not null default 'spenta' check (stato in ('spenta', 'admin', 'tutti')),
  aggiornato_at timestamptz not null default now()
);
create table public.tv_sessions (id uuid primary key default gen_random_uuid(), workout_id uuid);
grant all on all tables in schema public to anon, authenticated;

-- ── funzioni di oggi (copiate da multi_coach + workout_tutti_hotmail) ─────
create function public.email_corrente() returns text
language sql stable set search_path = '' as $$
  select lower(btrim(coalesce(auth.jwt() ->> 'email', '')))
$$;
create function public.e_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where email = public.email_corrente() and ruolo = 'admin')
$$;
create function public.e_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where email = public.email_corrente())
$$;
create function public.mio_atleta(atleta uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or exists (select 1 from public.coach_atleti where athlete_id = atleta and coach_id = auth.uid())
$$;
create function public.vedo_workout(w uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or public.email_corrente() = 'federico_leo@hotmail.it'
      or exists (select 1 from public.athlete_workouts aw
                 where aw.workout_id = w
                   and (aw.athlete_id = auth.uid() or public.mio_atleta(aw.athlete_id)))
$$;

-- ── policy di oggi sulle tabelle che il centro tocca ───────────────────────
alter table public.athletes enable row level security;
create policy "athletes proprio, del coach, admin" on public.athletes
  for all to authenticated
  using      (auth.uid() = id or public.mio_atleta(id))
  with check (auth.uid() = id or public.mio_atleta(id) or public.e_staff());

alter table public.athlete_workouts enable row level security;
create policy "athlete_workouts proprio, del coach, admin" on public.athlete_workouts
  for all to authenticated
  using      (auth.uid() = athlete_id or public.mio_atleta(athlete_id))
  with check ((auth.uid() = athlete_id or public.mio_atleta(athlete_id))
              and exists (select 1 from public.workouts w where w.id = workout_id));

alter table public.workouts enable row level security;
create policy "workouts lettura" on public.workouts
  for select to authenticated
  using (creato_da = auth.uid() or athlete_id = auth.uid() or public.vedo_workout(id));
create policy "workouts creazione" on public.workouts
  for insert to authenticated
  with check (public.e_admin()
              or (creato_da = auth.uid()
                  and (public.e_staff() or (sections ->> 'isAutonomous')::boolean = true)));
create policy "workouts modifica staff" on public.workouts
  for update to authenticated
  using (public.e_admin() or (public.e_staff() and creato_da = auth.uid()))
  with check (public.e_staff());
create policy "workouts cancellazione staff" on public.workouts
  for delete to authenticated
  using (public.e_admin() or (public.e_staff() and creato_da = auth.uid()));

alter table public.staff enable row level security;
create policy "staff lettura" on public.staff for select to authenticated
  using (email = public.email_corrente() or public.e_admin());
alter table public.coach_atleti enable row level security;
create policy "coach_atleti lettura" on public.coach_atleti for select to authenticated
  using (athlete_id = auth.uid() or coach_id = auth.uid() or public.e_admin());
alter table public.funzioni_app enable row level security;
create policy "funzioni_app lettura" on public.funzioni_app for select to authenticated using (true);

-- ── dati di partenza: quelli che verifica-centro.sql cerca fra i «veri» ───
-- (in produzione ci sono già: il coach federico_leo con i suoi atleti)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@prova.it'),
  ('00000000-0000-0000-0000-0000000000c1', 'federico_leo@hotmail.it');
insert into public.staff values ('admin@prova.it', 'admin', now()), ('federico_leo@hotmail.it', 'coach', now());
insert into public.athletes (id, name, surname) values
  ('00000000-0000-0000-0000-0000000000c1', 'Federico', 'Leo');
