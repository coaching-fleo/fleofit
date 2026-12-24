-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica: l'atleta corregge SOLO i suoi allenamenti liberi
-- (supabase/schema/workouts_liberi_atleta_2026-12-24.sql).
-- Eseguire nell'SQL editor di Supabase DOPO aver applicato la migrazione.
-- 🔴 Prima: controllare che l'URL sia del progetto riyqtcssllupakjtoehj.
--
-- NON LASCIA TRACCE: ogni caso crea i suoi dati di prova, li prova come un
-- utente vero (ruolo `authenticated` + JWT finto) e poi annulla tutto con
-- un'eccezione «sentinella» (come tools/verifica-regole.sql).
--
-- Esito: alla fine compare `TUTTI I CONTROLLI DEI LIBERI SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`.
--
-- Servono, fra i dati veri: un coach (non admin) e due atleti non staff.
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function pg_temp.come(uid uuid, email text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'email', email, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.deve_fallire(istruzione text, caso text) returns void
language plpgsql as $$
begin
  begin
    execute istruzione;
  exception when others then
    return;
  end;
  raise exception 'FALLITO: % (è riuscita, doveva fallire)', caso;
end $$;

create or replace function pg_temp.righe(istruzione text) returns int
language plpgsql as $$
declare n int;
begin
  execute istruzione;
  get diagnostics n = row_count;
  return n;
end $$;

do $$
declare
  c1 uuid; c1_email text;     -- un coach
  a1 uuid; a1_email text;     -- l'atleta
  a2 uuid; a2_email text;     -- un altro atleta
  w uuid;
  n int;
  libero constant jsonb := '{"category":"Custom","isAutonomous":true}';
begin
  -- ── 0. la policy com'è stata applicata ─────────────────────────────────
  select count(*) into n from pg_policies
   where schemaname = 'public' and tablename = 'workouts' and cmd = 'UPDATE'
     and policyname in ('workouts modifica staff', 'workouts modifica liberi propri');
  if n <> 2 then raise exception 'FALLITO: 0. le policy di modifica di workouts sono %, dovrebbero essere due', n; end if;

  -- ── i dati veri da cui partire ─────────────────────────────────────────
  select u.id, s.email into c1, c1_email
    from public.staff s join auth.users u on lower(u.email) = s.email
   where s.ruolo = 'coach' limit 1;
  if c1 is null then raise exception 'Dati mancanti: serve un coach'; end if;

  select a.id, lower(u.email) into a1, a1_email
    from public.athletes a join auth.users u on u.id = a.id
   where a.deleted_at is null
     and not exists (select 1 from public.staff s where s.email = lower(u.email))
   order by a.id limit 1;
  select a.id, lower(u.email) into a2, a2_email
    from public.athletes a join auth.users u on u.id = a.id
   where a.deleted_at is null and a.id <> a1
     and not exists (select 1 from public.staff s where s.email = lower(u.email))
   order by a.id limit 1;
  if a1 is null or a2 is null then raise exception 'Dati mancanti: servono due atleti che non siano staff'; end if;

  -- ── 1. l'atleta crea un libero e ne cambia titolo, giorno e durata ─────
  begin
    perform pg_temp.come(a1, a1_email);
    insert into public.workouts (title, date, sections) values ('Prova', current_date, libero) returning id into w;
    if pg_temp.righe(format('update public.workouts set title = %L, date = current_date + 1, sections = %L where id = %L',
         'Prova corretta', libero || '{"durataMin":70}', w)) <> 1 then
      raise exception 'FALLITO: 1. l''atleta non riesce a correggere il suo allenamento libero';
    end if;
    if not exists (select 1 from public.workouts where id = w and title = 'Prova corretta'
                     and date = current_date + 1 and sections ->> 'durataMin' = '70') then
      raise exception 'FALLITO: 1. la correzione non si rilegge';
    end if;
    -- 1-bis. cancellarlo resta dello staff
    if pg_temp.righe(format('delete from public.workouts where id = %L', w)) <> 0 then
      raise exception 'FALLITO: 1-bis. l''atleta ha cancellato la riga di workouts';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 2. un altro atleta non lo tocca ────────────────────────────────────
  begin
    perform pg_temp.come(a1, a1_email);
    insert into public.workouts (title, date, sections) values ('Prova', current_date, libero) returning id into w;
    perform pg_temp.come(a2, a2_email);
    if pg_temp.righe(format('update public.workouts set title = ''X'' where id = %L', w)) <> 0 then
      raise exception 'FALLITO: 2. un altro atleta ha cambiato l''allenamento libero';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 3. i workout del coach non si toccano, neanche se assegnati a lui ──
  begin
    perform set_config('request.jwt.claims', '', true);
    insert into public.workouts (title, date, sections, creato_da)
      values ('Prova coach', current_date, '{"category":"Hyrox","blocks":[]}', c1) returning id into w;
    insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
      values (a1, w, 'pending', current_date);
    perform pg_temp.come(a1, a1_email);
    if not exists (select 1 from public.workouts where id = w) then
      raise exception 'FALLITO: 3. l''atleta non vede il workout assegnato (il caso non prova niente)';
    end if;
    if pg_temp.righe(format('update public.workouts set title = ''X'' where id = %L', w)) <> 0 then
      raise exception 'FALLITO: 3. l''atleta ha cambiato un workout del coach';
    end if;
    -- 3-bis. nemmeno un libero inserito dal coach al posto suo
    perform set_config('role', 'none', true);
    update public.workouts set sections = libero where id = w;
    perform pg_temp.come(a1, a1_email);
    if pg_temp.righe(format('update public.workouts set title = ''X'' where id = %L', w)) <> 0 then
      raise exception 'FALLITO: 3-bis. l''atleta ha cambiato un libero inserito dal coach';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 4. il suo libero resta suo, e resta un libero ──────────────────────
  begin
    perform pg_temp.come(a1, a1_email);
    insert into public.workouts (title, date, sections) values ('Prova', current_date, libero) returning id into w;
    perform pg_temp.deve_fallire(format('update public.workouts set sections = ''{"category":"Hyrox"}'' where id = %L', w),
      '4. l''atleta ha trasformato il libero in una programmazione');
    perform pg_temp.deve_fallire(format('update public.workouts set creato_da = %L where id = %L', a2, w),
      '4. l''atleta ha cambiato l''autore');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 5. il coach modifica ancora i suoi ─────────────────────────────────
  begin
    perform pg_temp.come(c1, c1_email);
    insert into public.workouts (title, date, sections)
      values ('Prova coach', current_date, '{"category":"Hyrox","blocks":[]}') returning id into w;
    if pg_temp.righe(format('update public.workouts set title = ''Y'' where id = %L', w)) <> 1 then
      raise exception 'FALLITO: 5. il coach non modifica più i suoi workout';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  raise notice 'TUTTI I CONTROLLI DEI LIBERI SONO PASSATI';
end $$;
