-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica delle SOGLIE DELL'ATLETA (supabase/schema/soglie_atleta_2026-12-21.sql).
-- Eseguire nell'SQL editor di Supabase DOPO aver applicato la migrazione.
-- 🔴 Prima: controllare che l'URL sia del progetto riyqtcssllupakjtoehj.
--
-- NON LASCIA TRACCE: ogni caso crea i suoi dati di prova, li prova come un
-- utente vero (ruolo `authenticated` + JWT finto, oppure `anon`) e poi annulla
-- tutto con un'eccezione «sentinella» (come tools/verifica-regole.sql).
--
-- Esito: alla fine compare `TUTTI I CONTROLLI DELLE SOGLIE SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`.
--
-- Servono, fra i dati veri: un coach che non è il demo, un altro dello staff
-- (non admin, se c'è), un atleta che non è staff, e l'account demo@fleofit.it
-- in staff e in auth.users.
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function pg_temp.come(uid uuid, email text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'email', email, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.come_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('role', 'anon', true);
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

create or replace function pg_temp.conta(sel text) returns int
language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || sel || ') x' into n;
  return n;
end $$;

do $$
declare
  c1 uuid; c1_email text;     -- un coach (non il demo, non admin se possibile)
  c2 uuid; c2_email text;     -- un altro dello staff, che NON ha l'atleta
  d uuid;                     -- demo@fleofit.it
  at uuid; at_email text;     -- un atleta, non staff
  n int;
begin
  -- ── 0. la tabella com'è stata applicata ────────────────────────────────
  select count(*) into n from pg_policies where schemaname = 'public' and tablename = 'soglie_atleta';
  if n <> 3 then raise exception 'FALLITO: 0. le policy di soglie_atleta sono %, dovrebbero essere tre', n; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.soglie_atleta'::regclass) then
    raise exception 'FALLITO: 0. la RLS di soglie_atleta è spenta';
  end if;

  -- ── i dati veri da cui partire ─────────────────────────────────────────
  select u.id, s.email into c1, c1_email
    from public.staff s join auth.users u on lower(u.email) = s.email
   where s.ruolo = 'coach' and s.email <> 'demo@fleofit.it' limit 1;
  if c1 is null then raise exception 'Dati mancanti: serve un coach che non sia il demo'; end if;

  select u.id, s.email into c2, c2_email
    from public.staff s join auth.users u on lower(u.email) = s.email
   where u.id <> c1 and s.email <> 'demo@fleofit.it' and s.ruolo = 'coach' limit 1;
  if c2 is null then raise exception 'Dati mancanti: serve un secondo coach (non admin: un admin vede tutti gli atleti)'; end if;

  select u.id into d from auth.users u
   where lower(u.email) = 'demo@fleofit.it' and exists (select 1 from public.staff s where s.email = 'demo@fleofit.it');
  if d is null then raise exception 'Dati mancanti: demo@fleofit.it in staff e in auth.users'; end if;

  select a.id, lower(u.email) into at, at_email
    from public.athletes a join auth.users u on u.id = a.id
   where a.deleted_at is null
     and not exists (select 1 from public.staff s where s.email = lower(u.email))
     and not exists (select 1 from public.coach_atleti ca where ca.athlete_id = a.id and ca.coach_id = c2)
   limit 1;
  if at is null then raise exception 'Dati mancanti: serve un atleta che non sia staff e non del secondo coach'; end if;

  -- ── 1. il coach dell'atleta scrive e rilegge (upsert come fa l'app) ────
  begin
    insert into public.coach_atleti (athlete_id, coach_id) values (at, c1) on conflict do nothing;
    perform pg_temp.come(c1, c1_email);
    insert into public.soglie_atleta (athlete_id, fc_max, passo_soglia_s, da)
      values (at, 190, 270, 'Coach') on conflict (athlete_id) do update
      set fc_max = excluded.fc_max, passo_soglia_s = excluded.passo_soglia_s, da = excluded.da, aggiornato_il = now();
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and fc_max = 190 and fc_soglia is null', at)) <> 1 then
      raise exception 'FALLITO: 1. il coach non rilegge quello che ha salvato';
    end if;
    -- 1-bis. aggiorna, non duplica
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 195)
      on conflict (athlete_id) do update set fc_max = excluded.fc_max;
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and fc_max = 195', at)) <> 1 then
      raise exception 'FALLITO: 1-bis. il secondo salvataggio non ha aggiornato la riga';
    end if;
    -- 1-ter. i limiti reggono
    perform pg_temp.deve_fallire(format('update public.soglie_atleta set fc_max = 300 where athlete_id = %L', at), '1-ter. FC massima fuori scala');
    perform pg_temp.deve_fallire(format('update public.soglie_atleta set fc_soglia = 200, fc_max = 190 where athlete_id = %L', at), '1-ter. soglia sopra la massima');
    perform pg_temp.deve_fallire(format('update public.soglie_atleta set passo_soglia_s = 90 where athlete_id = %L', at), '1-ter. passo fuori scala');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 2. il coach di un altro atleta non vede, non scrive, non modifica ──
  begin
    insert into public.coach_atleti (athlete_id, coach_id) values (at, c1) on conflict do nothing;
    perform pg_temp.come(c1, c1_email);
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 190);
    perform pg_temp.come(c2, c2_email);
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 2. il coach di un altro atleta legge le soglie';
    end if;
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180)', at),
      '2. il coach di un altro atleta ha scritto le soglie');
    if pg_temp.righe(format('update public.soglie_atleta set fc_max = 150 where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 2. il coach di un altro atleta ha modificato le soglie';
    end if;
    if pg_temp.righe(format('delete from public.soglie_atleta where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 2. il coach di un altro atleta ha cancellato le soglie';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 3. l'atleta legge la sua riga e non scrive ─────────────────────────
  begin
    insert into public.coach_atleti (athlete_id, coach_id) values (at, c1) on conflict do nothing;
    perform pg_temp.come(c1, c1_email);
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 190);
    perform pg_temp.come(at, at_email);
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L', at)) <> 1 then
      raise exception 'FALLITO: 3. l''atleta non legge le sue soglie';
    end if;
    if pg_temp.righe(format('update public.soglie_atleta set fc_max = 150 where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 3. l''atleta ha modificato le sue soglie';
    end if;
    if pg_temp.righe(format('delete from public.soglie_atleta where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 3. l''atleta ha cancellato le sue soglie';
    end if;
    -- 3-bis. e non ne scrive di nuove (cancello prima la riga come coach)
    perform pg_temp.come(c1, c1_email);
    delete from public.soglie_atleta where athlete_id = at;  -- nessun delete dal client: riga ancora lì, va bene se 0
    perform pg_temp.come(at, at_email);
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180)', at),
      '3-bis. l''atleta ha scritto delle soglie');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 4. l'account demo, anche se ha l'atleta, non scrive ────────────────
  begin
    insert into public.coach_atleti (athlete_id, coach_id) values (at, d) on conflict do nothing;
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 190);  -- riga messa dal ruolo di servizio
    perform pg_temp.come(d, 'demo@fleofit.it');
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180)', at),
      '4. il demo ha scritto delle soglie');
    if pg_temp.righe(format('update public.soglie_atleta set fc_max = 150 where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 4. il demo ha modificato delle soglie';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 5. chi non ha un account non vede né scrive niente ─────────────────
  begin
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 190);
    perform pg_temp.come_anon();
    begin
      if pg_temp.conta('select 1 from public.soglie_atleta') <> 0 then
        raise exception 'FALLITO: 5. un anonimo legge delle soglie';
      end if;
    exception when insufficient_privilege then null;
    end;
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180)', at),
      '5. un anonimo ha scritto delle soglie');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  raise notice 'TUTTI I CONTROLLI DELLE SOGLIE SONO PASSATI';
end $$;
