-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO da supabase/schema/challenge_nome_2026-12-15.sql
-- Rimette challenge_collega e challenge_classifica come prima (copiate da
-- challenge_ospiti_2026-12-14.sql e challenge_2026-12-14.sql) e toglie la
-- colonna challenge_persone.nome_classifica: i nomi scelti dall'admin si
-- perdono, e in classifica torna il nome del profilo. I `nome_libero` rimasti
-- sulle righe già collegate restano, ma la classifica di prima non li legge.
-- ESEGUIBILE così com'è, in una transazione.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

create or replace function public.challenge_collega(p_risultato uuid, p_utente uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  rr  public.challenge_risultati%rowtype;
  ass uuid;
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if not public.challenge_accesa() then
    raise exception 'challenge_spenta' using errcode = '42501';
  end if;
  if not public.e_admin() or public.email_corrente() = 'demo@fleofit.it' then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select * into rr from public.challenge_risultati x where x.id = p_risultato for update;
  if not found then
    raise exception 'risultato inesistente' using errcode = 'P0002';
  end if;
  if rr.utente_id is not null then
    raise exception 'già collegato' using errcode = '22023';
  end if;
  if p_utente is null
     or not exists (select 1 from public.athletes a where a.id = p_utente and a.deleted_at is null) then
    raise exception 'senza_profilo_atleta' using errcode = 'P0002';
  end if;

  if rr.fonte = 'condotta' and rr.workout_id is not null
     and exists (select 1 from public.workouts w where w.id = rr.workout_id) then
    insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
    values (p_utente, rr.workout_id, 'completed', rr.giorno)
    returning id into ass;
  end if;

  -- Il segnale per il trigger delle regole, solo per questo update.
  perform set_config('challenge.collega', 'si', true);
  update public.challenge_risultati x
     set utente_id = p_utente, nome_libero = null,
         athlete_workout_id = coalesce(ass, x.athlete_workout_id)
   where x.id = p_risultato;
  perform set_config('challenge.collega', '', true);

  insert into public.challenge_persone (utente_id) values (p_utente)
  on conflict (utente_id) do nothing;
  if rr.ospite_manuale then
    update public.challenge_persone p set ospite = true, aggiornato_il = now()
     where p.utente_id = p_utente and not p.ospite;
  end if;
end $$;

create or replace function public.challenge_classifica(p_sesso text)
returns table (posizione integer, chiave text, nome text, tempo_ms integer, ospite boolean, mio boolean)
language sql stable security definer set search_path = '' as $$
  with righe as (
    select r.id, r.utente_id, r.nome_libero, r.tempo_ms, r.creato_il, r.ospite_manuale,
           coalesce(md5(r.utente_id::text), 'm:' || r.id::text) as chiave
      from public.challenge_risultati r
      join public.challenge c on c.id = r.challenge_id and c.nome = 'PUSHFIT CHALLENGE'
      left join public.athletes a on a.id = r.utente_id
      left join public.challenge_persone p on p.utente_id = r.utente_id
     where r.sesso = p_sesso
       and not r.nascosto
       and (r.utente_id is null or (a.id is not null and a.deleted_at is null))
       and not coalesce(p.fuori_classifica, false)
  ), migliori as (
    select distinct on (x.chiave) x.*
      from righe x
     order by x.chiave, x.tempo_ms, x.creato_il, x.id
  )
  select (row_number() over (order by m.tempo_ms, m.creato_il, m.id))::integer,
         m.chiave,
         case
           when m.utente_id is null then m.nome_libero
           when p.mostra = 'iniziali' then
             coalesce(nullif(concat_ws(' ',
               upper(left(nullif(btrim(a.name), ''), 1)) || '.',
               upper(left(nullif(btrim(a.surname), ''), 1)) || '.'), ''), '—')
           else coalesce(nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), ''), '—')
         end,
         m.tempo_ms,
         case when m.utente_id is null then m.ospite_manuale else coalesce(p.ospite, false) end,
         coalesce(m.utente_id = auth.uid(), false)
    from migliori m
    left join public.athletes a on a.id = m.utente_id
    left join public.challenge_persone p on p.utente_id = m.utente_id
   order by 1
$$;

alter table public.challenge_persone drop column if exists nome_classifica;

revoke execute on function public.challenge_collega(uuid, uuid), public.challenge_classifica(text) from public, anon;
grant execute on function public.challenge_collega(uuid, uuid), public.challenge_classifica(text) to authenticated;

commit;

-- Dopo (deve stampare ZERO righe):
--   select column_name from information_schema.columns
--    where table_schema = 'public' and table_name = 'challenge_persone' and column_name = 'nome_classifica';
