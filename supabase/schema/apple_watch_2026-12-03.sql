-- ═══════════════════════════════════════════════════════════════════════════
-- apple_watch — gli allenamenti e le giornate letti da Salute (Apple Watch)
-- Scritta il 03/12/2026 · ⏳ DA APPLICARE A MANO dal committente (SQL editor).
-- Spec: docs/superpowers/specs/2026-12-03-apple-watch-design.md (§5.1).
--
-- 🔒 CLAUDE.md §0, regola 0-bis: sedicesima eccezione, sì esplicito del
-- committente in sessione (03/12/2026). Nessun altro SQL.
--
-- Migrazione QUASI additiva: due tabelle nuove (`apple_attivita`,
-- `apple_giornate`, gemelle di `garmin_attivita` e `garmin_giornate`) e una
-- riga in `funzioni_app`. ⚠️ In più ridefinisce due funzioni ESISTENTI del
-- cestino, `cestino_copia` e `ripristina_workout`: sono la copia integrale di
-- `cestino_workout_2026-11-19.sql`, con in più la sola chiave `apple` (accanto
-- a `garmin`) e il relativo update. Firma, security definer, search_path e
-- grant restano gli stessi.
--
-- Chi scrive e chi legge: l'atleta legge le sue righe, il suo coach quelle dei
-- suoi atleti (`mio_atleta`, per un admin vale sempre). Nessuna insert/delete
-- dall'app: scrive la Edge Function. Unica scrittura dall'app: l'abbinamento di
-- un'attività a un allenamento (`athlete_workout_id`, `abbinamento`).
--
-- Dopo: eseguire tools/verifica-apple.sql (deve finire senza errori).
--
-- Per tornare indietro: ripristinare le due funzioni dal file del cestino
-- (`create or replace` con le definizioni di cestino_workout_2026-11-19.sql),
-- poi:
--   delete from public.funzioni_app where nome = 'apple_watch';
--   drop table public.apple_giornate;
--   drop table public.apple_attivita;
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ── 1. apple_attivita ──────────────────────────────────────────────────────
create table public.apple_attivita (
  apple_id           text primary key,          -- UUID dell'HKWorkout
  athlete_id         uuid not null references public.athletes (id) on delete cascade,
  inizio             timestamptz not null,
  giorno             date not null,             -- giorno Europe/Rome dell'inizio
  tipo               text not null,             -- vocabolario di Garmin
  durata_s           integer,
  distanza_m         numeric,
  dati               jsonb not null default '{}', -- calorie, fc media/max, tipo Apple originale, app, indoor
  -- Se l'allenamento assegnato sparisce, l'attività resta (è un dato dell'orologio).
  athlete_workout_id uuid references public.athlete_workouts (id) on delete set null,
  abbinamento        text check (abbinamento in ('auto', 'atleta')),
  ricevuto_at        timestamptz not null default now()
);

create index apple_attivita_atleta_giorno on public.apple_attivita (athlete_id, giorno);

alter table public.apple_attivita enable row level security;

create policy "apple_attivita lettura" on public.apple_attivita
  as permissive for select to authenticated
  using (athlete_id = auth.uid() or public.mio_atleta(athlete_id));

-- Su Supabase una tabella nuova dà ALL a `authenticated`: si toglie tutto e si
-- ridà solo la lettura (scrive la Edge Function, mai il client).
revoke all on public.apple_attivita from anon, authenticated;
grant select on public.apple_attivita to authenticated;

-- L'abbinamento lo può correggere chi la vede, ma SOLO quelle due colonne:
-- il grant per colonna impedisce di toccare durata, distanza, dati…
grant update (athlete_workout_id, abbinamento) on public.apple_attivita to authenticated;

create policy "apple_attivita abbinamento" on public.apple_attivita
  as permissive for update to authenticated
  using      (athlete_id = auth.uid() or public.mio_atleta(athlete_id))
  with check (
    (athlete_id = auth.uid() or public.mio_atleta(athlete_id))
    -- L'allenamento abbinato deve essere dello STESSO atleta dell'attività.
    and (
      athlete_workout_id is null
      or exists (select 1 from public.athlete_workouts aw
                 where aw.id = athlete_workout_id
                   and aw.athlete_id = apple_attivita.athlete_id)
    )
  );

-- ── 2. apple_giornate ──────────────────────────────────────────────────────
create table public.apple_giornate (
  athlete_id    uuid not null references public.athletes (id) on delete cascade,
  giorno        date not null,
  giornata      jsonb,   -- passi, kcal attive, minuti di esercizio, FC a riposo
  sonno         jsonb,   -- ore, profondo/core/REM/sveglio
  hrv           jsonb,   -- media della notte (SDNN di Apple)
  aggiornato_at timestamptz not null default now(),
  primary key (athlete_id, giorno)
);

alter table public.apple_giornate enable row level security;

revoke all on public.apple_giornate from anon, authenticated;
grant select on public.apple_giornate to authenticated;

create policy "apple_giornate lettura" on public.apple_giornate
  as permissive for select to authenticated
  using (athlete_id = auth.uid() or public.mio_atleta(athlete_id));

-- ── 3. l'interruttore ──────────────────────────────────────────────────────
-- Parte accesa solo per gli admin; riga assente = funzione spenta.
insert into public.funzioni_app (nome, stato) values ('apple_watch', 'admin')
on conflict (nome) do nothing;

-- ── 4. il cestino sa delle attività Apple ──────────────────────────────────
create or replace function public.cestino_copia() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  nome  text;
  copia jsonb;
begin
  -- Allenamento libero (autore = un atleta, workout autonomo): fuori dal
  -- cestino. Il workout di un ex coach (autore non più staff, non autonomo)
  -- entra, e lo vedono gli admin.
  if old.creato_da is not null and not public.cestino_staff(old.creato_da)
     and coalesce(old.sections ->> 'isAutonomous', '') = 'true' then
    return old;
  end if;

  select coalesce(nullif(btrim(concat_ws(' ', a.name, a.surname)), ''), split_part(u.email, '@', 1))
    into nome
    from auth.users u left join public.athletes a on a.id = u.id
   where u.id = auth.uid();

  copia := jsonb_build_object(
    'workout', to_jsonb(old),
    'assegnazioni', coalesce((
      select jsonb_agg(jsonb_build_object(
               'riga', to_jsonb(aw),
               'nome_atleta', (select nullif(btrim(concat_ws(' ', a.name, a.surname)), '')
                                 from public.athletes a where a.id = aw.athlete_id),
               'note_estratte', coalesce((select jsonb_agg(to_jsonb(ne)) from public.note_estratte ne
                                           where ne.athlete_workout_id = aw.id), '[]'::jsonb),
               'scarpe_uso', coalesce((select jsonb_agg(to_jsonb(su)) from public.scarpe_uso su
                                        where su.athlete_workout_id = aw.id), '[]'::jsonb),
               'garmin', coalesce((select jsonb_agg(ga.garmin_id) from public.garmin_attivita ga
                                    where ga.athlete_workout_id = aw.id), '[]'::jsonb),
               'apple', coalesce((select jsonb_agg(aa.apple_id) from public.apple_attivita aa
                                   where aa.athlete_workout_id = aw.id), '[]'::jsonb)
             ) order by aw.created_at, aw.id)
        from public.athlete_workouts aw where aw.workout_id = old.id), '[]'::jsonb),
    'sfide', coalesce((
      select jsonb_agg(jsonb_build_object(
               'riga', to_jsonb(s),
               'nome_team', (select t.nome from public.team t where t.id = s.team_id),
               'risultati', coalesce((select jsonb_agg(to_jsonb(r)) from public.team_risultati r
                                       where r.sfida_id = s.id), '[]'::jsonb)
             ) order by s.data, s.id)
        from public.team_sfide s where s.workout_id = old.id), '[]'::jsonb),
    'team_evento', coalesce((select jsonb_agg(t.id) from public.team t where t.evento_id = old.id), '[]'::jsonb),
    'workout_logs', coalesce((select jsonb_agg(to_jsonb(l)) from public.workout_logs l
                               where l.workout_id = old.id), '[]'::jsonb)
  );

  -- Stesso id già nel cestino (eliminato, rimesso a mano, eliminato di nuovo):
  -- vale l'ultima copia.
  insert into public.cestino_workout
    (workout_id, titolo, data_workout, creato_da, eliminato_da, eliminato_da_nome, copia)
  values
    (old.id, coalesce(old.title, ''), old.date, old.creato_da, auth.uid(), nome, copia)
  on conflict (workout_id) do update
    set titolo = excluded.titolo, data_workout = excluded.data_workout,
        creato_da = excluded.creato_da, eliminato_da = excluded.eliminato_da,
        eliminato_da_nome = excluded.eliminato_da_nome, eliminato_il = now(),
        copia = excluded.copia;

  return old;
end $$;

create or replace function public.ripristina_workout(c uuid, assegnazioni uuid[], sfide uuid[])
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  r   public.cestino_workout;
  a   jsonb;
  s   jsonb;
  aw  uuid;
  ath uuid;
  sid uuid;
begin
  r := public.cestino_riga(c);
  -- Due tocchi insieme: il secondo aspetta il primo, poi non trova la riga.
  perform 1 from public.cestino_workout where id = c for update;
  if not found then raise exception 'cestino: non trovato' using errcode = 'P0002'; end if;

  if exists (select 1 from public.workouts w where w.id = r.workout_id) then
    raise exception 'cestino: id occupato';
  end if;

  insert into public.workouts
    select * from jsonb_populate_record(null::public.workouts, r.copia -> 'workout');

  for a in select * from jsonb_array_elements(r.copia -> 'assegnazioni') loop
    aw  := (a -> 'riga' ->> 'id')::uuid;
    ath := (a -> 'riga' ->> 'athlete_id')::uuid;
    continue when not (aw = any (coalesce(assegnazioni, '{}')));
    continue when public.cestino_motivo_atleta(ath) is not null;

    insert into public.athlete_workouts
      select * from jsonb_populate_record(null::public.athlete_workouts, a -> 'riga');
    insert into public.note_estratte
      select * from jsonb_populate_recordset(null::public.note_estratte, a -> 'note_estratte');
    insert into public.scarpe_uso
      select x.* from jsonb_populate_recordset(null::public.scarpe_uso, a -> 'scarpe_uso') x
       where exists (select 1 from public.scarpe_atleta sa where sa.id = x.scarpa_id);
    update public.garmin_attivita set athlete_workout_id = aw
     where athlete_workout_id is null
       and garmin_id in (select jsonb_array_elements_text(a -> 'garmin'));
    update public.apple_attivita set athlete_workout_id = aw
     where athlete_workout_id is null
       and apple_id in (select jsonb_array_elements_text(a -> 'apple'));
    insert into public.workout_logs
      select x.* from jsonb_populate_recordset(null::public.workout_logs, r.copia -> 'workout_logs') x
       where x.athlete_id = ath;
  end loop;

  for s in select * from jsonb_array_elements(r.copia -> 'sfide') loop
    sid := (s -> 'riga' ->> 'id')::uuid;
    continue when not (sid = any (coalesce(sfide, '{}')));
    continue when not exists (select 1 from public.team t where t.id = (s -> 'riga' ->> 'team_id')::uuid);

    -- team_risultati_regole rifiuta i risultati su una sfida chiusa: prima la
    -- sfida aperta, poi i risultati, poi si richiude. inserito_il diventa ora.
    insert into public.team_sfide
      select * from jsonb_populate_record(null::public.team_sfide, (s -> 'riga') - 'chiusa_il');
    insert into public.team_risultati
      select x.* from jsonb_populate_recordset(null::public.team_risultati, s -> 'risultati') x
       where exists (select 1 from public.athletes at where at.id = x.atleta_id);
    update public.team_sfide set chiusa_il = (s -> 'riga' ->> 'chiusa_il')::timestamptz
     where id = sid and s -> 'riga' ->> 'chiusa_il' is not null;
  end loop;

  update public.team set evento_id = r.workout_id
   where evento_id is null
     and id in (select (jsonb_array_elements_text(r.copia -> 'team_evento'))::uuid);

  delete from public.cestino_workout where id = c;
  return r.workout_id;
end $$;

-- Grant identici all'originale (create or replace li lascerebbe, ma si
-- riscrivono per non dipendere dallo stato di prima).
revoke execute on function public.cestino_copia(),
  public.ripristina_workout(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.ripristina_workout(uuid, uuid[], uuid[]) to authenticated;

commit;
