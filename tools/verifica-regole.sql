-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica delle REGOLE DEL REPORT (supabase/schema/regole_coach_2026-12-16.sql).
-- Eseguire nell'SQL editor di Supabase DOPO aver applicato la migrazione.
-- 🔴 Prima: controllare che l'URL sia del progetto riyqtcssllupakjtoehj.
--
-- NON LASCIA TRACCE: ogni caso crea i suoi dati di prova, li prova come un
-- utente vero (ruolo `authenticated` + JWT finto) e poi annulla tutto con
-- un'eccezione «sentinella» (come tools/verifica-team.sql).
--
-- Esito: alla fine compare `TUTTI I CONTROLLI DELLE REGOLE SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`.
--
-- Servono, fra i dati veri: due persone dello staff (un coach che non è il
-- demo, più un altro qualsiasi) e un atleta che non è staff.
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

create or replace function pg_temp.conta(sel text) returns int
language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || sel || ') x' into n;
  return n;
end $$;

do $$
declare
  c1 uuid; c1_email text;     -- un coach (non il demo)
  c2 uuid; c2_email text;     -- un altro dello staff
  at uuid; at_email text;     -- un atleta, non staff
  v record;
  n int;
begin
  -- ── 0. la tabella com'è stata applicata ────────────────────────────────
  select count(*) into n from pg_policies where schemaname = 'public' and tablename = 'regole_coach';
  if n <> 1 then raise exception 'FALLITO: 0. le policy di regole_coach sono %, dovrebbe essere una', n; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.regole_coach'::regclass) then
    raise exception 'FALLITO: 0. la RLS di regole_coach è spenta';
  end if;

  -- ── i dati veri da cui partire ─────────────────────────────────────────
  select u.id, s.email into c1, c1_email
    from public.staff s join auth.users u on lower(u.email) = s.email
   where s.ruolo = 'coach' and s.email <> 'demo@fleofit.it' limit 1;
  if c1 is null then raise exception 'Dati mancanti: serve un coach che non sia il demo'; end if;

  select u.id, s.email into c2, c2_email
    from public.staff s join auth.users u on lower(u.email) = s.email
   where u.id <> c1 order by (s.ruolo = 'admin') desc limit 1;
  if c2 is null then raise exception 'Dati mancanti: serve una seconda persona dello staff'; end if;

  select a.id, lower(u.email) into at, at_email
    from public.athletes a join auth.users u on u.id = a.id
   where a.deleted_at is null
     and not exists (select 1 from public.staff s where s.email = lower(u.email))
   limit 1;
  if at is null then raise exception 'Dati mancanti: serve un atleta che non sia staff'; end if;

  -- ── 1. il coach salva come fa l'app (upsert su «coach») e rilegge ──────
  begin
    perform pg_temp.come(c1, c1_email);
    insert into public.regole_coach (coach, aumento_massimo, spente)
      values (c1, 10, array['rpe']) on conflict (coach) do update
      set aumento_massimo = excluded.aumento_massimo, spente = excluded.spente, aggiornato_at = now();
    select * into v from public.regole_coach where coach = c1;
    if v.aumento_massimo <> 10 or v.spente <> array['rpe'] or v.acwr_alto <> 1.5 or v.giorni_trascurato <> 21 then
      raise exception 'FALLITO: 1. il coach non rilegge quello che ha salvato (o mancano i valori iniziali)';
    end if;
    -- 1-bis. di nuovo: la seconda volta aggiorna, non duplica
    insert into public.regole_coach (coach, aumento_massimo) values (c1, 20)
      on conflict (coach) do update set aumento_massimo = excluded.aumento_massimo;
    if pg_temp.conta(format('select 1 from public.regole_coach where coach = %L and aumento_massimo = 20', c1)) <> 1 then
      raise exception 'FALLITO: 1-bis. il secondo salvataggio non ha aggiornato la riga';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 2. un altro dello staff (anche admin) non vede né tocca la riga ────
  begin
    perform pg_temp.come(c1, c1_email);
    insert into public.regole_coach (coach) values (c1);
    perform pg_temp.come(c2, c2_email);
    if pg_temp.conta(format('select 1 from public.regole_coach where coach = %L', c1)) <> 0 then
      raise exception 'FALLITO: 2. un altro dello staff vede le regole del coach';
    end if;
    if pg_temp.righe(format('update public.regole_coach set aumento_massimo = 5 where coach = %L', c1)) <> 0 then
      raise exception 'FALLITO: 2. un altro dello staff ha cambiato le regole del coach';
    end if;
    if pg_temp.righe(format('delete from public.regole_coach where coach = %L', c1)) <> 0 then
      raise exception 'FALLITO: 2. un altro dello staff ha cancellato le regole del coach';
    end if;
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 3. nessuno scrive la riga di un altro ──────────────────────────────
  begin
    perform pg_temp.come(c2, c2_email);
    perform pg_temp.deve_fallire(format('insert into public.regole_coach (coach) values (%L)', c1),
      '3. lo staff ha scritto le regole a nome di un altro coach');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 4. un atleta non ha regole ─────────────────────────────────────────
  begin
    perform pg_temp.come(at, at_email);
    perform pg_temp.deve_fallire(format('insert into public.regole_coach (coach) values (%L)', at),
      '4. un atleta ha salvato delle regole');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  -- ── 5. i limiti dei valori reggono ─────────────────────────────────────
  begin
    perform pg_temp.come(c1, c1_email);
    perform pg_temp.deve_fallire(format('insert into public.regole_coach (coach, acwr_alto) values (%L, 3)', c1),
      '5. ACWR alto fuori scala');
    -- (ACWR basso sotto l'alto non si può violare: l'alto parte da 1,1, il basso arriva a 0,95.)
    perform pg_temp.deve_fallire(format('insert into public.regole_coach (coach, acwr_basso) values (%L, 0.3)', c1),
      '5. ACWR basso fuori scala');
    perform pg_temp.deve_fallire(format('insert into public.regole_coach (coach, aderenza_alta, aderenza_bassa) values (%L, 60, 70)', c1),
      '5. aderenza bassa sopra l''alta');
    perform pg_temp.deve_fallire(format('insert into public.regole_coach (coach, giorni_trascurato) values (%L, 3)', c1),
      '5. giorni per «trascurato» fuori scala');
    perform pg_temp.deve_fallire(format('insert into public.regole_coach (coach, spente) values (%L, array[''inventata''])', c1),
      '5. un''indicazione spenta che non esiste');
    raise exception 'SENTINELLA';
  exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  raise notice 'TUTTI I CONTROLLI DELLE REGOLE SONO PASSATI';
end $$;
