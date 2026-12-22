-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica delle SOGLIE DELL'ATLETA (supabase/schema/soglie_atleta_2026-12-21.sql).
-- Eseguire nell'SQL editor di Supabase DOPO aver applicato la migrazione.
-- 🔴 Prima: controllare che l'URL sia del progetto riyqtcssllupakjtoehj.
--
-- NON LASCIA TRACCE: ogni caso crea i suoi dati di prova, li prova come un
-- utente vero (ruolo `authenticated` + JWT finto, oppure `anon`) e poi annulla
-- tutto con un'eccezione «sentinella» (come tools/verifica-regole.sql).
-- Si può rieseguire quando si vuole, anche con soglie vere già scritte: ogni caso
-- toglie la riga dell'atleta che prova, dentro la parte che poi si annulla. Senza,
-- gli inserimenti si fermerebbero sulla chiave doppia, che non è un guasto.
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

-- Un rifiuto della RLS è SOLO lo stato 42501 (insufficient_privilege): qualsiasi
-- altro errore (chiave doppia, limiti…) non prova niente sulla policy e fa fallire il caso.
create or replace function pg_temp.deve_fallire(istruzione text, caso text) returns void
language plpgsql as $$
begin
  begin
    execute istruzione;
  exception
    when insufficient_privilege then return;
    when others then
      raise exception 'FALLITO: % (errore diverso dal rifiuto della policy: % %)', caso, sqlstate, sqlerrm;
  end;
  raise exception 'FALLITO: % (è riuscita, doveva essere rifiutata)', caso;
end $$;

