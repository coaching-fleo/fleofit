-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica dei permessi di SCHELETRI (supabase/schema/scheletri_2026-12-16.sql).
-- Eseguire nell'SQL editor di Supabase DOPO aver applicato la migrazione.
--
-- NON LASCIA TRACCE: ogni caso crea i suoi dati, li prova come un utente vero
-- (ruolo `authenticated` + JWT finto) e poi annulla tutto con un'eccezione
-- «sentinella». Esito: `TUTTI I CONTROLLI DEGLI SCHELETRI SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`.
--
-- Servono, fra i dati veri: un coach (ruolo 'coach' in staff, non il demo), un
-- secondo membro dello staff (admin o coach) e un atleta (non staff).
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

create or replace function pg_temp.conta(sel text) returns int
language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || sel || ') x' into n;
  return n;
end $$;

do $$
declare
  a_id uuid; a_email text;     -- il coach A
  ad_id uuid; ad_email text;   -- un admin (se esiste)
  d_id uuid;                   -- demo@fleofit.it
  b_id uuid; b_email text;     -- un altro membro dello staff
  t_id uuid; t_email text;     -- un atleta (non staff)
  s uuid;
  sette jsonb := '[{"sedute":[]},{"sedute":[]},{"sedute":[]},{"sedute":[]},{"sedute":[]},{"sedute":[]},{"sedute":[]}]';
