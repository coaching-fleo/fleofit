-- ═══════════════════════════════════════════════════════════════════════════
-- Quello che manca a tools/prova-centro/base-locale.sql per provare in locale
-- supabase/schema/registrazione_aperta_2026-12-09.sql con
-- tools/verifica-registrazione.sql. Si carica DOPO base-locale.sql
-- (tools/prova-registrazione/prova.sh). base-locale.sql resta com'è: la prova
-- del centro non deve cambiare.
--
-- ⚠️ SOLO per un Postgres usa e getta sul proprio computer. Mai su Supabase.
--
-- Contiene, copiati dai file dello schema (stessi nomi, stesso testo):
--   · le funzioni e le policy di multi_coach_2026-10-15.sql che base-locale non
--     ha (puo_scrivere_messaggi, e_mio_coach, utente_admin, elenco_staff,
--     assegna_coach col suo trigger, «staff scrittura admin», «coach_atleti
--     scrittura admin»);
--   · lo storage finto (storage.buckets, storage.objects con `owner`) e le policy
--     che in produzione ci SONO o si PRESUME ci siano (vedi sotto);
--   · scarpe_catalogo con le colonne che servono e le sue policy di
--     scarpe_2026-11-02.sql.
-- pdf_coach e le funzioni del codice invito si caricano dai loro file veri
-- (prova.sh), non da qui.
-- ═══════════════════════════════════════════════════════════════════════════

do $$ begin create role service_role nologin; exception when duplicate_object then null; end $$;
grant usage on schema public to service_role;

-- ── athletes: in produzione l'id NON è legato ad auth.users ─────────────────
-- Il coach crea gli atleti a mano (Atleti → «Nuovo atleta», Athletes.jsx) senza
-- passare un id: la riga prende un uuid nuovo che non è di nessun account.
-- base-locale.sql (per il centro) ha la chiave esterna; qui la si toglie.
alter table public.athletes drop constraint if exists athletes_id_fkey;
alter table public.athletes alter column id set default gen_random_uuid();

-- auth.users ha la data di creazione (la legge tools/conta-atleti-liberi.sql).
alter table auth.users add column if not exists created_at timestamptz not null default now();

-- ── l'account del revisore Apple: admin, con la sua scheda ──────────────────
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d1', 'demo@fleofit.it');
insert into public.staff (email, ruolo) values ('demo@fleofit.it', 'admin');
insert into public.athletes (id, name, surname) values ('00000000-0000-0000-0000-0000000000d1', 'Demo', 'Revisore');

-- ── funzioni di multi_coach che base-locale non ha ─────────────────────────
create function public.puo_scrivere_messaggi() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
$$;
create function public.e_mio_coach(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coach_atleti
                 where athlete_id = auth.uid() and coach_id = c)
$$;
create function public.utente_admin(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users x
                 join public.staff s on s.email = lower(x.email)
                 where x.id = u and s.ruolo = 'admin')
$$;
create function public.elenco_staff()
returns table(email text, ruolo text, user_id uuid, nome text)
language sql stable security definer set search_path = '' as $$
  select s.email, s.ruolo, u.id,
         nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), '')
  from public.staff s
  left join auth.users u on lower(u.email) = s.email
  left join public.athletes a on a.id = u.id
  where public.e_admin()
  order by s.ruolo, s.email
$$;
revoke execute on function public.puo_scrivere_messaggi(), public.e_mio_coach(uuid),
  public.utente_admin(uuid), public.elenco_staff() from public, anon;

create function public.assegna_coach() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  coach uuid;
begin
  if new.id = auth.uid() then
    select c.created_by into coach
    from public.invitation_codes c
    join auth.users u on u.id = c.created_by
    join public.staff s on s.email = lower(u.email)
    where c.used_by = new.id
    order by c.used_at desc nulls last
    limit 1;
  elsif public.e_staff() and not public.e_admin() then
    coach := auth.uid();
  end if;

  if coach is not null then
    insert into public.coach_atleti (athlete_id, coach_id)
    values (new.id, coach)
    on conflict (athlete_id, coach_id) do nothing;
  end if;
  return new;
end $$;
create trigger athletes_assegna_coach
  after insert on public.athletes
  for each row execute function public.assegna_coach();

create policy "staff scrittura admin" on public.staff
  for all to authenticated
  using (public.e_admin()) with check (public.e_admin());
create policy "coach_atleti scrittura admin" on public.coach_atleti
  for all to authenticated
  using (public.e_admin()) with check (public.e_admin());

