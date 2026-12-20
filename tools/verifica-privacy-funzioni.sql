-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica di supabase/schema/privacy_funzioni_2026-12-20.sql
-- (team_scheda, challenge_classifica, cestino_voci).
-- Eseguire nell'SQL editor di Supabase DOPO aver applicato la migrazione.
-- 🔴 Prima: controllare che l'URL sia del progetto riyqtcssllupakjtoehj.
--
-- NON LASCIA TRACCE: ogni caso prova come un utente vero (ruolo
-- `authenticated` o `anon` + JWT finto) e poi annulla tutto con un'eccezione
-- «sentinella» (come tools/verifica-regole.sql). Anche l'interruttore della
-- challenge spento per la prova torna com'era.
--
-- Esito: alla fine compare `TUTTI I CONTROLLI DELLE FUNZIONI SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`. Un caso senza dati veri da
-- provare (nessun team con membri, nessun tempo, cestino vuoto) si salta con
-- un avviso `SALTATO`.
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

do $$
declare
  t uuid; coach uuid; coach_email text; at uuid; at_email text;
  adm uuid; adm_email text;
  j jsonb;
  n int; n_admin int;
  cv uuid; cv_coach uuid; cv_email text;
  chiavi_vecchie text[];
begin
  -- ── 1. team_scheda ─────────────────────────────────────────────────────
  select m.team_id, x.coach_id, m.atleta_id into t, coach, at
    from public.team_membri m join public.team x on x.id = m.team_id
   where m.stato = 'dentro'
     and exists (select 1 from public.coach_atleti ca where ca.coach_id = x.coach_id and ca.athlete_id = m.atleta_id)
   limit 1;
  if t is null then
    raise notice 'SALTATO 1: nessun team con un membro dentro';
  else
    select lower(email) into coach_email from auth.users where id = coach;
    select lower(email) into at_email from auth.users where id = at;
    begin
      perform pg_temp.come(at, at_email);
      j := public.team_scheda(t);
      if j is null then raise exception 'FALLITO: 1. il membro non legge la scheda del suo team'; end if;
      if exists (select 1 from jsonb_array_elements(j -> 'membri') m
                  where m ->> 'invitato_il' is not null or m ->> 'risposto_il' is not null) then
        raise exception 'FALLITO: 1. all''atleta arrivano ancora le date d''invito dei compagni';
      end if;
      perform pg_temp.come(coach, coach_email);
      j := public.team_scheda(t);
      if not exists (select 1 from jsonb_array_elements(j -> 'membri') m where m ->> 'invitato_il' is not null) then
        raise exception 'FALLITO: 1. al coach non arrivano le date d''invito';
      end if;
      perform pg_temp.anonimo();
      perform pg_temp.deve_fallire(format('select public.team_scheda(%L)', t), '1. chi non ha account chiama team_scheda');
      perform pg_temp.deve_fallire(format('select public.classifica_aperta(%L)', t), '1. chi non ha account chiama classifica_aperta');
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
  end if;

  -- ── 2. challenge_classifica ────────────────────────────────────────────
  select u.id, s.email into adm, adm_email
    from public.staff s join auth.users u on lower(u.email) = s.email
   where s.ruolo = 'admin' and s.email <> 'demo@fleofit.it' limit 1;
  select a.id, lower(u.email) into at, at_email
    from public.athletes a join auth.users u on u.id = a.id
   where a.deleted_at is null
     and not exists (select 1 from public.staff s where s.email = lower(u.email))
   limit 1;
  if adm is null or at is null then
    raise notice 'SALTATO 2: servono un admin (non il demo) e un atleta';
  elsif not exists (select 1 from public.challenge_risultati r
                      join public.athletes a on a.id = r.utente_id and a.deleted_at is null
                      left join public.challenge_persone p on p.utente_id = r.utente_id
                     where not r.nascosto and not coalesce(p.fuori_classifica, false)) then
    raise notice 'SALTATO 2: nessun tempo di un account in classifica';
  else
    begin
      -- 2a. a challenge accesa per tutti: chiavi salate per l'atleta, md5(id) per l'admin
      update public.funzioni_app set stato = 'tutti' where nome = 'challenge';
      -- Le chiavi di prima (md5 dell'account), calcolate prima di cambiare ruolo.
      select array_agg(md5(utente_id::text)) into chiavi_vecchie
        from public.challenge_risultati where utente_id is not null;
      perform pg_temp.come(at, at_email);
      select count(*) into n from (
        select chiave from public.challenge_classifica('uomo') union all select chiave from public.challenge_classifica('donna')) x
       where x.chiave = any (chiavi_vecchie);
      if n <> 0 then raise exception 'FALLITO: 2. all''atleta la chiave è ancora md5 dell''account'; end if;
      perform pg_temp.come(adm, adm_email);
      select count(*) into n_admin from (
        select chiave from public.challenge_classifica('uomo') union all select chiave from public.challenge_classifica('donna')) x
       where x.chiave = any (chiavi_vecchie);
      if n_admin = 0 then raise exception 'FALLITO: 2. all''admin non arriva più md5 dell''account (serve a «nascondi»)'; end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
    begin
      -- 2b. a challenge spenta: vuota per l'atleta, piena per l'admin
      update public.funzioni_app set stato = 'spenta' where nome = 'challenge';
      perform pg_temp.come(at, at_email);
      select (select count(*) from public.challenge_classifica('uomo')) + (select count(*) from public.challenge_classifica('donna')) into n;
      if n <> 0 then raise exception 'FALLITO: 2. a challenge spenta l''atleta legge la classifica'; end if;
      perform pg_temp.come(adm, adm_email);
      select (select count(*) from public.challenge_classifica('uomo')) + (select count(*) from public.challenge_classifica('donna')) into n;
      if n = 0 then raise exception 'FALLITO: 2. a challenge spenta l''admin non legge la classifica'; end if;
      perform pg_temp.anonimo();
      perform pg_temp.deve_fallire($q$select * from public.challenge_classifica('uomo')$q$, '2. chi non ha account legge la classifica');
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
    begin
      perform pg_temp.anonimo();
      perform pg_temp.deve_fallire('select sale from public.challenge_sale', '2. chi non ha account legge il sale');
      perform pg_temp.come(at, at_email);
      perform pg_temp.deve_fallire('select sale from public.challenge_sale', '2. un atleta legge il sale');
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
  end if;

  -- ── 3. cestino_voci ────────────────────────────────────────────────────
  select c.id, c.creato_da into cv, cv_coach from public.cestino_workout c
   where exists (select 1 from jsonb_array_elements(c.copia -> 'assegnazioni') a
                  where coalesce(a -> 'riga' ->> 'notes', '') <> '')
   limit 1;
  if cv is null then
    raise notice 'SALTATO 3: nessun workout nel cestino con delle note';
  else
    select lower(email) into cv_email from auth.users where id = cv_coach;
    begin
      perform pg_temp.come(cv_coach, cv_email);
      j := public.cestino_voci(cv);
      if exists (select 1 from jsonb_array_elements(j) v
                  where v ->> 'tipo' = 'assegnazione' and v ->> 'notes' is not null
                    and v ->> 'notes' !~ '^\[RPE:\s*\d+/10\]$') then
        raise exception 'FALLITO: 3. cestino_voci manda ancora il testo delle note';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;
  end if;

  raise notice 'TUTTI I CONTROLLI DELLE FUNZIONI SONO PASSATI';
end $$;
