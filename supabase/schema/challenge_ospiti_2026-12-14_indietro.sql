-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO da supabase/schema/challenge_ospiti_2026-12-14.sql
-- Toglie la prova condotta per un ospite e rimette la challenge com'era dopo
-- challenge_2026-12-14.sql. ESEGUIBILE così com'è, in una transazione (o passa
-- tutto, o niente). La challenge di base resta.
--
-- ⚠️ Cancella i tempi delle prove condotte (`fonte = 'condotta'`), anche quelli
-- già collegati a un profilo, e chi è abilitato a condurre. Prima, se servono,
-- si esportano:
--   select * from public.challenge_risultati where fonte = 'condotta';
--   select utente_id from public.challenge_persone where conduce;
-- Il blocco della challenge torna un Cash In a un giro e il titolo torna
-- «PUSHFIT CHALLENGE · 15′ @9»: challenge_inizia com'era e i workout della
-- challenge riconvertiti (`{ type: 'Cash In', params: { rounds: '1' } }`,
-- tenendo id, note ed esercizi). ⚠️ Come all'andata, ogni
-- workout riconvertito fa scattare garmin_invii_workout: i tentativi di oggi
-- ancora da fare, di chi ha l'Hyrox all'orologio, vengono rimandati
-- all'orologio nella forma di prima.
-- I workout delle prove condotte e le assegnazioni nate al salvataggio o al
-- collegamento RESTANO: sono Hyrox normali nel calendario di chi li ha fatti
-- (`sections.per` viene ignorato).
-- ⚠️ Le righe MANUALI già collegate a un profilo (challenge_collega) restano
-- con l'account: in classifica si vedono come prima, ma con le regole di prima
-- l'app dell'admin non le può più nascondere né correggere (solo dal SQL
-- editor). Per vederle:
--   select id, utente_id, tempo_ms from public.challenge_risultati
--    where fonte = 'manuale' and utente_id is not null;
--
-- Prima le funzioni nuove (l'app smette di poterle chiamare), poi i dati, il
-- vincolo e le colonne, infine le regole com'erano.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

drop function if exists public.challenge_collega(uuid, uuid);
drop function if exists public.challenge_salva_per(uuid, integer, jsonb);
drop function if exists public.challenge_inizia_per(text, uuid, text, boolean);
drop function if exists public.challenge_conduce();

-- Il vincolo nuovo va via prima: poi le righe 'condotta', poi quello di prima.
alter table public.challenge_risultati drop constraint if exists challenge_risultati_fonte_check;
delete from public.challenge_risultati where fonte = 'condotta';
alter table public.challenge_risultati
  add constraint challenge_risultati_fonte_check check (fonte in ('app', 'manuale'));

drop index if exists public.challenge_risultati_workout;
alter table public.challenge_risultati
  drop column if exists workout_id,
  drop column if exists condotto_da;
alter table public.challenge_persone
  drop column if exists conduce;

-- challenge_inizia com'era in challenge_2026-12-14.sql (parola per parola):
-- il blocco Cash In a un giro.
create or replace function public.challenge_inizia(p_sesso text)
returns table (workout_id uuid, athlete_workout_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid      uuid := auth.uid();
  oggi     date := (now() at time zone 'Europe/Rome')::date;
  ch       public.challenge%rowtype;
  esercizi jsonb;
  w        uuid;
  aw       uuid;
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if not public.challenge_accesa() then
    raise exception 'challenge_spenta' using errcode = '42501';
  end if;
  if p_sesso is null or p_sesso not in ('uomo', 'donna') then
    raise exception 'sesso non valido' using errcode = '22023';
  end if;
  if not exists (select 1 from public.athletes a where a.id = uid and a.deleted_at is null) then
    raise exception 'senza_profilo_atleta' using errcode = 'P0002';
  end if;
  select * into ch from public.challenge c where c.nome = 'PUSHFIT CHALLENGE' and c.attiva;
  if not found then
    raise exception 'challenge_non_attiva' using errcode = 'P0002';
  end if;

  -- Un tentativo di oggi ancora da fare (stesso sesso, senza risultato) si
  -- riusa: chi tocca «Fai la challenge» e poi chiude, e ci riprova, non lascia
  -- nel calendario (e all'orologio) un workout in più da fare, che risulterebbe
  -- saltato. Solo i propri, creati da challenge_inizia (`creato_da`).
  select w0.id, aw0.id into w, aw
    from public.athlete_workouts aw0 join public.workouts w0 on w0.id = aw0.workout_id
   where aw0.athlete_id = uid and w0.creato_da = uid
     and aw0.status = 'pending' and aw0.completed_date = oggi
     and w0.sections ->> 'challenge' = ch.id::text and w0.sections ->> 'sesso' = p_sesso
     and not exists (select 1 from public.challenge_risultati x where x.athlete_workout_id = aw0.id)
   order by aw0.id
   limit 1;
  if found then
    return query select w, aw;
    return;
  end if;

  -- Gli esercizi del sesso scelto, nell'ordine, ognuno con il suo `id` come
  -- quelli creati dal builder (Math.random()).
  select jsonb_agg(s.e || jsonb_build_object('id', random()) order by s.n)
    into esercizi
    from jsonb_array_elements(ch.stazioni -> p_sesso) with ordinality as s(e, n);

  insert into public.workouts (title, date, sections, creato_da)
  values ('PUSHFIT CHALLENGE · 15′ @9', oggi,
          jsonb_build_object(
            'category', 'Hyrox',
            'intensity', '9',
            'challenge', ch.id,
            'sesso', p_sesso,
            'durataStimata', 15,
            'blocks', jsonb_build_array(jsonb_build_object(
              'id', random(),
              'type', 'Cash In',
              'params', jsonb_build_object('rounds', '1'),
              'notes', '',
              'exercises', esercizi))),
          uid)
  returning id into w;

  insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
  values (uid, w, 'pending', oggi)
  returning id into aw;

  insert into public.challenge_persone (utente_id) values (uid)
  on conflict (utente_id) do nothing;

  return query select w, aw;
end $$;
revoke execute on function public.challenge_inizia(text) from public, anon;
grant execute on function public.challenge_inizia(text) to authenticated;

-- I workout della challenge tornano Cash In a un giro (solo `type` e `params`)
-- e col titolo «PUSHFIT CHALLENGE · 15′ @9». ⚠️ Il titolo si rimette a tutti
-- quelli che si chiamano «PUSHFIT CHALLENGE», anche alle copie di un coach che
-- all'andata avevano un altro titolo: quello non si può ricostruire.
update public.workouts w
   set title = case when w.title = 'PUSHFIT CHALLENGE' then 'PUSHFIT CHALLENGE · 15′ @9' else w.title end,
       sections = case
         when w.sections -> 'blocks' -> 0 ->> 'type' = 'For Time' then
           jsonb_set(w.sections, '{blocks,0}',
             (w.sections -> 'blocks' -> 0) || '{"type": "Cash In", "params": {"rounds": "1"}}'::jsonb)
         else w.sections
       end
 where w.sections ? 'challenge'
   and (w.title = 'PUSHFIT CHALLENGE' or w.sections -> 'blocks' -> 0 ->> 'type' = 'For Time');

-- Le regole com'erano in challenge_2026-12-14.sql (parola per parola).
create or replace function public.challenge_risultati_regole() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.challenge_id is null then
      new.challenge_id := (select c.id from public.challenge c where c.nome = 'PUSHFIT CHALLENGE');
    end if;
    new.creato_il := now();
    return new;
  end if;

  if auth.uid() is null then return new; end if;
  if new.id <> old.id or new.fonte <> old.fonte then
    raise exception 'challenge_risultati: non si cambia il tipo di una riga';
  end if;
  if old.fonte = 'app' and (to_jsonb(new) - 'nascosto') <> (to_jsonb(old) - 'nascosto') then
    raise exception 'challenge_risultati: di un tempo dell''app si cambia solo «nascosto»';
  end if;
  if new.fonte = 'manuale' and (new.utente_id is not null or new.athlete_workout_id is not null) then
    raise exception 'challenge_risultati: una riga manuale non ha account né workout';
  end if;
  return new;
end $$;
revoke execute on function public.challenge_risultati_regole() from public, anon, authenticated;

commit;

-- Dopo, per verificare: nessun workout della challenge For Time o col titolo
-- senza codice (deve stampare 0)
--   select count(*) from public.workouts
--    where sections ? 'challenge'
--      and (sections -> 'blocks' -> 0 ->> 'type' = 'For Time' or title = 'PUSHFIT CHALLENGE');
-- e (deve stampare ZERO righe):
--   select proname from pg_proc
--    where proname in ('challenge_conduce', 'challenge_inizia_per', 'challenge_salva_per', 'challenge_collega')
--   union all
--   select column_name from information_schema.columns
--    where table_schema = 'public' and table_name in ('challenge_persone', 'challenge_risultati')
--      and column_name in ('conduce', 'workout_id', 'condotto_da');
