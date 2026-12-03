-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica della migrazione Apple Watch (supabase/schema/apple_watch_2026-12-03.sql)
-- SOLA LETTURA. Incollare nel SQL editor dopo la migrazione: se qualcosa non va
-- si ferma con un errore che dice cosa; se va tutto bene stampa un avviso finale.
-- ═══════════════════════════════════════════════════════════════════════════

do $$
declare
  t   text;
  n   int;
  col text;
begin
  -- 1. le due tabelle ci sono e hanno la RLS accesa
  foreach t in array array['apple_attivita', 'apple_giornate'] loop
    select count(*) into n from pg_class c
      join pg_namespace s on s.oid = c.relnamespace
     where s.nspname = 'public' and c.relname = t and c.relkind = 'r';
    if n = 0 then raise exception 'manca la tabella %', t; end if;

    select count(*) into n from pg_class c
      join pg_namespace s on s.oid = c.relnamespace
     where s.nspname = 'public' and c.relname = t and c.relrowsecurity;
    if n = 0 then raise exception 'RLS spenta su %', t; end if;
  end loop;

  -- 2. nessuna policy di insert/delete, le policy attese ci sono
  select count(*) into n from pg_policies
   where schemaname = 'public' and tablename in ('apple_attivita', 'apple_giornate')
     and cmd in ('INSERT', 'DELETE', 'ALL');
  if n > 0 then raise exception 'ci sono policy di insert/delete/all su apple_*'; end if;

  select count(*) into n from pg_policies
   where schemaname = 'public'
     and ((tablename = 'apple_attivita' and policyname in ('apple_attivita lettura', 'apple_attivita abbinamento'))
       or (tablename = 'apple_giornate' and policyname = 'apple_giornate lettura'));
  if n <> 3 then raise exception 'policy attese: 3, trovate %', n; end if;

  -- 3. `authenticated` può fare update solo di athlete_workout_id e abbinamento
  for col in
    select column_name from information_schema.column_privileges
     where table_schema = 'public' and table_name = 'apple_attivita'
       and grantee = 'authenticated' and privilege_type = 'UPDATE'
       and column_name not in ('athlete_workout_id', 'abbinamento')
  loop
    raise exception 'authenticated può aggiornare apple_attivita.%', col;
  end loop;

  select count(*) into n from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'apple_attivita'
     and grantee = 'authenticated' and privilege_type = 'UPDATE'
     and column_name in ('athlete_workout_id', 'abbinamento');
  if n <> 2 then raise exception 'update atteso su 2 colonne di apple_attivita, trovate %', n; end if;

  -- niente insert/delete su apple_attivita
  select count(*) into n from information_schema.table_privileges
   where table_schema = 'public' and table_name = 'apple_attivita'
     and grantee in ('authenticated', 'anon') and privilege_type in ('INSERT', 'DELETE');
  if n > 0 then raise exception 'insert/delete concessi su apple_attivita'; end if;

  -- niente scritture su apple_giornate
  select count(*) into n from information_schema.column_privileges
   where table_schema = 'public' and table_name = 'apple_giornate'
     and grantee = 'authenticated' and privilege_type in ('UPDATE', 'INSERT', 'DELETE');
  if n > 0 then raise exception 'authenticated può scrivere su apple_giornate'; end if;

  -- 4. la riga dell'interruttore
  select count(*) into n from public.funzioni_app where nome = 'apple_watch';
  if n = 0 then raise exception 'manca la riga apple_watch in funzioni_app'; end if;

  -- 5. il cestino conosce le attività Apple
  if position('apple_attivita' in pg_get_functiondef('public.cestino_copia()'::regprocedure)) = 0 then
    raise exception 'cestino_copia non contiene apple_attivita';
  end if;
  if position('apple_attivita' in pg_get_functiondef('public.ripristina_workout(uuid, uuid[], uuid[])'::regprocedure)) = 0 then
    raise exception 'ripristina_workout non contiene apple_attivita';
  end if;

  raise notice 'Apple Watch: verifica passata';
end $$;