-- Un valore fuori scala è rifiutato da un check (23514), non dalla policy.
create or replace function pg_temp.fuori_scala(istruzione text, caso text) returns void
language plpgsql as $$
begin
  begin
    execute istruzione;
  exception
    when check_violation then return;
    when others then
      raise exception 'FALLITO: % (errore diverso dal check: % %)', caso, sqlstate, sqlerrm;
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
    delete from public.soglie_atleta where athlete_id = at;  -- la riga vera, se c'è: torna con l'annullamento
    insert into public.coach_atleti (athlete_id, coach_id) values (at, c1) on conflict do nothing;
    perform pg_temp.come(c1, c1_email);
    insert into public.soglie_atleta (athlete_id, fc_max, passo_soglia_s)
      values (at, 190, 270) on conflict (athlete_id) do update
      set fc_max = excluded.fc_max, passo_soglia_s = excluded.passo_soglia_s;
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and fc_max = 190 and fc_soglia is null', at)) <> 1 then
      raise exception 'FALLITO: 1. il coach non rilegge quello che ha salvato';
    end if;
    -- 1-bis. aggiorna, non duplica
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 195)
      on conflict (athlete_id) do update set fc_max = excluded.fc_max;
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and fc_max = 195', at)) <> 1 then
      raise exception 'FALLITO: 1-bis. il secondo salvataggio non ha aggiornato la riga';
    end if;
    -- 1-quater. la firma la mette il server: la `da` (un uuid) mandata dal client è ignorata
    -- e l'upsert aggiorna aggiornato_il (messo prima nel passato, come se fosse vecchio)
    perform set_config('role', 'postgres', true);
    update public.soglie_atleta set aggiornato_il = now() - interval '1 day' where athlete_id = at;
    perform pg_temp.come(c1, c1_email);
    insert into public.soglie_atleta (athlete_id, fc_max, da, aggiornato_il)
      values (at, 196, gen_random_uuid(), now() - interval '5 days')
      on conflict (athlete_id) do update
      set fc_max = excluded.fc_max, da = excluded.da, aggiornato_il = excluded.aggiornato_il;
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and da = %L', at, c1)) <> 1 then
      raise exception 'FALLITO: 1-quater. `da` non è l''id di chi ha scritto';
    end if;
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and aggiornato_il > now() - interval ''1 minute''', at)) <> 1 then
      raise exception 'FALLITO: 1-quater. l''upsert non ha aggiornato aggiornato_il (o l''ha preso dal client)';
    end if;
    -- 1-ter. i limiti reggono
    perform pg_temp.fuori_scala(format('update public.soglie_atleta set fc_max = 300 where athlete_id = %L', at), '1-ter. FC massima fuori scala');
    perform pg_temp.fuori_scala(format('update public.soglie_atleta set fc_soglia = 200, fc_max = 190 where athlete_id = %L', at), '1-ter. soglia sopra la massima');
    perform pg_temp.fuori_scala(format('update public.soglie_atleta set passo_soglia_s = 90 where athlete_id = %L', at), '1-ter. passo fuori scala');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 2. il coach di un altro atleta non vede, non scrive, non modifica ──
  begin
    delete from public.soglie_atleta where athlete_id = at;  -- la riga vera, se c'è: torna con l'annullamento
    insert into public.coach_atleti (athlete_id, coach_id) values (at, c1) on conflict do nothing;
    perform pg_temp.come(c1, c1_email);
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 190);
    perform pg_temp.come(c2, c2_email);
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 2. il coach di un altro atleta legge le soglie';
    end if;
    if pg_temp.righe(format('update public.soglie_atleta set fc_max = 150 where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 2. il coach di un altro atleta ha modificato le soglie';
    end if;
    if pg_temp.righe(format('delete from public.soglie_atleta where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 2. il coach di un altro atleta ha cancellato le soglie';
    end if;
    -- l'insert va provato SENZA riga già presente, se no cade sulla chiave doppia
    perform set_config('role', 'postgres', true);
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and fc_max = 190', at)) <> 1 then
      raise exception 'FALLITO: 2. la riga del coach è cambiata';
    end if;
    delete from public.soglie_atleta where athlete_id = at;
    perform pg_temp.come(c2, c2_email);
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180)', at),
      '2. il coach di un altro atleta ha scritto le soglie');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 3. l'atleta legge la sua riga e non scrive ─────────────────────────
  begin
    delete from public.soglie_atleta where athlete_id = at;  -- la riga vera, se c'è: torna con l'annullamento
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
    -- 3-bis. e non ne scrive di nuove: tolgo la riga come postgres, se no l'insert cadrebbe sulla chiave doppia
    perform set_config('role', 'postgres', true);
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and fc_max = 190', at)) <> 1 then
      raise exception 'FALLITO: 3. la riga è cambiata per mano dell''atleta';
    end if;
    delete from public.soglie_atleta where athlete_id = at;
    perform pg_temp.come(at, at_email);
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180)', at),
      '3-bis. l''atleta ha scritto delle soglie');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 4. l'account demo, anche se ha l'atleta, non scrive ────────────────
  begin
    delete from public.soglie_atleta where athlete_id = at;  -- la riga vera, se c'è: torna con l'annullamento
    insert into public.coach_atleti (athlete_id, coach_id) values (at, d) on conflict do nothing;
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 190);  -- riga messa dal ruolo di servizio
    perform pg_temp.come(d, 'demo@fleofit.it');
    if pg_temp.righe(format('update public.soglie_atleta set fc_max = 150 where athlete_id = %L', at)) <> 0 then
      raise exception 'FALLITO: 4. il demo ha modificato delle soglie';
    end if;
    perform set_config('role', 'postgres', true);
    if pg_temp.conta(format('select 1 from public.soglie_atleta where athlete_id = %L and fc_max = 190', at)) <> 1 then
      raise exception 'FALLITO: 4. il valore è cambiato per mano del demo';
    end if;
    delete from public.soglie_atleta where athlete_id = at;
    perform pg_temp.come(d, 'demo@fleofit.it');
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180)', at),
      '4. il demo ha scritto delle soglie');
    -- 4-bis. nemmeno con un upsert (è quello che manda l'app)
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180) on conflict (athlete_id) do update set fc_max = excluded.fc_max', at),
      '4-bis. il demo ha scritto con un upsert');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 5. chi non ha un account non vede né scrive niente ─────────────────
  begin
    delete from public.soglie_atleta where athlete_id = at;  -- la riga vera, se c'è: torna con l'annullamento
    insert into public.soglie_atleta (athlete_id, fc_max) values (at, 190);
    perform pg_temp.come_anon();
    begin
      if pg_temp.conta('select 1 from public.soglie_atleta') <> 0 then
        raise exception 'FALLITO: 5. un anonimo legge delle soglie';
      end if;
    exception when insufficient_privilege then null;
    end;
    perform set_config('role', 'postgres', true);
    delete from public.soglie_atleta where athlete_id = at;
    perform pg_temp.come_anon();
    perform pg_temp.deve_fallire(format('insert into public.soglie_atleta (athlete_id, fc_max) values (%L, 180)', at),
      '5. un anonimo ha scritto delle soglie');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  raise notice 'TUTTI I CONTROLLI DELLE SOGLIE SONO PASSATI';
end $$;
