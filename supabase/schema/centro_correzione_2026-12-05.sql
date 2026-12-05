-- ═══════════════════════════════════════════════════════════════════════════
-- Centro — correzione del 05/12/2026, da applicare DOPO centro_2026-12-05.sql
-- (già applicata in produzione il 05/12/2026).
--
-- Il problema: in produzione `workouts.date` è NOT NULL, nella copia locale di
-- prova no. centro_crea (il segnaposto) e centro_assegna (la copia di un
-- workout non del centro) inserivano un workout senza data: la verifica si è
-- fermata al primo passo («null value in column "date"»), senza lasciare tracce.
--
-- La correzione ridefinisce soltanto quelle due funzioni (stessa firma, stessi
-- permessi): il segnaposto prende la data di oggi, la copia quella
-- dell'originale. Nessuna tabella o policy cambia. Il file principale è già
-- corretto: chi lo applica da zero non ha bisogno di questo.
-- Dopo: rilanciare tools/verifica-centro.sql.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

create or replace function public.centro_crea(p_nome text, p_email_titolare text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  u uuid; c uuid; s uuid; e text := lower(btrim(coalesce(p_email_titolare, '')));
begin
  if not public.e_admin() or public.email_corrente() = 'demo@fleofit.it' then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select id into u from auth.users where lower(email) = e;
  if u is null then
    raise exception 'account non trovato' using errcode = 'P0002';
  end if;
  insert into public.centri (nome, titolare_id) values (btrim(p_nome), u) returning id into c;
  -- Il segnaposto: senza autore e senza centro, così lo cambia solo un admin.
  -- `date` è obbligatoria in produzione (scoperto applicando, 05/12/2026).
  insert into public.workouts (title, date, sections, coach_notes, creato_da)
  values ('Allenamento al ' || btrim(p_nome), public.oggi_roma(),
          '{"category": "Custom", "isAutonomous": true, "segnapostoCentro": true}'::jsonb,
          'Il workout di questa lezione si vede con l''app aggiornata.',
          null)
  returning id into s;
  update public.centri set segnaposto_id = s where id = c;
  insert into public.centro_membri (centro_id, utente_id, ruolo) values (c, u, 'titolare');
  insert into public.staff (email, ruolo) values (e, 'coach') on conflict (email) do nothing;
  return c;
end $$;

create or replace function public.centro_assegna(p_lezioni uuid[], p_workout uuid) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
  centro uuid;
  copia uuid;
begin
  if exists (select 1 from public.centro_lezioni l
             where l.id = any(p_lezioni) and not public.staff_centro(l.centro_id)) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if exists (select 1 from public.centro_lezioni l
             where l.id = any(p_lezioni) and l.data < public.oggi_roma()) then
    raise exception 'lezione passata' using errcode = '22023';
  end if;
  if (select count(distinct l.centro_id) from public.centro_lezioni l where l.id = any(p_lezioni)) > 1 then
    raise exception 'lezioni di centri diversi' using errcode = '22023';
  end if;
  if p_workout is not null then
    if not exists (select 1 from public.workouts w
                   where w.id = p_workout
                     and (w.creato_da = auth.uid() or public.vedo_workout(w.id))) then
      raise exception 'workout non trovato' using errcode = '42501';
    end if;
    select l.centro_id into centro from public.centro_lezioni l where l.id = any(p_lezioni) limit 1;
    -- Un workout che non è di questo centro si COPIA: quello di partenza può
    -- essere assegnato ad atleti personal, e non deve diventare modificabile
    -- (o cancellabile, con la loro storia) da tutti i coach del centro.
    if (select w.centro_id from public.workouts w where w.id = p_workout) is distinct from centro then
      insert into public.workouts (title, date, sections, coach_notes, creato_da, centro_id)
      select w.title, coalesce(w.date, public.oggi_roma()), w.sections, w.coach_notes, auth.uid(), centro
        from public.workouts w where w.id = p_workout
      returning id into copia;
      p_workout := copia;
    end if;
  end if;
  update public.centro_lezioni set workout_id = p_workout
   where id = any(p_lezioni) and workout_id is distinct from p_workout;
  get diagnostics n = row_count;
  return n;
end $$;

commit;
