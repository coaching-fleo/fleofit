--
-- PostgreSQL database dump
--

\restrict cO9xIlSFUIrvCMpu463onZhJ8r1pvpykozabSwWhnWZThD4xQehHhsScz5ULwuB

-- Dumped from database version 17.6
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: assegna_coach(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assegna_coach() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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


--
-- Name: atleta_del_coach_del_team(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.atleta_del_coach_del_team(t uuid, a uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.team x join public.coach_atleti ca on ca.coach_id = x.coach_id
                  where x.id = t and ca.athlete_id = a)
$$;


--
-- Name: cestino_copia(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cestino_copia() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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
                                    where ga.athlete_workout_id = aw.id), '[]'::jsonb)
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


--
-- Name: cestino_mio(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cestino_mio(creato uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.e_admin()
      or (creato is not null and public.cestino_staff(creato)
          and creato = auth.uid() and public.e_staff())
$$;


--
-- Name: cestino_motivo_atleta(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cestino_motivo_atleta(atleta uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select case
    when not exists (select 1 from public.athletes a where a.id = atleta and a.deleted_at is null)
      then 'atleta eliminato'
    when not public.mio_atleta(atleta)
      then 'non è più tra i tuoi atleti'
    else null
  end
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: cestino_workout; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cestino_workout (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    workout_id uuid NOT NULL,
    titolo text NOT NULL,
    data_workout date,
    creato_da uuid,
    eliminato_da uuid DEFAULT auth.uid(),
    eliminato_da_nome text,
    eliminato_il timestamp with time zone DEFAULT now() NOT NULL,
    copia jsonb NOT NULL
);


--
-- Name: cestino_riga(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cestino_riga(c uuid) RETURNS public.cestino_workout
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare r public.cestino_workout;
begin
  select * into r from public.cestino_workout where id = c;
  if not found or not public.cestino_mio(r.creato_da) then
    raise exception 'cestino: non trovato' using errcode = 'P0002';
  end if;
  return r;
end $$;


--
-- Name: cestino_staff(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cestino_staff(u uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from auth.users x
                 join public.staff s on s.email = lower(x.email)
                 where x.id = u)
$$;


--
-- Name: cestino_voci(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cestino_voci(c uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare r public.cestino_workout;
begin
  r := public.cestino_riga(c);
  return coalesce((
    select jsonb_agg(v order by ord)
      from (
        select 1 as ord, jsonb_build_object(
                 'tipo', 'assegnazione',
                 'id', a -> 'riga' ->> 'id',
                 'atleta', coalesce(a ->> 'nome_atleta', 'Atleta'),
                 'stato', a -> 'riga' ->> 'status',
                 'data', a -> 'riga' ->> 'completed_date',
                 -- Note e nota vocale solo di chi il coach vede ancora.
                 'notes', case when public.cestino_motivo_atleta((a -> 'riga' ->> 'athlete_id')::uuid) is null
                               then a -> 'riga' ->> 'notes' end,
                 'nota_vocale', public.cestino_motivo_atleta((a -> 'riga' ->> 'athlete_id')::uuid) is null
                                and coalesce(a -> 'riga' ->> 'voice_note_url', '') <> ''
                                and position('#deleted=' in a -> 'riga' ->> 'voice_note_url') = 0,
                 'ripristinabile', public.cestino_motivo_atleta((a -> 'riga' ->> 'athlete_id')::uuid) is null,
                 'motivo', public.cestino_motivo_atleta((a -> 'riga' ->> 'athlete_id')::uuid)
               ) as v
          from jsonb_array_elements(r.copia -> 'assegnazioni') a
        union all
        select 2, jsonb_build_object(
                 'tipo', 'sfida',
                 'id', s -> 'riga' ->> 'id',
                 'team', coalesce(s ->> 'nome_team', 'Team'),
                 'metrica', s -> 'riga' ->> 'metrica',
                 'ripristinabile', exists (select 1 from public.team t where t.id = (s -> 'riga' ->> 'team_id')::uuid),
                 'motivo', case when exists (select 1 from public.team t where t.id = (s -> 'riga' ->> 'team_id')::uuid)
                                then null else 'team sciolto' end
               )
          from jsonb_array_elements(r.copia -> 'sfide') s
      ) x
  ), '[]'::jsonb);
end $$;


--
-- Name: classifica_aperta(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.classifica_aperta(t uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce((select classifica_visibile from public.team where id = t), false)
$$;


--
-- Name: codice_invito_valido(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.codice_invito_valido(p_codice text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.invitation_codes c
     where c.code = p_codice and c.is_active = true and c.used_by is null
  );
$$;


--
-- Name: delete_expired_athletes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_expired_athletes() RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
  -- Elimina fisicamente gli atleti il cui deleted_at è più vecchio di 7 giorni (604800000 millisecondi)
  DELETE FROM public.athletes
  WHERE deleted_at IS NOT NULL
    AND (EXTRACT(EPOCH FROM NOW()) * 1000) - deleted_at >= 604800000;
END;
$$;


--
-- Name: delete_expired_voice_notes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_expired_voice_notes() RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
  row record;
  deleted_timestamp bigint;
  file_name text;
BEGIN
  FOR row IN 
    SELECT id, voice_note_url 
    FROM public.athlete_workouts 
    WHERE voice_note_url LIKE '%#deleted=%'
  LOOP
    BEGIN
      -- Estrai il timestamp esatto del momento in cui il coach ha cliccato "elimina"
      deleted_timestamp := (substring(row.voice_note_url from '#deleted=([0-9]+)'))::bigint;
      
      -- Se sono passate 24 ore (86.400.000 millisecondi)
      IF (EXTRACT(EPOCH FROM NOW()) * 1000) - deleted_timestamp >= 86400000 THEN
        -- Ricava il nome del file dal link ed elimina il flag "#deleted"
        file_name := split_part(split_part(row.voice_note_url, 'voice-notes/', 2), '?', 1);
        file_name := split_part(file_name, '#', 1);
        
        -- Distruggi fisicamente il file dallo Storage
        DELETE FROM storage.objects WHERE bucket_id = 'voice-notes' AND name = file_name;
        
        -- Pulisci la riga nel Database
        UPDATE public.athlete_workouts SET voice_note_url = NULL WHERE id = row.id;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Salta eventuali errori di lettura sulla singola riga
    END;
  END LOOP;
END;
$$;


--
-- Name: e_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.e_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.staff
                 where email = public.email_corrente() and ruolo = 'admin')
$$;


--
-- Name: e_mio_coach(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.e_mio_coach(c uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.coach_atleti
                 where athlete_id = auth.uid() and coach_id = c)
$$;


--
-- Name: e_staff(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.e_staff() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.staff where email = public.email_corrente())
$$;


--
-- Name: elenco_staff(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.elenco_staff() RETURNS TABLE(email text, ruolo text, user_id uuid, nome text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select s.email, s.ruolo, u.id,
         nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), '')
  from public.staff s
  left join auth.users u on lower(u.email) = s.email
  left join public.athletes a on a.id = u.id
  where public.e_admin()
  order by s.ruolo, s.email
$$;


--
-- Name: email_corrente(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.email_corrente() RETURNS text
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select lower(btrim(coalesce(auth.jwt() ->> 'email', '')))
$$;


--
-- Name: garmin_avvisa(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.garmin_avvisa() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  segreto text;
  nuovo   jsonb;
  vecchio jsonb;
begin
  -- In INSERT `old` √® null, in DELETE `new` √® null. IF e non CASE: plpgsql
  -- risolve tutti i campi di un'espressione, e `new.athlete_id` su `athletes`
  -- o `workouts` (che non ce l'hanno) farebbe fallire il trigger.
  if TG_OP <> 'DELETE' then
    if TG_TABLE_NAME = 'athlete_workouts' then
      nuovo := jsonb_build_object('id', new.id, 'athlete_id', new.athlete_id);
    else
      nuovo := jsonb_build_object('id', new.id);
    end if;
  end if;
  if TG_OP <> 'INSERT' then
    if TG_TABLE_NAME = 'athlete_workouts' then
      vecchio := jsonb_build_object('id', old.id, 'athlete_id', old.athlete_id);
    else
      vecchio := jsonb_build_object('id', old.id);
    end if;
  end if;

  select ds.decrypted_secret into segreto
  from vault.decrypted_secrets ds
  where ds.name = 'garmin_interno';

  perform net.http_post(
    url     := 'https://riyqtcssllupakjtoehj.supabase.co/functions/v1/' || TG_ARGV[0],
    body    := jsonb_build_object(
                 'type',       TG_OP,
                 'table',      TG_TABLE_NAME,
                 'record',     nuovo,
                 'old_record', vecchio
               ),
    headers := jsonb_build_object(
                 'Content-Type',     'application/json',
                 'x-garmin-interno', coalesce(segreto, '')
               ),
    timeout_milliseconds := 5000
  );
  return null; -- trigger AFTER: il valore di ritorno √® ignorato
end
$$;


--
-- Name: membro_team(uuid, text[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.membro_team(t uuid, stati text[]) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.team_membri m join public.team x on x.id = m.team_id
     where m.team_id = t and m.atleta_id = auth.uid() and m.stato = any (stati)
       and public.e_mio_coach(x.coach_id))
$$;


--
-- Name: mio_atleta(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.mio_atleta(atleta uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.e_admin()
      or exists (select 1 from public.coach_atleti
                 where athlete_id = atleta and coach_id = auth.uid())
$$;


--
-- Name: puo_scrivere_messaggi(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.puo_scrivere_messaggi() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
$$;


--
-- Name: ripristina_workout(uuid, uuid[], uuid[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ripristina_workout(c uuid, assegnazioni uuid[], sfide uuid[]) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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


--
-- Name: riscatta_codice_invito(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.riscatta_codice_invito(p_codice text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  io uuid := auth.uid();
begin
  if io is null or p_codice is null then
    return false;
  end if;

  update public.invitation_codes
     set used_by = io,
         used_at = now(),
         is_active = false,
         used_by_email = auth.jwt() ->> 'email'
   where code = p_codice and used_by is null and is_active = true;

  if found then
    return true;
  end if;

  return exists (
    select 1 from public.invitation_codes
     where code = p_codice and used_by = io
  );
end $$;


--
-- Name: rls_auto_enable(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


--
-- Name: stato_garmin(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.stato_garmin(atleta uuid) RETURNS TABLE(stato text, collegato_at timestamp with time zone, permessi text[], invia_workout boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select c.stato, c.collegato_at, c.permessi, c.invia_workout
  from public.garmin_collegamenti c
  where c.athlete_id = atleta
    and (atleta = auth.uid() or public.mio_atleta(atleta))
    and c.stato <> 'in_attesa'
$$;


--
-- Name: team_di_sfida(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.team_di_sfida(s uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select team_id from public.team_sfide where id = s
$$;


--
-- Name: team_membri_regole(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.team_membri_regole() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  uid uuid := auth.uid();
  t   public.team%rowtype;
begin
  -- SQL editor ed Edge Function (service role) non hanno un utente: fidati.
  if uid is null then return new; end if;

  if tg_op = 'UPDATE' and (new.team_id <> old.team_id or new.atleta_id <> old.atleta_id) then
    raise exception 'team_membri: non si sposta una riga';
  end if;

  select * into t from public.team where id = new.team_id;

  -- L'atleta risponde per sé.
  if uid = new.atleta_id and not public.team_mio(new.team_id) then
    if tg_op = 'INSERT' then
      raise exception 'team_membri: un atleta non si iscrive da solo';
    end if;
    if not ((old.stato = 'invitato' and new.stato in ('dentro', 'rifiutato'))
         or (old.stato = 'dentro'   and new.stato = 'uscito')) then
      raise exception 'team_membri: transizione non ammessa (% → %)', old.stato, new.stato;
    end if;
    if not public.e_mio_coach(t.coach_id) then
      raise exception 'team_membri: il team non è di un tuo coach';
    end if;
    if new.stato = 'dentro' and t.chiuso_il is not null then
      raise exception 'team_membri: il team è chiuso';
    end if;
    new.invitato_il := old.invitato_il;
    new.risposto_il := now();
    return new;
  end if;

  -- Il coach (o un admin) invita e reinvita. Mai «dentro».
  if t.chiuso_il is not null then
    raise exception 'team_membri: il team è chiuso';
  end if;
  if exists (select 1 from public.athletes a where a.id = new.atleta_id and a.deleted_at is not null) then
    raise exception 'team_membri: atleta eliminato';
  end if;
  if not public.atleta_del_coach_del_team(new.team_id, new.atleta_id) then
    raise exception 'team_membri: l''atleta non segue il coach del team';
  end if;
  if tg_op = 'INSERT' then
    if new.stato <> 'invitato' then
      raise exception 'team_membri: il coach può solo invitare';
    end if;
    new.invitato_il := now();
    new.risposto_il := null;
    return new;
  end if;
  if old.stato in ('rifiutato', 'uscito') and new.stato = 'invitato'
     and old.risposto_il <= now() - interval '3 days' then
    new.invitato_il := now();
    new.risposto_il := null;
    return new;
  end if;
  raise exception 'team_membri: transizione non ammessa (% → %)', old.stato, new.stato;
end $$;


--
-- Name: team_mio(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.team_mio(t uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.e_admin()
      or exists (select 1 from public.team x where x.id = t and x.coach_id = auth.uid())
$$;


--
-- Name: team_risultati_regole(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.team_risultati_regole() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  sf    public.team_sfide%rowtype;
  tetto numeric;
begin
  if tg_op = 'UPDATE' and (new.sfida_id <> old.sfida_id or new.atleta_id <> old.atleta_id) then
    raise exception 'team_risultati: non si sposta una riga';
  end if;
  select * into sf from public.team_sfide where id = new.sfida_id;
  if sf.chiusa_il is not null then
    raise exception 'team_risultati: la sfida è chiusa';
  end if;
  -- ⚠️ Il tetto si calcola PRIMA dell'if: in plpgsql la condizione di un `if`
  -- finisce al primo `then`, e un `case … when … then` lì dentro la tronca
  -- («syntax error at end of input», 09/11/2026).
  tetto := case sf.metrica
             when 'tempo' then 86400 when 'ripetizioni' then 10000
             when 'kg' then 100000 else 1000000 end;
  if new.valore > tetto then
    raise exception 'team_risultati: valore fuori misura per %', sf.metrica;
  end if;
  new.inserito_il := now();
  return new;
end $$;


--
-- Name: team_scheda(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.team_scheda(t uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  coach boolean := public.team_mio(t);
begin
  if not coach and not public.membro_team(t, array['invitato', 'dentro']) then
    return null;
  end if;
  return (
    select jsonb_build_object(
      'team', jsonb_build_object(
        'id', x.id, 'nome', x.nome, 'coach_id', x.coach_id, 'evento_id', x.evento_id,
        'classifica_visibile', x.classifica_visibile, 'chiuso_il', x.chiuso_il,
        'evento', (select jsonb_build_object('titolo', w.title, 'data', w.date)
                     from public.workouts w where w.id = x.evento_id)),
      'coach', jsonb_build_object('nome',
        coalesce((select btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, ''))
                    from public.athletes a where a.id = x.coach_id), 'Il tuo coach')),
      'membri', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'atleta_id', m.atleta_id, 'nome', a.name, 'cognome', a.surname,
                 'foto', a.photo_url, 'stato', m.stato,
                 'invitato_il', m.invitato_il, 'risposto_il', m.risposto_il)
               order by a.name)
          from public.team_membri m join public.athletes a on a.id = m.atleta_id
         where m.team_id = x.id
           and (coach or m.stato in ('invitato', 'dentro'))), '[]'::jsonb))
    from public.team x where x.id = t);
end $$;


--
-- Name: utente_admin(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.utente_admin(u uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from auth.users x
                 join public.staff s on s.email = lower(x.email)
                 where x.id = u and s.ruolo = 'admin')
$$;


--
-- Name: vedo_workout(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.vedo_workout(w uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select public.e_admin()
      or public.email_corrente() = 'federico_leo@hotmail.it'
      or exists (select 1 from public.athlete_workouts aw
                 where aw.workout_id = w
                   and (aw.athlete_id = auth.uid() or public.mio_atleta(aw.athlete_id)))
$$;


--
-- Name: athlete_photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_photos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    athlete_id uuid,
    url text NOT NULL,
    caption text,
    created_at timestamp without time zone DEFAULT now()
);


--
-- Name: athlete_workouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_workouts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    athlete_id uuid,
    workout_id uuid,
    completed_date date,
    status text DEFAULT 'pending'::text,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    voice_note_url text
);


--
-- Name: athletes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athletes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    surname text NOT NULL,
    birth_date date,
    weight numeric,
    height numeric,
    notes text,
    photo_url text,
    created_at timestamp without time zone DEFAULT now(),
    instagram_url text,
    strava_url text,
    deleted_at bigint
);


--
-- Name: coach_atleti; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coach_atleti (
    athlete_id uuid NOT NULL,
    coach_id uuid NOT NULL,
    creato_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: come_stai; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.come_stai (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    athlete_id uuid NOT NULL,
    giorno date NOT NULL,
    sonno smallint,
    energia smallint,
    dolori smallint,
    stress smallint,
    creato_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT come_stai_check CHECK ((COALESCE(sonno, energia, dolori, stress) IS NOT NULL)),
    CONSTRAINT come_stai_dolori_check CHECK (((dolori >= 1) AND (dolori <= 5))),
    CONSTRAINT come_stai_energia_check CHECK (((energia >= 1) AND (energia <= 5))),
    CONSTRAINT come_stai_sonno_check CHECK (((sonno >= 1) AND (sonno <= 5))),
    CONSTRAINT come_stai_stress_check CHECK (((stress >= 1) AND (stress <= 5)))
);


--
-- Name: funzioni_app; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.funzioni_app (
    nome text NOT NULL,
    stato text DEFAULT 'spenta'::text NOT NULL,
    aggiornato_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT funzioni_app_stato_check CHECK ((stato = ANY (ARRAY['spenta'::text, 'admin'::text, 'tutti'::text])))
);


--
-- Name: garmin_attivita; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.garmin_attivita (
    garmin_id text NOT NULL,
    athlete_id uuid NOT NULL,
    inizio timestamp with time zone NOT NULL,
    giorno date NOT NULL,
    tipo text NOT NULL,
    durata_s integer,
    distanza_m numeric,
    dati jsonb DEFAULT '{}'::jsonb NOT NULL,
    athlete_workout_id uuid,
    abbinamento text,
    ricevuto_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT garmin_attivita_abbinamento_check CHECK ((abbinamento = ANY (ARRAY['auto'::text, 'atleta'::text])))
);


--
-- Name: garmin_collegamenti; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.garmin_collegamenti (
    athlete_id uuid NOT NULL,
    garmin_user_id text,
    stato text DEFAULT 'in_attesa'::text NOT NULL,
    access_cifrato text,
    refresh_cifrato text,
    access_scade_at timestamp with time zone,
    refresh_scade_at timestamp with time zone,
    permessi text[] DEFAULT '{}'::text[] NOT NULL,
    invia_workout boolean DEFAULT true NOT NULL,
    consenso_versione smallint,
    consenso_at timestamp with time zone,
    collegato_at timestamp with time zone,
    pkce_state text,
    pkce_verifier text,
    pkce_ritorno text,
    pkce_at timestamp with time zone,
    aggiornato_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT garmin_collegamenti_stato_check CHECK ((stato = ANY (ARRAY['in_attesa'::text, 'attivo'::text, 'da_ricollegare'::text])))
);


--
-- Name: garmin_giornate; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.garmin_giornate (
    athlete_id uuid NOT NULL,
    giorno date NOT NULL,
    giornata jsonb,
    sonno jsonb,
    hrv jsonb,
    aggiornato_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: garmin_invii; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.garmin_invii (
    athlete_workout_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    garmin_workout_id text,
    garmin_schedule_id text,
    data date NOT NULL,
    stato text NOT NULL,
    errore text,
    aggiornato_at timestamp with time zone DEFAULT now() NOT NULL,
    firma text,
    CONSTRAINT garmin_invii_stato_check CHECK ((stato = ANY (ARRAY['inviato'::text, 'da_rifare'::text, 'errore'::text])))
);


--
-- Name: gruppi_atleti; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gruppi_atleti (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    coach uuid DEFAULT auth.uid() NOT NULL,
    nome text NOT NULL,
    atleti uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    creato_at timestamp with time zone DEFAULT now() NOT NULL,
    modificato_at timestamp with time zone,
    CONSTRAINT gruppi_atleti_nome_check CHECK (((char_length(btrim(nome)) >= 1) AND (char_length(btrim(nome)) <= 40)))
);


--
-- Name: invitation_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invitation_codes (
    id bigint NOT NULL,
    code text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    used_at timestamp with time zone,
    used_by uuid,
    used_by_email text,
    is_active boolean DEFAULT true NOT NULL
);


--
-- Name: invitation_codes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.invitation_codes ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.invitation_codes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: messaggi_coach; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messaggi_coach (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    testo text NOT NULL,
    fissato boolean DEFAULT false NOT NULL,
    autore uuid DEFAULT auth.uid(),
    creato_at timestamp with time zone DEFAULT now() NOT NULL,
    modificato_at timestamp with time zone,
    destinatari text DEFAULT 'miei'::text NOT NULL,
    CONSTRAINT messaggi_coach_destinatari_check CHECK ((destinatari = ANY (ARRAY['miei'::text, 'tutti'::text]))),
    CONSTRAINT messaggi_coach_testo_check CHECK (((char_length(btrim(testo)) >= 1) AND (char_length(btrim(testo)) <= 2000)))
);


--
-- Name: modelli_blocco; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.modelli_blocco (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    coach uuid DEFAULT auth.uid() NOT NULL,
    categoria text NOT NULL,
    nome text NOT NULL,
    contenuto jsonb NOT NULL,
    creato_at timestamp with time zone DEFAULT now() NOT NULL,
    modificato_at timestamp with time zone,
    CONSTRAINT modelli_blocco_categoria_check CHECK ((categoria = ANY (ARRAY['Hyrox'::text, 'Running'::text, 'Gym'::text]))),
    CONSTRAINT modelli_blocco_nome_check CHECK (((char_length(btrim(nome)) >= 1) AND (char_length(btrim(nome)) <= 80)))
);


--
-- Name: note_estratte; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.note_estratte (
    athlete_workout_id uuid NOT NULL,
    athlete_id uuid NOT NULL,
    data date,
    impronta text NOT NULL,
    versione smallint NOT NULL,
    estrazione jsonb NOT NULL,
    creato_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    title text NOT NULL,
    message text NOT NULL,
    route text,
    is_read boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: pdf_coach; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pdf_coach (
    coach_id uuid NOT NULL,
    nome_firma text,
    note_finali text,
    aggiornato_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pdf_coach_nome_firma_check CHECK (((nome_firma IS NULL) OR ((char_length(btrim(nome_firma)) >= 1) AND (char_length(btrim(nome_firma)) <= 60)))),
    CONSTRAINT pdf_coach_note_finali_check CHECK (((note_finali IS NULL) OR (char_length(note_finali) <= 600)))
);


--
-- Name: personal_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.personal_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    athlete_id uuid NOT NULL,
    exercise text NOT NULL,
    value text NOT NULL,
    date date NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);


--
-- Name: push_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    endpoint text NOT NULL,
    auth text NOT NULL,
    p256dh text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    badge_count integer DEFAULT 0
);


--
-- Name: scarpe_atleta; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scarpe_atleta (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    athlete_id uuid NOT NULL,
    catalogo_id uuid,
    marca text,
    modello text,
    km_iniziali numeric DEFAULT 0 NOT NULL,
    soglia_km numeric DEFAULT 700 NOT NULL,
    principale boolean DEFAULT false NOT NULL,
    ritirata_at timestamp with time zone,
    creato_at timestamp with time zone DEFAULT now(),
    CONSTRAINT scarpe_atleta_check CHECK (((catalogo_id IS NOT NULL) OR ((marca IS NOT NULL) AND (modello IS NOT NULL)))),
    CONSTRAINT scarpe_atleta_km_iniziali_check CHECK ((km_iniziali >= (0)::numeric)),
    CONSTRAINT scarpe_atleta_soglia_km_check CHECK ((soglia_km > (0)::numeric))
);


--
-- Name: scarpe_catalogo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scarpe_catalogo (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    marca text NOT NULL,
    modello text NOT NULL,
    tipo text,
    drop_mm numeric,
    livello text,
    ammortizzamento text,
    stabilita text,
    piastra text,
    peso_g integer,
    stack_mm numeric,
    uso text[],
    vita_km integer,
    url_ufficiale text,
    foto_url text,
    creato_da uuid DEFAULT auth.uid(),
    creato_at timestamp with time zone DEFAULT now(),
    CONSTRAINT scarpe_catalogo_ammortizzamento_check CHECK ((ammortizzamento = ANY (ARRAY['basso'::text, 'medio'::text, 'alto'::text, 'massimo'::text]))),
    CONSTRAINT scarpe_catalogo_drop_mm_check CHECK (((drop_mm >= (0)::numeric) AND (drop_mm <= (16)::numeric))),
    CONSTRAINT scarpe_catalogo_foto_url_check CHECK ((foto_url ~~ 'https://%'::text)),
    CONSTRAINT scarpe_catalogo_livello_check CHECK ((livello = ANY (ARRAY['principiante'::text, 'intermedio'::text, 'avanzato'::text]))),
    CONSTRAINT scarpe_catalogo_peso_g_check CHECK (((peso_g >= 100) AND (peso_g <= 500))),
    CONSTRAINT scarpe_catalogo_piastra_check CHECK ((piastra = ANY (ARRAY['nessuna'::text, 'nylon_tpu'::text, 'carbonio'::text]))),
    CONSTRAINT scarpe_catalogo_stabilita_check CHECK ((stabilita = ANY (ARRAY['neutra'::text, 'sostegno'::text]))),
    CONSTRAINT scarpe_catalogo_stack_mm_check CHECK (((stack_mm >= (10)::numeric) AND (stack_mm <= (60)::numeric))),
    CONSTRAINT scarpe_catalogo_tipo_check CHECK ((tipo = ANY (ARRAY['allenamento'::text, 'gara'::text, 'trail'::text, 'ammortizzata'::text]))),
    CONSTRAINT scarpe_catalogo_url_ufficiale_check CHECK ((url_ufficiale ~~ 'https://%'::text)),
    CONSTRAINT scarpe_catalogo_uso_check CHECK ((uso <@ ARRAY['lento'::text, 'ritmo'::text, 'ripetute'::text, 'gara'::text, 'trail'::text])),
    CONSTRAINT scarpe_catalogo_vita_km_check CHECK (((vita_km >= 200) AND (vita_km <= 2000)))
);


--
-- Name: scarpe_uso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scarpe_uso (
    athlete_workout_id uuid NOT NULL,
    scarpa_id uuid NOT NULL
);


--
-- Name: staff; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff (
    email text NOT NULL,
    ruolo text NOT NULL,
    creato_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT staff_email_check CHECK ((email = lower(btrim(email)))),
    CONSTRAINT staff_ruolo_check CHECK ((ruolo = ANY (ARRAY['admin'::text, 'coach'::text])))
);


--
-- Name: team; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nome text NOT NULL,
    coach_id uuid NOT NULL,
    evento_id uuid,
    classifica_visibile boolean DEFAULT false NOT NULL,
    creato_il timestamp with time zone DEFAULT now() NOT NULL,
    chiuso_il timestamp with time zone,
    CONSTRAINT team_nome_check CHECK (((char_length(btrim(nome)) >= 1) AND (char_length(btrim(nome)) <= 60)))
);


--
-- Name: team_membri; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_membri (
    team_id uuid NOT NULL,
    atleta_id uuid NOT NULL,
    stato text NOT NULL,
    invitato_il timestamp with time zone DEFAULT now() NOT NULL,
    risposto_il timestamp with time zone,
    CONSTRAINT team_membri_stato_check CHECK ((stato = ANY (ARRAY['invitato'::text, 'dentro'::text, 'rifiutato'::text, 'uscito'::text])))
);


--
-- Name: team_risultati; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_risultati (
    sfida_id uuid NOT NULL,
    atleta_id uuid NOT NULL,
    valore numeric NOT NULL,
    fonte text DEFAULT 'manuale'::text NOT NULL,
    inserito_il timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT team_risultati_fonte_check CHECK ((fonte = ANY (ARRAY['manuale'::text, 'garmin'::text]))),
    CONSTRAINT team_risultati_valore_check CHECK ((valore > (0)::numeric))
);


--
-- Name: team_sfide; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.team_sfide (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    workout_id uuid NOT NULL,
    metrica text NOT NULL,
    verso text NOT NULL,
    data date NOT NULL,
    chiusa_il timestamp with time zone,
    CONSTRAINT team_sfide_check CHECK ((verso =
CASE
    WHEN (metrica = 'tempo'::text) THEN 'minore'::text
    ELSE 'maggiore'::text
END)),
    CONSTRAINT team_sfide_metrica_check CHECK ((metrica = ANY (ARRAY['tempo'::text, 'ripetizioni'::text, 'kg'::text, 'distanza'::text]))),
    CONSTRAINT team_sfide_verso_check CHECK ((verso = ANY (ARRAY['minore'::text, 'maggiore'::text])))
);


--
-- Name: tv_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tv_sessions (
    code text NOT NULL,
    workout_id uuid,
    athlete_id uuid,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);


--
-- Name: workout_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workout_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    workout_id uuid,
    athlete_id uuid,
    date date NOT NULL,
    completed boolean DEFAULT false,
    athlete_notes text,
    created_at timestamp without time zone DEFAULT now()
);


--
-- Name: workouts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workouts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    date date NOT NULL,
    athlete_id uuid,
    sections jsonb DEFAULT '[]'::jsonb NOT NULL,
    coach_notes text,
    created_at timestamp without time zone DEFAULT now(),
    creato_da uuid DEFAULT auth.uid()
);


--
-- Name: athlete_photos athlete_photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_photos
    ADD CONSTRAINT athlete_photos_pkey PRIMARY KEY (id);


--
-- Name: athlete_workouts athlete_workouts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_workouts
    ADD CONSTRAINT athlete_workouts_pkey PRIMARY KEY (id);


--
-- Name: athletes athletes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athletes
    ADD CONSTRAINT athletes_pkey PRIMARY KEY (id);


--
-- Name: cestino_workout cestino_workout_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cestino_workout
    ADD CONSTRAINT cestino_workout_pkey PRIMARY KEY (id);


--
-- Name: cestino_workout cestino_workout_workout_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cestino_workout
    ADD CONSTRAINT cestino_workout_workout_id_key UNIQUE (workout_id);


--
-- Name: coach_atleti coach_atleti_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_atleti
    ADD CONSTRAINT coach_atleti_pkey PRIMARY KEY (athlete_id, coach_id);


--
-- Name: come_stai come_stai_athlete_id_giorno_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.come_stai
    ADD CONSTRAINT come_stai_athlete_id_giorno_key UNIQUE (athlete_id, giorno);


--
-- Name: come_stai come_stai_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.come_stai
    ADD CONSTRAINT come_stai_pkey PRIMARY KEY (id);


--
-- Name: funzioni_app funzioni_app_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.funzioni_app
    ADD CONSTRAINT funzioni_app_pkey PRIMARY KEY (nome);


--
-- Name: garmin_attivita garmin_attivita_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_attivita
    ADD CONSTRAINT garmin_attivita_pkey PRIMARY KEY (garmin_id);


--
-- Name: garmin_collegamenti garmin_collegamenti_garmin_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_collegamenti
    ADD CONSTRAINT garmin_collegamenti_garmin_user_id_key UNIQUE (garmin_user_id);


--
-- Name: garmin_collegamenti garmin_collegamenti_pkce_state_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_collegamenti
    ADD CONSTRAINT garmin_collegamenti_pkce_state_key UNIQUE (pkce_state);


--
-- Name: garmin_collegamenti garmin_collegamenti_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_collegamenti
    ADD CONSTRAINT garmin_collegamenti_pkey PRIMARY KEY (athlete_id);


--
-- Name: garmin_giornate garmin_giornate_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_giornate
    ADD CONSTRAINT garmin_giornate_pkey PRIMARY KEY (athlete_id, giorno);


--
-- Name: garmin_invii garmin_invii_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_invii
    ADD CONSTRAINT garmin_invii_pkey PRIMARY KEY (athlete_workout_id);


--
-- Name: gruppi_atleti gruppi_atleti_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gruppi_atleti
    ADD CONSTRAINT gruppi_atleti_pkey PRIMARY KEY (id);


--
-- Name: invitation_codes invitation_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invitation_codes
    ADD CONSTRAINT invitation_codes_code_key UNIQUE (code);


--
-- Name: invitation_codes invitation_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invitation_codes
    ADD CONSTRAINT invitation_codes_pkey PRIMARY KEY (id);


--
-- Name: messaggi_coach messaggi_coach_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messaggi_coach
    ADD CONSTRAINT messaggi_coach_pkey PRIMARY KEY (id);


--
-- Name: modelli_blocco modelli_blocco_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.modelli_blocco
    ADD CONSTRAINT modelli_blocco_pkey PRIMARY KEY (id);


--
-- Name: note_estratte note_estratte_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_estratte
    ADD CONSTRAINT note_estratte_pkey PRIMARY KEY (athlete_workout_id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: pdf_coach pdf_coach_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_coach
    ADD CONSTRAINT pdf_coach_pkey PRIMARY KEY (coach_id);


--
-- Name: personal_records personal_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_records
    ADD CONSTRAINT personal_records_pkey PRIMARY KEY (id);


--
-- Name: push_subscriptions push_subscriptions_endpoint_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);


--
-- Name: push_subscriptions push_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: scarpe_atleta scarpe_atleta_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scarpe_atleta
    ADD CONSTRAINT scarpe_atleta_pkey PRIMARY KEY (id);


--
-- Name: scarpe_catalogo scarpe_catalogo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scarpe_catalogo
    ADD CONSTRAINT scarpe_catalogo_pkey PRIMARY KEY (id);


--
-- Name: scarpe_uso scarpe_uso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scarpe_uso
    ADD CONSTRAINT scarpe_uso_pkey PRIMARY KEY (athlete_workout_id);


--
-- Name: staff staff_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_pkey PRIMARY KEY (email);


--
-- Name: team_membri team_membri_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_membri
    ADD CONSTRAINT team_membri_pkey PRIMARY KEY (team_id, atleta_id);


--
-- Name: team team_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team
    ADD CONSTRAINT team_pkey PRIMARY KEY (id);


--
-- Name: team_risultati team_risultati_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_risultati
    ADD CONSTRAINT team_risultati_pkey PRIMARY KEY (sfida_id, atleta_id);


--
-- Name: team_sfide team_sfide_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_sfide
    ADD CONSTRAINT team_sfide_pkey PRIMARY KEY (id);


--
-- Name: tv_sessions tv_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tv_sessions
    ADD CONSTRAINT tv_sessions_pkey PRIMARY KEY (code);


--
-- Name: workout_logs workout_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workout_logs
    ADD CONSTRAINT workout_logs_pkey PRIMARY KEY (id);


--
-- Name: workouts workouts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workouts
    ADD CONSTRAINT workouts_pkey PRIMARY KEY (id);


--
-- Name: cestino_workout_creato_da; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cestino_workout_creato_da ON public.cestino_workout USING btree (creato_da);


--
-- Name: cestino_workout_eliminato_il; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cestino_workout_eliminato_il ON public.cestino_workout USING btree (eliminato_il);


--
-- Name: coach_atleti_coach; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coach_atleti_coach ON public.coach_atleti USING btree (coach_id);


--
-- Name: come_stai_giorno; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX come_stai_giorno ON public.come_stai USING btree (giorno);


--
-- Name: garmin_attivita_atleta_giorno; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX garmin_attivita_atleta_giorno ON public.garmin_attivita USING btree (athlete_id, giorno);


--
-- Name: gruppi_atleti_coach; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX gruppi_atleti_coach ON public.gruppi_atleti USING btree (coach);


--
-- Name: messaggi_coach_creato; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX messaggi_coach_creato ON public.messaggi_coach USING btree (creato_at DESC);


--
-- Name: modelli_blocco_coach; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX modelli_blocco_coach ON public.modelli_blocco USING btree (coach, categoria);


--
-- Name: note_estratte_atleta; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX note_estratte_atleta ON public.note_estratte USING btree (athlete_id, data);


--
-- Name: scarpe_atleta_atleta; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX scarpe_atleta_atleta ON public.scarpe_atleta USING btree (athlete_id);


--
-- Name: scarpe_atleta_una_principale; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX scarpe_atleta_una_principale ON public.scarpe_atleta USING btree (athlete_id) WHERE (principale AND (ritirata_at IS NULL));


--
-- Name: scarpe_catalogo_nome; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX scarpe_catalogo_nome ON public.scarpe_catalogo USING btree (lower(marca), lower(modello));


--
-- Name: scarpe_uso_scarpa; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX scarpe_uso_scarpa ON public.scarpe_uso USING btree (scarpa_id);


--
-- Name: team_membri_atleta; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX team_membri_atleta ON public.team_membri USING btree (atleta_id);


--
-- Name: team_nome_per_coach; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX team_nome_per_coach ON public.team USING btree (coach_id, lower(btrim(nome)));


--
-- Name: team_sfide_team; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX team_sfide_team ON public.team_sfide USING btree (team_id, data);


--
-- Name: team_sfide_workout; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX team_sfide_workout ON public.team_sfide USING btree (workout_id);


--
-- Name: workouts_creato_da; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX workouts_creato_da ON public.workouts USING btree (creato_da);


--
-- Name: athletes athletes_assegna_coach; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER athletes_assegna_coach AFTER INSERT ON public.athletes FOR EACH ROW EXECUTE FUNCTION public.assegna_coach();


--
-- Name: workouts cestino_workout_copia; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER cestino_workout_copia BEFORE DELETE ON public.workouts FOR EACH ROW EXECUTE FUNCTION public.cestino_copia();


--
-- Name: athletes garmin_atleta_eliminato; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER garmin_atleta_eliminato AFTER UPDATE OF deleted_at ON public.athletes FOR EACH ROW WHEN (((old.deleted_at IS NULL) AND (new.deleted_at IS NOT NULL))) EXECUTE FUNCTION public.garmin_avvisa('garmin-auth');


--
-- Name: athlete_workouts garmin_invii_assegnazioni; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER garmin_invii_assegnazioni AFTER INSERT OR DELETE OR UPDATE ON public.athlete_workouts FOR EACH ROW EXECUTE FUNCTION public.garmin_avvisa('garmin-training');


--
-- Name: workouts garmin_invii_workout; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER garmin_invii_workout AFTER DELETE OR UPDATE ON public.workouts FOR EACH ROW EXECUTE FUNCTION public.garmin_avvisa('garmin-training');


--
-- Name: team_membri team_membri_regole; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER team_membri_regole BEFORE INSERT OR UPDATE ON public.team_membri FOR EACH ROW EXECUTE FUNCTION public.team_membri_regole();


--
-- Name: team_risultati team_risultati_regole; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER team_risultati_regole BEFORE INSERT OR UPDATE ON public.team_risultati FOR EACH ROW EXECUTE FUNCTION public.team_risultati_regole();


--
-- Name: athlete_photos athlete_photos_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_photos
    ADD CONSTRAINT athlete_photos_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: athlete_workouts athlete_workouts_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_workouts
    ADD CONSTRAINT athlete_workouts_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: athlete_workouts athlete_workouts_workout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_workouts
    ADD CONSTRAINT athlete_workouts_workout_id_fkey FOREIGN KEY (workout_id) REFERENCES public.workouts(id) ON DELETE CASCADE;


--
-- Name: coach_atleti coach_atleti_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_atleti
    ADD CONSTRAINT coach_atleti_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: coach_atleti coach_atleti_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_atleti
    ADD CONSTRAINT coach_atleti_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES auth.users(id) ON DELETE RESTRICT;


--
-- Name: come_stai come_stai_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.come_stai
    ADD CONSTRAINT come_stai_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: garmin_attivita garmin_attivita_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_attivita
    ADD CONSTRAINT garmin_attivita_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: garmin_attivita garmin_attivita_athlete_workout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_attivita
    ADD CONSTRAINT garmin_attivita_athlete_workout_id_fkey FOREIGN KEY (athlete_workout_id) REFERENCES public.athlete_workouts(id) ON DELETE SET NULL;


--
-- Name: garmin_collegamenti garmin_collegamenti_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_collegamenti
    ADD CONSTRAINT garmin_collegamenti_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: garmin_giornate garmin_giornate_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_giornate
    ADD CONSTRAINT garmin_giornate_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: garmin_invii garmin_invii_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.garmin_invii
    ADD CONSTRAINT garmin_invii_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: gruppi_atleti gruppi_atleti_coach_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gruppi_atleti
    ADD CONSTRAINT gruppi_atleti_coach_fkey FOREIGN KEY (coach) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: invitation_codes invitation_codes_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invitation_codes
    ADD CONSTRAINT invitation_codes_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: messaggi_coach messaggi_coach_autore_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messaggi_coach
    ADD CONSTRAINT messaggi_coach_autore_fkey FOREIGN KEY (autore) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: modelli_blocco modelli_blocco_coach_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.modelli_blocco
    ADD CONSTRAINT modelli_blocco_coach_fkey FOREIGN KEY (coach) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: note_estratte note_estratte_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_estratte
    ADD CONSTRAINT note_estratte_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: note_estratte note_estratte_athlete_workout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.note_estratte
    ADD CONSTRAINT note_estratte_athlete_workout_id_fkey FOREIGN KEY (athlete_workout_id) REFERENCES public.athlete_workouts(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pdf_coach pdf_coach_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_coach
    ADD CONSTRAINT pdf_coach_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: personal_records personal_records_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_records
    ADD CONSTRAINT personal_records_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: push_subscriptions push_subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: scarpe_atleta scarpe_atleta_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scarpe_atleta
    ADD CONSTRAINT scarpe_atleta_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: scarpe_atleta scarpe_atleta_catalogo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scarpe_atleta
    ADD CONSTRAINT scarpe_atleta_catalogo_id_fkey FOREIGN KEY (catalogo_id) REFERENCES public.scarpe_catalogo(id) ON DELETE SET NULL;


--
-- Name: scarpe_uso scarpe_uso_athlete_workout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scarpe_uso
    ADD CONSTRAINT scarpe_uso_athlete_workout_id_fkey FOREIGN KEY (athlete_workout_id) REFERENCES public.athlete_workouts(id) ON DELETE CASCADE;


--
-- Name: scarpe_uso scarpe_uso_scarpa_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scarpe_uso
    ADD CONSTRAINT scarpe_uso_scarpa_id_fkey FOREIGN KEY (scarpa_id) REFERENCES public.scarpe_atleta(id) ON DELETE CASCADE;


--
-- Name: team team_coach_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team
    ADD CONSTRAINT team_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: team team_evento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team
    ADD CONSTRAINT team_evento_id_fkey FOREIGN KEY (evento_id) REFERENCES public.workouts(id) ON DELETE SET NULL;


--
-- Name: team_membri team_membri_atleta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_membri
    ADD CONSTRAINT team_membri_atleta_id_fkey FOREIGN KEY (atleta_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: team_membri team_membri_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_membri
    ADD CONSTRAINT team_membri_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.team(id) ON DELETE CASCADE;


--
-- Name: team_risultati team_risultati_atleta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_risultati
    ADD CONSTRAINT team_risultati_atleta_id_fkey FOREIGN KEY (atleta_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: team_risultati team_risultati_sfida_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_risultati
    ADD CONSTRAINT team_risultati_sfida_id_fkey FOREIGN KEY (sfida_id) REFERENCES public.team_sfide(id) ON DELETE CASCADE;


--
-- Name: team_sfide team_sfide_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_sfide
    ADD CONSTRAINT team_sfide_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.team(id) ON DELETE CASCADE;


--
-- Name: team_sfide team_sfide_workout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.team_sfide
    ADD CONSTRAINT team_sfide_workout_id_fkey FOREIGN KEY (workout_id) REFERENCES public.workouts(id) ON DELETE CASCADE;


--
-- Name: tv_sessions tv_sessions_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tv_sessions
    ADD CONSTRAINT tv_sessions_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE CASCADE;


--
-- Name: tv_sessions tv_sessions_workout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tv_sessions
    ADD CONSTRAINT tv_sessions_workout_id_fkey FOREIGN KEY (workout_id) REFERENCES public.workouts(id) ON DELETE CASCADE;


--
-- Name: workout_logs workout_logs_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workout_logs
    ADD CONSTRAINT workout_logs_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: workout_logs workout_logs_workout_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workout_logs
    ADD CONSTRAINT workout_logs_workout_id_fkey FOREIGN KEY (workout_id) REFERENCES public.workouts(id) ON DELETE CASCADE;


--
-- Name: workouts workouts_athlete_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workouts
    ADD CONSTRAINT workouts_athlete_id_fkey FOREIGN KEY (athlete_id) REFERENCES public.athletes(id) ON DELETE SET NULL;


--
-- Name: workouts workouts_creato_da_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workouts
    ADD CONSTRAINT workouts_creato_da_fkey FOREIGN KEY (creato_da) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: push_subscriptions Admins can view all subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all subscriptions" ON public.push_subscriptions FOR SELECT TO authenticated USING (((auth.jwt() ->> 'email'::text) = ANY (ARRAY['coaching@federicoleo.it'::text, 'alessandro.patrone@hotmail.it'::text, 'federico_leo@hotmail.it'::text, 'federico.leo88@gmail.com'::text])));


--
-- Name: push_subscriptions Enable all operations for authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Enable all operations for authenticated users" ON public.push_subscriptions TO authenticated USING (true) WITH CHECK (true);


--
-- Name: tv_sessions Permetti accesso globale a tv_sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Permetti accesso globale a tv_sessions" ON public.tv_sessions USING (true) WITH CHECK (true);


--
-- Name: push_subscriptions Users can manage their own subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage their own subscriptions" ON public.push_subscriptions TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: notifications Users can view and update their own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view and update their own notifications" ON public.notifications USING ((auth.uid() = user_id));


--
-- Name: athlete_photos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.athlete_photos ENABLE ROW LEVEL SECURITY;

--
-- Name: athlete_photos athlete_photos proprio, del coach, admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "athlete_photos proprio, del coach, admin" ON public.athlete_photos TO authenticated USING (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id))) WITH CHECK (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id)));


--
-- Name: athlete_workouts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.athlete_workouts ENABLE ROW LEVEL SECURITY;

--
-- Name: athlete_workouts athlete_workouts proprio, del coach, admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "athlete_workouts proprio, del coach, admin" ON public.athlete_workouts TO authenticated USING (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id))) WITH CHECK ((((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id)) AND (EXISTS ( SELECT 1
   FROM public.workouts w
  WHERE (w.id = athlete_workouts.workout_id)))));


--
-- Name: athletes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.athletes ENABLE ROW LEVEL SECURITY;

--
-- Name: athletes athletes proprio, del coach, admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "athletes proprio, del coach, admin" ON public.athletes TO authenticated USING (((auth.uid() = id) OR public.mio_atleta(id))) WITH CHECK (((auth.uid() = id) OR public.mio_atleta(id) OR public.e_staff()));


--
-- Name: cestino_workout; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.cestino_workout ENABLE ROW LEVEL SECURITY;

--
-- Name: cestino_workout cestino_workout lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "cestino_workout lettura" ON public.cestino_workout FOR SELECT TO authenticated USING (public.cestino_mio(creato_da));


--
-- Name: coach_atleti; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.coach_atleti ENABLE ROW LEVEL SECURITY;

--
-- Name: coach_atleti coach_atleti lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "coach_atleti lettura" ON public.coach_atleti FOR SELECT TO authenticated USING (((athlete_id = auth.uid()) OR (coach_id = auth.uid()) OR public.e_admin()));


--
-- Name: coach_atleti coach_atleti scrittura admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "coach_atleti scrittura admin" ON public.coach_atleti TO authenticated USING (public.e_admin()) WITH CHECK (public.e_admin());


--
-- Name: invitation_codes codici cancellazione staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "codici cancellazione staff" ON public.invitation_codes FOR DELETE TO authenticated USING ((public.e_admin() OR (public.e_staff() AND (created_by = auth.uid()))));


--
-- Name: invitation_codes codici creazione staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "codici creazione staff" ON public.invitation_codes FOR INSERT TO authenticated WITH CHECK ((public.e_staff() AND (created_by = auth.uid())));


--
-- Name: invitation_codes codici lettura riscattato; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "codici lettura riscattato" ON public.invitation_codes FOR SELECT TO authenticated USING ((used_by = auth.uid()));


--
-- Name: invitation_codes codici lettura staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "codici lettura staff" ON public.invitation_codes FOR SELECT TO authenticated USING ((public.e_admin() OR (public.e_staff() AND (created_by = auth.uid()))));


--
-- Name: come_stai; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.come_stai ENABLE ROW LEVEL SECURITY;

--
-- Name: come_stai come_stai proprio, del coach, admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "come_stai proprio, del coach, admin" ON public.come_stai TO authenticated USING (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id))) WITH CHECK (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id)));


--
-- Name: funzioni_app; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.funzioni_app ENABLE ROW LEVEL SECURITY;

--
-- Name: funzioni_app funzioni_app admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "funzioni_app admin" ON public.funzioni_app TO authenticated USING ((public.e_admin() AND (public.email_corrente() <> 'demo@fleofit.it'::text))) WITH CHECK ((public.e_admin() AND (public.email_corrente() <> 'demo@fleofit.it'::text)));


--
-- Name: funzioni_app funzioni_app lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "funzioni_app lettura" ON public.funzioni_app FOR SELECT TO authenticated USING (true);


--
-- Name: garmin_attivita; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.garmin_attivita ENABLE ROW LEVEL SECURITY;

--
-- Name: garmin_attivita garmin_attivita abbinamento; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "garmin_attivita abbinamento" ON public.garmin_attivita FOR UPDATE TO authenticated USING (((athlete_id = auth.uid()) OR public.mio_atleta(athlete_id))) WITH CHECK ((((athlete_id = auth.uid()) OR public.mio_atleta(athlete_id)) AND ((athlete_workout_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.athlete_workouts aw
  WHERE ((aw.id = garmin_attivita.athlete_workout_id) AND (aw.athlete_id = garmin_attivita.athlete_id)))))));


--
-- Name: garmin_attivita garmin_attivita lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "garmin_attivita lettura" ON public.garmin_attivita FOR SELECT TO authenticated USING (((athlete_id = auth.uid()) OR public.mio_atleta(athlete_id)));


--
-- Name: garmin_collegamenti; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.garmin_collegamenti ENABLE ROW LEVEL SECURITY;

--
-- Name: garmin_giornate; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.garmin_giornate ENABLE ROW LEVEL SECURITY;

--
-- Name: garmin_giornate garmin_giornate lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "garmin_giornate lettura" ON public.garmin_giornate FOR SELECT TO authenticated USING (((athlete_id = auth.uid()) OR public.mio_atleta(athlete_id)));


--
-- Name: garmin_invii; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.garmin_invii ENABLE ROW LEVEL SECURITY;

--
-- Name: garmin_invii garmin_invii lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "garmin_invii lettura" ON public.garmin_invii FOR SELECT TO authenticated USING (((athlete_id = auth.uid()) OR public.mio_atleta(athlete_id)));


--
-- Name: gruppi_atleti; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gruppi_atleti ENABLE ROW LEVEL SECURITY;

--
-- Name: gruppi_atleti gruppi_atleti del coach; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "gruppi_atleti del coach" ON public.gruppi_atleti TO authenticated USING (((coach = auth.uid()) AND public.e_staff())) WITH CHECK (((coach = auth.uid()) AND public.e_staff()));


--
-- Name: invitation_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invitation_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: messaggi_coach; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.messaggi_coach ENABLE ROW LEVEL SECURITY;

--
-- Name: messaggi_coach messaggi_coach cancellazione; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "messaggi_coach cancellazione" ON public.messaggi_coach FOR DELETE TO authenticated USING ((public.puo_scrivere_messaggi() AND ((autore = auth.uid()) OR public.e_admin())));


--
-- Name: messaggi_coach messaggi_coach creazione; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "messaggi_coach creazione" ON public.messaggi_coach FOR INSERT TO authenticated WITH CHECK ((public.puo_scrivere_messaggi() AND (autore = auth.uid()) AND ((destinatari = 'miei'::text) OR public.e_admin())));


--
-- Name: messaggi_coach messaggi_coach lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "messaggi_coach lettura" ON public.messaggi_coach FOR SELECT TO authenticated USING (((autore = auth.uid()) OR public.e_admin() OR public.e_mio_coach(autore) OR ((destinatari = 'tutti'::text) AND public.utente_admin(autore))));


--
-- Name: messaggi_coach messaggi_coach modifica; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "messaggi_coach modifica" ON public.messaggi_coach FOR UPDATE TO authenticated USING ((public.puo_scrivere_messaggi() AND ((autore = auth.uid()) OR public.e_admin()))) WITH CHECK ((public.puo_scrivere_messaggi() AND ((autore = auth.uid()) OR public.e_admin()) AND ((destinatari = 'miei'::text) OR public.e_admin())));


--
-- Name: modelli_blocco; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.modelli_blocco ENABLE ROW LEVEL SECURITY;

--
-- Name: modelli_blocco modelli_blocco del coach; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "modelli_blocco del coach" ON public.modelli_blocco TO authenticated USING (((coach = auth.uid()) AND public.e_staff())) WITH CHECK (((coach = auth.uid()) AND public.e_staff()));


--
-- Name: note_estratte; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.note_estratte ENABLE ROW LEVEL SECURITY;

--
-- Name: note_estratte note_estratte del coach e admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "note_estratte del coach e admin" ON public.note_estratte TO authenticated USING ((public.e_staff() AND public.mio_atleta(athlete_id))) WITH CHECK ((public.e_staff() AND public.mio_atleta(athlete_id)));


--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: pdf_coach; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pdf_coach ENABLE ROW LEVEL SECURITY;

--
-- Name: pdf_coach pdf_coach lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "pdf_coach lettura" ON public.pdf_coach FOR SELECT TO authenticated USING (((coach_id = auth.uid()) OR public.e_staff() OR public.e_mio_coach(coach_id) OR (EXISTS ( SELECT 1
   FROM (public.athlete_workouts aw
     JOIN public.workouts w ON ((w.id = aw.workout_id)))
  WHERE ((aw.athlete_id = auth.uid()) AND (w.creato_da = pdf_coach.coach_id))))));


--
-- Name: pdf_coach pdf_coach scrittura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "pdf_coach scrittura" ON public.pdf_coach TO authenticated USING (((coach_id = auth.uid()) AND public.puo_scrivere_messaggi())) WITH CHECK (((coach_id = auth.uid()) AND public.puo_scrivere_messaggi()));


--
-- Name: personal_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.personal_records ENABLE ROW LEVEL SECURITY;

--
-- Name: personal_records personal_records proprio, del coach, admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "personal_records proprio, del coach, admin" ON public.personal_records TO authenticated USING (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id))) WITH CHECK (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id)));


--
-- Name: push_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: scarpe_atleta; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scarpe_atleta ENABLE ROW LEVEL SECURITY;

--
-- Name: scarpe_atleta scarpe_atleta lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "scarpe_atleta lettura" ON public.scarpe_atleta FOR SELECT TO authenticated USING (((athlete_id = auth.uid()) OR public.mio_atleta(athlete_id)));


--
-- Name: scarpe_atleta scarpe_atleta proprie; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "scarpe_atleta proprie" ON public.scarpe_atleta TO authenticated USING ((athlete_id = auth.uid())) WITH CHECK ((athlete_id = auth.uid()));


--
-- Name: scarpe_catalogo; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scarpe_catalogo ENABLE ROW LEVEL SECURITY;

--
-- Name: scarpe_catalogo scarpe_catalogo lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "scarpe_catalogo lettura" ON public.scarpe_catalogo FOR SELECT TO authenticated USING (true);


--
-- Name: scarpe_catalogo scarpe_catalogo staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "scarpe_catalogo staff" ON public.scarpe_catalogo TO authenticated USING ((public.e_staff() AND (public.email_corrente() <> 'demo@fleofit.it'::text))) WITH CHECK ((public.e_staff() AND (public.email_corrente() <> 'demo@fleofit.it'::text)));


--
-- Name: scarpe_uso; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scarpe_uso ENABLE ROW LEVEL SECURITY;

--
-- Name: scarpe_uso scarpe_uso lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "scarpe_uso lettura" ON public.scarpe_uso FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.scarpe_atleta s
  WHERE (s.id = scarpe_uso.scarpa_id))));


--
-- Name: scarpe_uso scarpe_uso proprie; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "scarpe_uso proprie" ON public.scarpe_uso TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.scarpe_atleta s
  WHERE ((s.id = scarpe_uso.scarpa_id) AND (s.athlete_id = auth.uid()))))) WITH CHECK (((EXISTS ( SELECT 1
   FROM public.scarpe_atleta s
  WHERE ((s.id = scarpe_uso.scarpa_id) AND (s.athlete_id = auth.uid())))) AND (EXISTS ( SELECT 1
   FROM public.athlete_workouts aw
  WHERE ((aw.id = scarpe_uso.athlete_workout_id) AND (aw.athlete_id = auth.uid()))))));


--
-- Name: staff; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

--
-- Name: staff staff lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "staff lettura" ON public.staff FOR SELECT TO authenticated USING (((email = public.email_corrente()) OR public.e_admin()));


--
-- Name: staff staff scrittura admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "staff scrittura admin" ON public.staff TO authenticated USING (public.e_admin()) WITH CHECK (public.e_admin());


--
-- Name: team; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.team ENABLE ROW LEVEL SECURITY;

--
-- Name: team team cancellazione; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team cancellazione" ON public.team FOR DELETE TO authenticated USING ((public.team_mio(id) AND public.puo_scrivere_messaggi()));


--
-- Name: team team creazione; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team creazione" ON public.team FOR INSERT TO authenticated WITH CHECK (((coach_id = auth.uid()) AND public.puo_scrivere_messaggi()));


--
-- Name: team team lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team lettura" ON public.team FOR SELECT TO authenticated USING ((public.team_mio(id) OR public.membro_team(id, ARRAY['invitato'::text, 'dentro'::text])));


--
-- Name: team team modifica; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team modifica" ON public.team FOR UPDATE TO authenticated USING ((public.team_mio(id) AND public.puo_scrivere_messaggi())) WITH CHECK ((public.team_mio(id) AND public.puo_scrivere_messaggi()));


--
-- Name: team_membri; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.team_membri ENABLE ROW LEVEL SECURITY;

--
-- Name: team_membri team_membri invito; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_membri invito" ON public.team_membri FOR INSERT TO authenticated WITH CHECK ((public.team_mio(team_id) AND public.puo_scrivere_messaggi() AND public.atleta_del_coach_del_team(team_id, atleta_id) AND (stato = 'invitato'::text)));


--
-- Name: team_membri team_membri lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_membri lettura" ON public.team_membri FOR SELECT TO authenticated USING ((public.team_mio(team_id) OR (atleta_id = auth.uid())));


--
-- Name: team_membri team_membri risposta; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_membri risposta" ON public.team_membri FOR UPDATE TO authenticated USING (((public.team_mio(team_id) AND public.puo_scrivere_messaggi()) OR (atleta_id = auth.uid()))) WITH CHECK (((public.team_mio(team_id) AND public.puo_scrivere_messaggi()) OR (atleta_id = auth.uid())));


--
-- Name: team_membri team_membri togli; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_membri togli" ON public.team_membri FOR DELETE TO authenticated USING ((public.team_mio(team_id) AND public.puo_scrivere_messaggi() AND (stato = ANY (ARRAY['invitato'::text, 'dentro'::text]))));


--
-- Name: team_risultati; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.team_risultati ENABLE ROW LEVEL SECURITY;

--
-- Name: team_risultati team_risultati cancellazione; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_risultati cancellazione" ON public.team_risultati FOR DELETE TO authenticated USING ((atleta_id = auth.uid()));


--
-- Name: team_risultati team_risultati correzione; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_risultati correzione" ON public.team_risultati FOR UPDATE TO authenticated USING ((atleta_id = auth.uid())) WITH CHECK (((atleta_id = auth.uid()) AND public.membro_team(public.team_di_sfida(sfida_id), ARRAY['dentro'::text])));


--
-- Name: team_risultati team_risultati inserimento; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_risultati inserimento" ON public.team_risultati FOR INSERT TO authenticated WITH CHECK (((atleta_id = auth.uid()) AND public.membro_team(public.team_di_sfida(sfida_id), ARRAY['dentro'::text])));


--
-- Name: team_risultati team_risultati lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_risultati lettura" ON public.team_risultati FOR SELECT TO authenticated USING (((atleta_id = auth.uid()) OR public.team_mio(public.team_di_sfida(sfida_id)) OR (public.membro_team(public.team_di_sfida(sfida_id), ARRAY['dentro'::text]) AND public.classifica_aperta(public.team_di_sfida(sfida_id)))));


--
-- Name: team_sfide; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.team_sfide ENABLE ROW LEVEL SECURITY;

--
-- Name: team_sfide team_sfide coach; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_sfide coach" ON public.team_sfide TO authenticated USING ((public.team_mio(team_id) AND public.puo_scrivere_messaggi())) WITH CHECK ((public.team_mio(team_id) AND public.puo_scrivere_messaggi()));


--
-- Name: team_sfide team_sfide lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "team_sfide lettura" ON public.team_sfide FOR SELECT TO authenticated USING ((public.team_mio(team_id) OR public.membro_team(team_id, ARRAY['dentro'::text])));


--
-- Name: tv_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tv_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: workout_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: workout_logs workout_logs proprio, del coach, admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "workout_logs proprio, del coach, admin" ON public.workout_logs TO authenticated USING (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id))) WITH CHECK (((auth.uid() = athlete_id) OR public.mio_atleta(athlete_id)));


--
-- Name: workouts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;

--
-- Name: workouts workouts cancellazione staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "workouts cancellazione staff" ON public.workouts FOR DELETE TO authenticated USING ((public.e_admin() OR (public.e_staff() AND (creato_da = auth.uid()))));


--
-- Name: workouts workouts creazione; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "workouts creazione" ON public.workouts FOR INSERT TO authenticated WITH CHECK ((public.e_admin() OR ((creato_da = auth.uid()) AND (public.e_staff() OR (((sections ->> 'isAutonomous'::text))::boolean = true)))));


--
-- Name: workouts workouts lettura; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "workouts lettura" ON public.workouts FOR SELECT TO authenticated USING (((creato_da = auth.uid()) OR (athlete_id = auth.uid()) OR public.vedo_workout(id)));


--
-- Name: workouts workouts lettura TV; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "workouts lettura TV" ON public.workouts FOR SELECT TO anon USING ((EXISTS ( SELECT 1
   FROM public.tv_sessions t
  WHERE (t.workout_id = workouts.id))));


--
-- Name: workouts workouts modifica staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "workouts modifica staff" ON public.workouts FOR UPDATE TO authenticated USING ((public.e_admin() OR (public.e_staff() AND (creato_da = auth.uid())))) WITH CHECK (public.e_staff());


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION assegna_coach(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.assegna_coach() TO anon;
GRANT ALL ON FUNCTION public.assegna_coach() TO authenticated;
GRANT ALL ON FUNCTION public.assegna_coach() TO service_role;


--
-- Name: FUNCTION atleta_del_coach_del_team(t uuid, a uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.atleta_del_coach_del_team(t uuid, a uuid) TO anon;
GRANT ALL ON FUNCTION public.atleta_del_coach_del_team(t uuid, a uuid) TO authenticated;
GRANT ALL ON FUNCTION public.atleta_del_coach_del_team(t uuid, a uuid) TO service_role;


--
-- Name: FUNCTION cestino_copia(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cestino_copia() FROM PUBLIC;
GRANT ALL ON FUNCTION public.cestino_copia() TO authenticated;
GRANT ALL ON FUNCTION public.cestino_copia() TO service_role;


--
-- Name: FUNCTION cestino_mio(creato uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cestino_mio(creato uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cestino_mio(creato uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cestino_mio(creato uuid) TO service_role;


--
-- Name: FUNCTION cestino_motivo_atleta(atleta uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cestino_motivo_atleta(atleta uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cestino_motivo_atleta(atleta uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cestino_motivo_atleta(atleta uuid) TO service_role;


--
-- Name: TABLE cestino_workout; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.cestino_workout TO service_role;


--
-- Name: COLUMN cestino_workout.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.cestino_workout TO authenticated;


--
-- Name: COLUMN cestino_workout.workout_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(workout_id) ON TABLE public.cestino_workout TO authenticated;


--
-- Name: COLUMN cestino_workout.titolo; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(titolo) ON TABLE public.cestino_workout TO authenticated;


--
-- Name: COLUMN cestino_workout.data_workout; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(data_workout) ON TABLE public.cestino_workout TO authenticated;


--
-- Name: COLUMN cestino_workout.creato_da; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(creato_da) ON TABLE public.cestino_workout TO authenticated;


--
-- Name: COLUMN cestino_workout.eliminato_da; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(eliminato_da) ON TABLE public.cestino_workout TO authenticated;


--
-- Name: COLUMN cestino_workout.eliminato_da_nome; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(eliminato_da_nome) ON TABLE public.cestino_workout TO authenticated;


--
-- Name: COLUMN cestino_workout.eliminato_il; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(eliminato_il) ON TABLE public.cestino_workout TO authenticated;


--
-- Name: FUNCTION cestino_riga(c uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cestino_riga(c uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cestino_riga(c uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cestino_riga(c uuid) TO service_role;


--
-- Name: FUNCTION cestino_staff(u uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cestino_staff(u uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cestino_staff(u uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cestino_staff(u uuid) TO service_role;


--
-- Name: FUNCTION cestino_voci(c uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cestino_voci(c uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cestino_voci(c uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cestino_voci(c uuid) TO service_role;


--
-- Name: FUNCTION classifica_aperta(t uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.classifica_aperta(t uuid) TO anon;
GRANT ALL ON FUNCTION public.classifica_aperta(t uuid) TO authenticated;
GRANT ALL ON FUNCTION public.classifica_aperta(t uuid) TO service_role;


--
-- Name: FUNCTION codice_invito_valido(p_codice text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.codice_invito_valido(p_codice text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.codice_invito_valido(p_codice text) TO anon;
GRANT ALL ON FUNCTION public.codice_invito_valido(p_codice text) TO authenticated;
GRANT ALL ON FUNCTION public.codice_invito_valido(p_codice text) TO service_role;


--
-- Name: FUNCTION delete_expired_athletes(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.delete_expired_athletes() TO anon;
GRANT ALL ON FUNCTION public.delete_expired_athletes() TO authenticated;
GRANT ALL ON FUNCTION public.delete_expired_athletes() TO service_role;


--
-- Name: FUNCTION delete_expired_voice_notes(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.delete_expired_voice_notes() TO anon;
GRANT ALL ON FUNCTION public.delete_expired_voice_notes() TO authenticated;
GRANT ALL ON FUNCTION public.delete_expired_voice_notes() TO service_role;


--
-- Name: FUNCTION e_admin(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.e_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.e_admin() TO authenticated;
GRANT ALL ON FUNCTION public.e_admin() TO service_role;


--
-- Name: FUNCTION e_mio_coach(c uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.e_mio_coach(c uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.e_mio_coach(c uuid) TO authenticated;
GRANT ALL ON FUNCTION public.e_mio_coach(c uuid) TO service_role;


--
-- Name: FUNCTION e_staff(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.e_staff() FROM PUBLIC;
GRANT ALL ON FUNCTION public.e_staff() TO authenticated;
GRANT ALL ON FUNCTION public.e_staff() TO service_role;


--
-- Name: FUNCTION elenco_staff(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.elenco_staff() FROM PUBLIC;
GRANT ALL ON FUNCTION public.elenco_staff() TO authenticated;
GRANT ALL ON FUNCTION public.elenco_staff() TO service_role;


--
-- Name: FUNCTION email_corrente(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.email_corrente() TO anon;
GRANT ALL ON FUNCTION public.email_corrente() TO authenticated;
GRANT ALL ON FUNCTION public.email_corrente() TO service_role;


--
-- Name: FUNCTION garmin_avvisa(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.garmin_avvisa() FROM PUBLIC;
GRANT ALL ON FUNCTION public.garmin_avvisa() TO service_role;


--
-- Name: FUNCTION membro_team(t uuid, stati text[]); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.membro_team(t uuid, stati text[]) TO anon;
GRANT ALL ON FUNCTION public.membro_team(t uuid, stati text[]) TO authenticated;
GRANT ALL ON FUNCTION public.membro_team(t uuid, stati text[]) TO service_role;


--
-- Name: FUNCTION mio_atleta(atleta uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.mio_atleta(atleta uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.mio_atleta(atleta uuid) TO authenticated;
GRANT ALL ON FUNCTION public.mio_atleta(atleta uuid) TO service_role;


--
-- Name: FUNCTION puo_scrivere_messaggi(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.puo_scrivere_messaggi() FROM PUBLIC;
GRANT ALL ON FUNCTION public.puo_scrivere_messaggi() TO authenticated;
GRANT ALL ON FUNCTION public.puo_scrivere_messaggi() TO service_role;


--
-- Name: FUNCTION ripristina_workout(c uuid, assegnazioni uuid[], sfide uuid[]); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.ripristina_workout(c uuid, assegnazioni uuid[], sfide uuid[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.ripristina_workout(c uuid, assegnazioni uuid[], sfide uuid[]) TO authenticated;
GRANT ALL ON FUNCTION public.ripristina_workout(c uuid, assegnazioni uuid[], sfide uuid[]) TO service_role;


--
-- Name: FUNCTION riscatta_codice_invito(p_codice text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.riscatta_codice_invito(p_codice text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.riscatta_codice_invito(p_codice text) TO authenticated;
GRANT ALL ON FUNCTION public.riscatta_codice_invito(p_codice text) TO service_role;


--
-- Name: FUNCTION rls_auto_enable(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.rls_auto_enable() TO anon;
GRANT ALL ON FUNCTION public.rls_auto_enable() TO authenticated;
GRANT ALL ON FUNCTION public.rls_auto_enable() TO service_role;


--
-- Name: FUNCTION stato_garmin(atleta uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.stato_garmin(atleta uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.stato_garmin(atleta uuid) TO authenticated;
GRANT ALL ON FUNCTION public.stato_garmin(atleta uuid) TO service_role;


--
-- Name: FUNCTION team_di_sfida(s uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.team_di_sfida(s uuid) TO anon;
GRANT ALL ON FUNCTION public.team_di_sfida(s uuid) TO authenticated;
GRANT ALL ON FUNCTION public.team_di_sfida(s uuid) TO service_role;


--
-- Name: FUNCTION team_membri_regole(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.team_membri_regole() TO anon;
GRANT ALL ON FUNCTION public.team_membri_regole() TO authenticated;
GRANT ALL ON FUNCTION public.team_membri_regole() TO service_role;


--
-- Name: FUNCTION team_mio(t uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.team_mio(t uuid) TO anon;
GRANT ALL ON FUNCTION public.team_mio(t uuid) TO authenticated;
GRANT ALL ON FUNCTION public.team_mio(t uuid) TO service_role;


--
-- Name: FUNCTION team_risultati_regole(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.team_risultati_regole() TO anon;
GRANT ALL ON FUNCTION public.team_risultati_regole() TO authenticated;
GRANT ALL ON FUNCTION public.team_risultati_regole() TO service_role;


--
-- Name: FUNCTION team_scheda(t uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.team_scheda(t uuid) TO anon;
GRANT ALL ON FUNCTION public.team_scheda(t uuid) TO authenticated;
GRANT ALL ON FUNCTION public.team_scheda(t uuid) TO service_role;


--
-- Name: FUNCTION utente_admin(u uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.utente_admin(u uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.utente_admin(u uuid) TO authenticated;
GRANT ALL ON FUNCTION public.utente_admin(u uuid) TO service_role;


--
-- Name: FUNCTION vedo_workout(w uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.vedo_workout(w uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.vedo_workout(w uuid) TO authenticated;
GRANT ALL ON FUNCTION public.vedo_workout(w uuid) TO service_role;


--
-- Name: TABLE athlete_photos; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.athlete_photos TO anon;
GRANT ALL ON TABLE public.athlete_photos TO authenticated;
GRANT ALL ON TABLE public.athlete_photos TO service_role;


--
-- Name: TABLE athlete_workouts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.athlete_workouts TO anon;
GRANT ALL ON TABLE public.athlete_workouts TO authenticated;
GRANT ALL ON TABLE public.athlete_workouts TO service_role;


--
-- Name: TABLE athletes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.athletes TO anon;
GRANT ALL ON TABLE public.athletes TO authenticated;
GRANT ALL ON TABLE public.athletes TO service_role;


--
-- Name: TABLE coach_atleti; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.coach_atleti TO anon;
GRANT ALL ON TABLE public.coach_atleti TO authenticated;
GRANT ALL ON TABLE public.coach_atleti TO service_role;


--
-- Name: TABLE come_stai; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.come_stai TO anon;
GRANT ALL ON TABLE public.come_stai TO authenticated;
GRANT ALL ON TABLE public.come_stai TO service_role;


--
-- Name: TABLE funzioni_app; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.funzioni_app TO anon;
GRANT ALL ON TABLE public.funzioni_app TO authenticated;
GRANT ALL ON TABLE public.funzioni_app TO service_role;


--
-- Name: TABLE garmin_attivita; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.garmin_attivita TO anon;
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.garmin_attivita TO authenticated;
GRANT ALL ON TABLE public.garmin_attivita TO service_role;


--
-- Name: COLUMN garmin_attivita.athlete_workout_id; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(athlete_workout_id) ON TABLE public.garmin_attivita TO authenticated;


--
-- Name: COLUMN garmin_attivita.abbinamento; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(abbinamento) ON TABLE public.garmin_attivita TO authenticated;


--
-- Name: TABLE garmin_collegamenti; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.garmin_collegamenti TO service_role;


--
-- Name: TABLE garmin_giornate; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.garmin_giornate TO anon;
GRANT ALL ON TABLE public.garmin_giornate TO authenticated;
GRANT ALL ON TABLE public.garmin_giornate TO service_role;


--
-- Name: TABLE garmin_invii; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.garmin_invii TO anon;
GRANT ALL ON TABLE public.garmin_invii TO authenticated;
GRANT ALL ON TABLE public.garmin_invii TO service_role;


--
-- Name: TABLE gruppi_atleti; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.gruppi_atleti TO anon;
GRANT ALL ON TABLE public.gruppi_atleti TO authenticated;
GRANT ALL ON TABLE public.gruppi_atleti TO service_role;


--
-- Name: TABLE invitation_codes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.invitation_codes TO anon;
GRANT ALL ON TABLE public.invitation_codes TO authenticated;
GRANT ALL ON TABLE public.invitation_codes TO service_role;


--
-- Name: SEQUENCE invitation_codes_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.invitation_codes_id_seq TO anon;
GRANT ALL ON SEQUENCE public.invitation_codes_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.invitation_codes_id_seq TO service_role;


--
-- Name: TABLE messaggi_coach; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.messaggi_coach TO anon;
GRANT ALL ON TABLE public.messaggi_coach TO authenticated;
GRANT ALL ON TABLE public.messaggi_coach TO service_role;


--
-- Name: TABLE modelli_blocco; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.modelli_blocco TO anon;
GRANT ALL ON TABLE public.modelli_blocco TO authenticated;
GRANT ALL ON TABLE public.modelli_blocco TO service_role;


--
-- Name: TABLE note_estratte; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.note_estratte TO anon;
GRANT ALL ON TABLE public.note_estratte TO authenticated;
GRANT ALL ON TABLE public.note_estratte TO service_role;


--
-- Name: TABLE notifications; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.notifications TO anon;
GRANT ALL ON TABLE public.notifications TO authenticated;
GRANT ALL ON TABLE public.notifications TO service_role;


--
-- Name: TABLE pdf_coach; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pdf_coach TO anon;
GRANT ALL ON TABLE public.pdf_coach TO authenticated;
GRANT ALL ON TABLE public.pdf_coach TO service_role;


--
-- Name: TABLE personal_records; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.personal_records TO anon;
GRANT ALL ON TABLE public.personal_records TO authenticated;
GRANT ALL ON TABLE public.personal_records TO service_role;


--
-- Name: TABLE push_subscriptions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.push_subscriptions TO anon;
GRANT ALL ON TABLE public.push_subscriptions TO authenticated;
GRANT ALL ON TABLE public.push_subscriptions TO service_role;


--
-- Name: TABLE scarpe_atleta; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.scarpe_atleta TO anon;
GRANT ALL ON TABLE public.scarpe_atleta TO authenticated;
GRANT ALL ON TABLE public.scarpe_atleta TO service_role;


--
-- Name: TABLE scarpe_catalogo; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.scarpe_catalogo TO anon;
GRANT ALL ON TABLE public.scarpe_catalogo TO authenticated;
GRANT ALL ON TABLE public.scarpe_catalogo TO service_role;


--
-- Name: TABLE scarpe_uso; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.scarpe_uso TO anon;
GRANT ALL ON TABLE public.scarpe_uso TO authenticated;
GRANT ALL ON TABLE public.scarpe_uso TO service_role;


--
-- Name: TABLE staff; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.staff TO anon;
GRANT ALL ON TABLE public.staff TO authenticated;
GRANT ALL ON TABLE public.staff TO service_role;


--
-- Name: TABLE team; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.team TO anon;
GRANT ALL ON TABLE public.team TO authenticated;
GRANT ALL ON TABLE public.team TO service_role;


--
-- Name: TABLE team_membri; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.team_membri TO anon;
GRANT ALL ON TABLE public.team_membri TO authenticated;
GRANT ALL ON TABLE public.team_membri TO service_role;


--
-- Name: TABLE team_risultati; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.team_risultati TO anon;
GRANT ALL ON TABLE public.team_risultati TO authenticated;
GRANT ALL ON TABLE public.team_risultati TO service_role;


--
-- Name: TABLE team_sfide; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.team_sfide TO anon;
GRANT ALL ON TABLE public.team_sfide TO authenticated;
GRANT ALL ON TABLE public.team_sfide TO service_role;


--
-- Name: TABLE tv_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.tv_sessions TO anon;
GRANT ALL ON TABLE public.tv_sessions TO authenticated;
GRANT ALL ON TABLE public.tv_sessions TO service_role;


--
-- Name: TABLE workout_logs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.workout_logs TO anon;
GRANT ALL ON TABLE public.workout_logs TO authenticated;
GRANT ALL ON TABLE public.workout_logs TO service_role;


--
-- Name: TABLE workouts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.workouts TO anon;
GRANT ALL ON TABLE public.workouts TO authenticated;
GRANT ALL ON TABLE public.workouts TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- PostgreSQL database dump complete
--

\unrestrict cO9xIlSFUIrvCMpu463onZhJ8r1pvpykozabSwWhnWZThD4xQehHhsScz5ULwuB

