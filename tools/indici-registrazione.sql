-- ═══════════════════════════════════════════════════════════════════════════
-- Indici e tempi della REGISTRAZIONE APERTA — SOLA LETTURA
-- (supabase/schema/registrazione_aperta_2026-12-09.sql; revisione finale, I4).
--
-- Perché: con la migrazione il ramo dell'admin di `mio_atleta`/`vedo_workout`
-- non si ferma più a e_admin(): per ogni riga chiede anche `atleta_libero`
-- (cinque letture, una su invitation_codes.used_by) e, per i workout di altri
-- coach, `workout_di_liberi` (due giri su athlete_workouts per workout_id).
-- Postgres non può «aprire» funzioni SECURITY DEFINER. Senza indici su quelle
-- colonne la Home dell'admin, l'Archivio e i report possono rallentare molto
-- (anche per demo@fleofit.it, il revisore Apple).
--
-- NON CAMBIA NIENTE: due letture, poi (solo se la migrazione c'è già) le query
-- della Home dell'admin con EXPLAIN ANALYZE, eseguite COME l'admin (ruolo
-- `authenticated` + JWT finto, come tools/verifica-registrazione.sql), in una
-- transazione che finisce con ROLLBACK. EXPLAIN ANALYZE esegue solo SELECT.
--
-- Quando: nella lista d'uscita di docs/memoria/accesso.md, PRIMA della
-- migrazione (parte 1) e SUBITO DOPO (parte 2: i tempi veri, prima di accendere
-- l'interruttore). Controllare che l'URL sia quello di produzione.
--
-- Se manca un indice (parte 1, `indice_presente = false` sulle prime due righe)
-- o una query della parte 2 supera ~1 secondo: ci si ferma e si chiede al
-- committente un sì per DUE indici, additivi (schema congelato, CLAUDE.md §0,
-- 0-bis). Il testo è pronto, da eseguire solo dopo il sì:
--
--   create index if not exists athlete_workouts_workout_id_idx
--     on public.athlete_workouts (workout_id);
--   create index if not exists invitation_codes_used_by_idx
--     on public.invitation_codes (used_by);
--
-- (Senza `concurrently`: l'SQL editor gira in una transazione. Le tabelle sono
-- piccole, il blocco dura un attimo. Se un giorno non lo fossero più: da psql,
-- uno per volta, con `create index concurrently`.)
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Parte 1: gli indici che ci sono (prima e dopo la migrazione) ───────────
-- Una riga per colonna letta dalle funzioni nuove: c'è un indice che parte da lei?
select t.tabella, t.colonna,
       exists (select 1
                 from pg_index i
                 join pg_class c on c.oid = i.indrelid
                 join pg_namespace n on n.oid = c.relnamespace
                 join pg_attribute a on a.attrelid = c.oid and a.attnum = i.indkey[0]
                where n.nspname = 'public' and c.relname = t.tabella and a.attname = t.colonna)
         as indice_presente,
       t.perche
  from (values
    ('athlete_workouts', 'workout_id', 'workout_di_liberi: due giri per ogni workout di un altro coach'),
    ('invitation_codes', 'used_by',    'atleta_libero: per ogni riga che l''admin legge'),
    ('coach_atleti',     'athlete_id', 'atleta_libero, mio_atleta'),
    ('coach_atleti',     'coach_id',   'mio_atleta (il coach), atletiDi'),
    ('centro_membri',    'utente_id',  'atleta_libero')
  ) as t(tabella, colonna, perche)
 order by indice_presente, t.tabella, t.colonna;

-- Tutti gli indici di quelle quattro tabelle, per guardarli a occhio.
select tablename, indexname, indexdef
  from pg_indexes
 where schemaname = 'public'
   and tablename in ('athlete_workouts', 'invitation_codes', 'coach_atleti', 'centro_membri')
 order by tablename, indexname;

-- Quante righe: con poche centinaia anche una scansione intera è veloce.
select 'athlete_workouts' as tabella, count(*) as righe from public.athlete_workouts
union all select 'invitation_codes', count(*) from public.invitation_codes
union all select 'coach_atleti', count(*) from public.coach_atleti
union all select 'workouts', count(*) from public.workouts
union all select 'athletes', count(*) from public.athletes;


-- ── Parte 2: i tempi della Home dell'admin (solo DOPO la migrazione) ──────
-- Le query sono quelle di Home.jsx (ramo coach) e WorkoutsArchive.jsx, scritte
-- in SQL (con `*`: le stesse righe, e vale anche sulla copia locale ridotta). Ognuna stampa il piano e, in fondo, «Execution Time». Si guarda
-- soprattutto la riga «TEMPO» che segue ogni query.
begin;

do $$
declare
  adm uuid; adm_email text;
  chi record;
  q record;
  riga text;
  inizio timestamptz;
  ms numeric;
begin
  if to_regprocedure('public.atleta_libero(uuid)') is null then
    raise notice 'Parte 2 saltata: la migrazione non c''è ancora (manca atleta_libero). Rilanciare dopo averla applicata.';
    return;
  end if;
  select u.id, s.email into adm, adm_email
    from public.staff s join auth.users u on lower(u.email) = s.email
   where s.ruolo = 'admin' and s.email <> 'demo@fleofit.it'
   limit 1;
  if adm is null then raise exception 'Dati mancanti: serve un admin in staff (non il demo)'; end if;

  for chi in
    select adm as id, adm_email as email
    union all
    select u.id, lower(u.email) from auth.users u where lower(u.email) = 'demo@fleofit.it'
  loop
    raise notice '════ come % ════', chi.email;
    -- Come tools/verifica-registrazione.sql (pg_temp.come): solo per questa transazione.
    perform set_config('request.jwt.claims',
      json_build_object('sub', chi.id, 'email', chi.email, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);

    for q in
      select * from (values
        ('Home: atleti',
         'select a.* from public.athletes a where a.deleted_at is null'),
        ('Home: assegnazioni della settimana (con atleta e workout)',
         'select aw.*, to_jsonb(a) as atleta, to_jsonb(w) as workout
            from public.athlete_workouts aw
            left join lateral (select a.* from public.athletes a where a.id = aw.athlete_id) a on true
            left join lateral (select w.* from public.workouts w where w.id = aw.workout_id) w on true
           where aw.completed_date between ''@DA@'' and ''@A@''
           order by aw.completed_date desc limit 1000'),
        ('Home: quanti workout',
         'select count(*) from public.workouts'),
        -- Senza limite la policy si calcola su OGNI riga: l'ordine non cambia il costo.
        ('Archivio: tutti i workout',
         'select w.* from public.workouts w')
      ) as t(nome, testo)
    loop
      raise notice '── % ──', q.nome;
      inizio := clock_timestamp();
      -- Le date come letterali senza tipo: valgono sia per una colonna date sia text.
      for riga in execute 'explain (analyze, buffers) '
          || replace(replace(q.testo, '@DA@', (current_date - 7)::text), '@A@', (current_date + 7)::text) loop
        raise notice '%', riga;
      end loop;
      ms := round(extract(epoch from clock_timestamp() - inizio)::numeric * 1000, 1);
      raise notice 'TEMPO %: % ms%', q.nome, ms, case when ms > 1000 then '   ⚠️ LENTA: chiedere il sì per i due indici' else '' end;
    end loop;

    perform set_config('role', session_user, true);
    perform set_config('request.jwt.claims', '{}', true);
  end loop;
end $$;

-- Niente da tenere: si annulla tutto (anche le impostazioni di ruolo e JWT).
rollback;