begin
  select u.id, s2.email into a_id, a_email
    from public.staff s2 join auth.users u on lower(u.email) = s2.email
   where s2.ruolo = 'coach' and s2.email <> 'demo@fleofit.it' limit 1;
  if a_id is null then raise exception 'Dati mancanti: serve un coach'; end if;
  select u.id, s2.email into b_id, b_email
    from public.staff s2 join auth.users u on lower(u.email) = s2.email
   where u.id <> a_id and s2.email <> 'demo@fleofit.it' limit 1;
  if b_id is null then raise exception 'Dati mancanti: serve un secondo membro dello staff'; end if;
  select a.id, lower(u.email) into t_id, t_email
    from public.athletes a join auth.users u on u.id = a.id
   where a.deleted_at is null and not exists (select 1 from public.staff x where x.email = lower(u.email)) limit 1;
  if t_id is null then raise exception 'Dati mancanti: serve un atleta'; end if;

  select u.id, s2.email into ad_id, ad_email
    from public.staff s2 join auth.users u on lower(u.email) = s2.email
   where s2.ruolo = 'admin' and s2.email <> 'demo@fleofit.it' and u.id <> a_id limit 1;
  select id into d_id from auth.users where lower(email) = 'demo@fleofit.it';

  -- 0. l'interruttore c'è e parte in stato admin
  if not exists (select 1 from public.funzioni_app where nome = 'scheletri') then
    raise exception 'FALLITO: 0. manca la riga scheletri di funzioni_app';
  end if;
  -- (Da rilanciare DOPO aver acceso gli scheletri a `tutti`? Questo caso allora si
  -- ferma: è voluto, la verifica è quella della migrazione appena applicata.)
  if not exists (select 1 from public.funzioni_app where nome = 'scheletri' and stato = 'admin') then
    raise exception 'FALLITO: 0. la riga scheletri di funzioni_app non è in stato admin';
  end if;

  -- 1. il coach scrive e rilegge il suo scheletro
  begin
    perform pg_temp.come(a_id, a_email);
    insert into public.scheletri (nome, giorni) values ('verifica 1', sette) returning id into s;
    if pg_temp.conta(format('select 1 from public.scheletri where id = %L', s)) <> 1 then
      raise exception 'FALLITO: 1. il coach non rilegge il suo scheletro';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- 2. un altro membro dello staff non vede quelli di A
  begin
    insert into public.scheletri (coach, nome, giorni) values (a_id, 'verifica 2', sette) returning id into s;
    perform pg_temp.come(b_id, b_email);
    if pg_temp.conta(format('select 1 from public.scheletri where id = %L', s)) <> 0 then
      raise exception 'FALLITO: 2. un altro coach vede lo scheletro di A';
    end if;
    perform pg_temp.deve_fallire(format(
      'insert into public.scheletri (coach, nome, giorni) values (%L, ''x'', %L)', a_id, sette),
      '2-bis. un altro coach scrive a nome di A');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- 3. l'atleta non vede niente e non scrive
  begin
    insert into public.scheletri (coach, nome, giorni) values (a_id, 'verifica 3', sette);
    perform pg_temp.come(t_id, t_email);
    if pg_temp.conta('select 1 from public.scheletri') <> 0 then
      raise exception 'FALLITO: 3. l''atleta vede degli scheletri';
    end if;
    perform pg_temp.deve_fallire(format(
      'insert into public.scheletri (coach, nome, giorni) values (%L, ''x'', %L)', t_id, sette),
      '3-bis. l''atleta scrive');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- 4. giorni di 6 voci rifiutato, e un nome vuoto o di 61 caratteri
  begin
    perform pg_temp.come(a_id, a_email);
    perform pg_temp.deve_fallire(
      'insert into public.scheletri (nome, giorni) values (''x'', ''[{"sedute":[]},{"sedute":[]},{"sedute":[]},{"sedute":[]},{"sedute":[]},{"sedute":[]}]'')',
      '4. giorni di 6 voci');
    perform pg_temp.deve_fallire(format('insert into public.scheletri (nome, giorni) values (%L, %L)', '   ', sette), '4-bis. nome vuoto');
    perform pg_temp.deve_fallire(format('insert into public.scheletri (nome, giorni) values (%L, %L)', repeat('a', 61), sette), '4-ter. nome di 61 caratteri');
    perform pg_temp.deve_fallire(format('insert into public.scheletri (nome, giorni) values (%L, ''{"a":1}'')', 'x'), '4-quater. giorni non è un array');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- 5. il coach proprietario modifica e cancella il suo scheletro
  begin
    perform pg_temp.come(a_id, a_email);
    insert into public.scheletri (nome, giorni) values ('verifica 5', sette) returning id into s;
    execute format('update public.scheletri set nome = ''verifica 5b'' where id = %L', s);
    if pg_temp.conta(format('select 1 from public.scheletri where id = %L and nome = ''verifica 5b''', s)) <> 1 then
      raise exception 'FALLITO: 5. il coach non riesce a modificare il suo scheletro';
    end if;
    execute format('delete from public.scheletri where id = %L', s);
    if pg_temp.conta(format('select 1 from public.scheletri where id = %L', s)) <> 0 then
      raise exception 'FALLITO: 5-bis. il coach non riesce a cancellare il suo scheletro';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- 6. l'atleta non modifica né cancella: zero righe toccate
  declare n int;
  begin
    insert into public.scheletri (coach, nome, giorni) values (a_id, 'verifica 6', sette) returning id into s;
    perform pg_temp.come(t_id, t_email);
    execute format('update public.scheletri set nome = ''x'' where id = %L', s);
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FALLITO: 6. l''atleta ha modificato uno scheletro'; end if;
    execute format('delete from public.scheletri where id = %L', s);
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FALLITO: 6-bis. l''atleta ha cancellato uno scheletro'; end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- 7. un admin vede solo i suoi scheletri, non quelli di A
  if ad_id is not null then
    begin
      insert into public.scheletri (coach, nome, giorni) values (a_id, 'verifica 7', sette) returning id into s;
      perform pg_temp.come(ad_id, ad_email);
      if pg_temp.conta(format('select 1 from public.scheletri where id = %L', s)) <> 0 then
        raise exception 'FALLITO: 7. un admin vede lo scheletro di un altro coach';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
  end if;

  -- 8. demo@fleofit.it (staff, il revisore Apple) scrive il suo scheletro
  if d_id is not null then
    begin
      perform pg_temp.come(d_id, 'demo@fleofit.it');
      insert into public.scheletri (nome, giorni) values ('verifica 8', sette);
      if pg_temp.conta('select 1 from public.scheletri') < 1 then
        raise exception 'FALLITO: 8. il demo non rilegge il suo scheletro';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
  end if;

  raise notice 'TUTTI I CONTROLLI DEGLI SCHELETRI SONO PASSATI';
end $$;