-- ── storage finto ──────────────────────────────────────────────────────────
-- In produzione `storage.objects.owner` lo scrive l'API di Storage con l'id di
-- chi carica. Qui si scrive a mano (o prende auth.uid()).
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (
  id text primary key, name text, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  owner uuid default auth.uid(),
  created_at timestamptz default now(),
  unique (bucket_id, name)
);
grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
alter table storage.objects enable row level security;
-- Come su Supabase (storage.protect_delete, trigger protect_objects_delete): un
-- DELETE diretto su storage.objects si rifiuta, per ISTRUZIONE (anche se non
-- tocca nessuna riga), a meno di `storage.allow_delete_query = 'true'`. Il
-- codice d'errore vero non è noto: qui 42501, il caso peggiore (si confonde con
-- «permesso negato»), così la verifica deve reggere anche a quello.
create function storage.protect_delete() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('storage.allow_delete_query', true), 'false') <> 'true' then
    raise exception 'Direct deletion from storage tables is not allowed. Use the Storage API instead.'
      using errcode = '42501';
  end if;
  return null;
end $$;
create trigger protect_objects_delete before delete on storage.objects
  for each statement execute function storage.protect_delete();
insert into storage.buckets (id, name, public) values
  ('athlete-photos', 'athlete-photos', true),
  ('voice-notes', 'voice-notes', true),
  ('scarpe', 'scarpe', true);

-- ⚠️ PRESUNTE: le due policy globali che multi_coach_2026-10-15.sql §7 dice di
-- aver visto in produzione («per `public` con `true`»). Il nome è quello scritto
-- lì; il testo esatto va guardato con pg_policies (sezione 0 della migrazione).
create policy "consenti update a tutti" on storage.objects
  for update to public using (true);
create policy "consenti delete a tutti" on storage.objects
  for delete to public using (true);

-- I vocali, come li ha lasciati multi_coach_2026-10-15.sql §5.
create policy "Solo i coach possono caricare vocali" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'voice-notes' and public.e_staff());
create policy "Solo i coach possono aggiornare i vocali" on storage.objects
  for update to authenticated
  using (bucket_id = 'voice-notes' and public.e_staff());
create policy "Solo i coach possono eliminare i vocali" on storage.objects
  for delete to authenticated
  using (bucket_id = 'voice-notes' and public.e_staff());
-- ⚠️ PRESUNTA: una lettura dei vocali per chi ha l'account. Un UPDATE o un
-- DELETE con WHERE passa anche dalle policy SELECT, e `remove()` dell'API di
-- Storage (Home.jsx, il walkie-talkie) funziona: in produzione una lettura c'è.
-- Quale sia, lo dice pg_policies (sezione 0 della migrazione).
create policy "vocali lettura (copia locale)" on storage.objects
  for select to authenticated
  using (bucket_id = 'voice-notes');

-- ── scarpe_catalogo e il bucket `scarpe` (scarpe_2026-11-02.sql, ridotta) ───
create table public.scarpe_catalogo (
  id        uuid primary key default gen_random_uuid(),
  marca     text not null,
  modello   text not null,
  foto_url  text,
  creato_da uuid default auth.uid(),
  creato_at timestamptz default now()
);
grant all on public.scarpe_catalogo to anon, authenticated;
alter table public.scarpe_catalogo enable row level security;
create policy "scarpe_catalogo lettura" on public.scarpe_catalogo
  as permissive for select to authenticated
  using (true);
create policy "scarpe_catalogo staff" on public.scarpe_catalogo
  as permissive for all to authenticated
  using      (public.e_staff() and public.email_corrente() <> 'demo@fleofit.it')
  with check (public.e_staff() and public.email_corrente() <> 'demo@fleofit.it');

create policy "scarpe foto lettura" on storage.objects
  for select to authenticated
  using (bucket_id = 'scarpe');
create policy "scarpe foto insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it');
create policy "scarpe foto update" on storage.objects
  for update to authenticated
  using      (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it')
  with check (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it');
create policy "scarpe foto delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it');

-- mio_atleta con il TESTO di multi_coach_2026-10-15.sql §3 (quello di
-- produzione): base-locale ha la stessa regola su una riga sola, e la prova
-- dell'indietro confronta il testo delle funzioni.
create or replace function public.mio_atleta(atleta uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or exists (select 1 from public.coach_atleti
                 where athlete_id = atleta and coach_id = auth.uid())
$$;

-- ── messaggi_coach: tabella e policy di lettura come in produzione ─────────
-- (messaggi_coach_2026-10-15.sql + multi_coach_2026-10-15.sql §messaggi_coach).
create table public.messaggi_coach (
  id uuid primary key default gen_random_uuid(),
  testo text not null check (char_length(btrim(testo)) between 1 and 2000),
  fissato boolean not null default false,
  autore uuid references auth.users (id) on delete set null default auth.uid(),
  creato_at timestamptz not null default now(),
  modificato_at timestamptz,
  destinatari text not null default 'miei' check (destinatari in ('miei', 'tutti'))
);
alter table public.messaggi_coach enable row level security;
create policy "messaggi_coach lettura" on public.messaggi_coach
  for select to authenticated
  using (autore = auth.uid()
         or public.e_admin()
         or public.e_mio_coach(autore)
         or (destinatari = 'tutti' and public.utente_admin(autore)));
grant all on public.messaggi_coach to anon, authenticated;
