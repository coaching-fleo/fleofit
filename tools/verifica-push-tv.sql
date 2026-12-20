-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica di TOKEN PUSH e SESSIONI TV private
-- (supabase/schema/push_privato_2026-12-20.sql e tv_privata_2026-12-20.sql).
-- Eseguire nell'SQL editor di Supabase DOPO aver applicato le due migrazioni.
-- 🔴 Prima: controllare che l'URL sia del progetto riyqtcssllupakjtoehj.
--
-- NON LASCIA TRACCE: ogni caso crea i suoi dati di prova, li prova come un
-- utente vero (ruolo `authenticated` o `anon` + JWT finto) e poi annulla tutto
-- con un'eccezione «sentinella» (come tools/verifica-regole.sql).
--
-- Esito: alla fine compare `TUTTI I CONTROLLI DI PUSH E TV SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`.
--
-- Servono, fra i dati veri: due atleti che non sono staff, e un workout che il
-- primo non può leggere. Usa il codice TV «0000», che la TV non genera mai.
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function pg_temp.come(uid uuid, email text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'email', email, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.anonimo() returns void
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
  a1 uuid; a1_email text;     -- un atleta, non staff
  a2 uuid; a2_email text;     -- un altro atleta, non staff
  w_suo uuid;                 -- un workout assegnato ad a1
  w_altro uuid;               -- un workout che a1 non può leggere
  seg constant text := 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  j jsonb;
  n int;
  -- La migrazione push (push_privato) arriva dopo quella della TV: finché manca
  -- la sua funzione, le parti «push» si saltano con un avviso.
  push_fatta constant boolean := exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
                                          where s.nspname = 'public' and p.proname = 'push_registra');
begin
  -- ── 0. le policy come sono state applicate ─────────────────────────────
  if push_fatta and exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'push_subscriptions'
              and policyname in ('Enable all operations for authenticated users', 'Admins can view all subscriptions')) then
    raise exception 'FALLITO: 0. su push_subscriptions c''è ancora una policy aperta';
  end if;
  if exists (select 1 from pg_policies where schemaname = 'public'
              and (policyname in ('Permetti accesso globale a tv_sessions', 'workouts lettura TV')
                   or (tablename = 'tv_sessions' and 'anon' = any (roles)))) then
    raise exception 'FALLITO: 0. c''è ancora una policy della TV per chi non ha account';
  end if;

  -- ── i dati veri da cui partire ─────────────────────────────────────────
  select a.id, lower(u.email) into a1, a1_email
    from public.athletes a join auth.users u on u.id = a.id
   where a.deleted_at is null
     and not exists (select 1 from public.staff s where s.email = lower(u.email))
     and exists (select 1 from public.athlete_workouts aw where aw.athlete_id = a.id and aw.lezione_id is null)
   limit 1;
  if a1 is null then raise exception 'Dati mancanti: serve un atleta, non staff, con un workout assegnato'; end if;

  select a.id, lower(u.email) into a2, a2_email
    from public.athletes a join auth.users u on u.id = a.id
   where a.deleted_at is null and a.id <> a1
     and not exists (select 1 from public.staff s where s.email = lower(u.email))
   limit 1;
  if a2 is null then raise exception 'Dati mancanti: serve un secondo atleta che non sia staff'; end if;

  select aw.workout_id into w_suo from public.athlete_workouts aw
   where aw.athlete_id = a1 and aw.lezione_id is null limit 1;

  select w.id into w_altro from public.workouts w
   where w.centro_id is null
     and w.creato_da is distinct from a1 and w.athlete_id is distinct from a1
     and not exists (select 1 from public.athlete_workouts aw
                      where aw.athlete_id = a1 and (aw.workout_id = w.id or aw.workout_lezione = w.id))
     and not exists (select 1 from public.centri c where c.segnaposto_id = w.id)
   limit 1;
  if w_altro is null then raise exception 'Dati mancanti: serve un workout che il primo atleta non può leggere'; end if;

  if not push_fatta then
    raise notice 'SALTATO: push_privato non è ancora applicata, controllo solo la TV';
  else
  -- ── 1. push: nessuno legge i token degli altri ─────────────────────────
    begin
      perform pg_temp.come(a2, a2_email);
      perform public.push_registra('verifica-token-a2-0000000000', 'capacitor_ios', 'capacitor_ios');
      perform pg_temp.come(a1, a1_email);
      if pg_temp.conta(format('select 1 from public.push_subscriptions where user_id <> %L', a1)) <> 0 then
        raise exception 'FALLITO: 1. un atleta legge i token push di altri';
      end if;
      if pg_temp.righe(format('update public.push_subscriptions set user_id = %L where user_id = %L', a1, a2)) <> 0 then
        raise exception 'FALLITO: 1. un atleta si è preso il token push di un altro con un update';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
  
    -- ── 2. push: lo stesso telefono passa all'account che entra ────────────
    begin
      perform pg_temp.come(a1, a1_email);
      perform public.push_registra('verifica-token-telefono-000000', 'capacitor_ios', 'capacitor_ios');
      update public.push_subscriptions set badge_count = 7 where endpoint = 'verifica-token-telefono-000000';
      perform pg_temp.come(a2, a2_email);
      perform public.push_registra('verifica-token-telefono-000000', 'capacitor_ios', 'capacitor_ios');
      reset role;
      select count(*) into n from public.push_subscriptions
       where endpoint = 'verifica-token-telefono-000000' and user_id = a2 and badge_count = 0;
      if n <> 1 then raise exception 'FALLITO: 2. il token non è passato al secondo account (o il badge non è ripartito da zero)'; end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
  
    -- ── 3. push: senza account niente ──────────────────────────────────────
    begin
      perform pg_temp.anonimo();
      perform pg_temp.deve_fallire('select 1 from public.push_subscriptions', '3. chi non ha account legge push_subscriptions');
      perform pg_temp.deve_fallire($q$select public.push_registra('verifica-token-anon-00000', 'x', 'x')$q$,
        '3. chi non ha account registra un token');
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
  
  end if;

  -- ── 4. TV senza account: niente tabelle, solo le funzioni col segreto ──
  begin
    perform pg_temp.anonimo();
    perform pg_temp.deve_fallire('select 1 from public.tv_sessions', '4. chi non ha account legge tv_sessions');
    perform pg_temp.deve_fallire($q$insert into public.tv_sessions (code) values ('0000')$q$, '4. chi non ha account scrive tv_sessions');
    -- Zero righe, o nessun permesso sulla tabella: vanno bene tutti e due.
    begin
      n := pg_temp.conta('select 1 from public.workouts');
    exception when insufficient_privilege then
      n := 0;
    end;
    if n <> 0 then
      raise exception 'FALLITO: 4. chi non ha account legge dei workout';
    end if;
    if not public.tv_apri('0000', seg) then raise exception 'FALLITO: 4. la TV non apre la sessione'; end if;
    if not public.tv_apri('0000', seg) then raise exception 'FALLITO: 4. la TV non riapre la sua sessione'; end if;
    if public.tv_apri('0000', 'ffffffffffffffffffffffffffffffff') then
      raise exception 'FALLITO: 4. un''altra TV ha preso un codice attivo';
    end if;
    if public.tv_stato('0000', 'ffffffffffffffffffffffffffffffff') is not null then
      raise exception 'FALLITO: 4. tv_stato risponde a chi non ha il segreto';
    end if;
    if public.tv_stato('0000', seg) <> '{"workout": null}'::jsonb then
      raise exception 'FALLITO: 4. tv_stato non dice «niente in onda»';
    end if;
    perform pg_temp.deve_fallire(format($q$select public.tv_collega('0000', %L)$q$, w_suo), '4. chi non ha account manda un workout in TV');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 5. telefono: solo un workout che si può leggere ────────────────────
  begin
    perform pg_temp.anonimo();
    perform public.tv_apri('0000', seg);
    perform pg_temp.come(a1, a1_email);
    perform pg_temp.deve_fallire(format($q$select public.tv_collega('0000', %L)$q$, w_altro),
      '5. un atleta manda in TV un workout che non può leggere');
    perform pg_temp.deve_fallire(format($q$update public.tv_sessions set workout_id = %L where code = '0000'$q$, w_altro),
      '5. un atleta (app vecchia) mette in TV un workout che non può leggere');
    if not public.tv_collega('0000', w_suo) then raise exception 'FALLITO: 5. l''atleta non manda in TV il suo workout'; end if;
    perform pg_temp.anonimo();
    j := public.tv_stato('0000', seg);
    if (j -> 'workout' ->> 'id')::uuid is distinct from w_suo then
      raise exception 'FALLITO: 5. la TV non riceve il workout in onda';
    end if;
    if (select array_agg(k order by k) from jsonb_object_keys(j -> 'workout') k) <> array['coach_notes', 'id', 'sections', 'title'] then
      raise exception 'FALLITO: 5. tv_stato manda più campi di quelli che la TV mostra';
    end if;
    perform pg_temp.come(a1, a1_email);
    if not public.tv_scollega('0000') then raise exception 'FALLITO: 5. l''atleta non scollega la TV'; end if;
    perform pg_temp.anonimo();
    if public.tv_stato('0000', seg) <> '{"workout": null}'::jsonb then raise exception 'FALLITO: 5. scollegata, la TV mostra ancora il workout'; end if;
    perform public.tv_chiudi('0000', seg);
    reset role;
    if exists (select 1 from public.tv_sessions where code = '0000') then raise exception 'FALLITO: 5. tv_chiudi non ha tolto la sessione'; end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  if push_fatta then raise notice 'TUTTI I CONTROLLI DI PUSH E TV SONO PASSATI';
  else raise notice 'TUTTI I CONTROLLI DELLA TV SONO PASSATI (push da verificare dopo push_privato)'; end if;
end $$;
