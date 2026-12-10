-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica della REGISTRAZIONE APERTA
-- (supabase/schema/registrazione_aperta_2026-12-09.sql).
-- Eseguire nell'SQL editor di Supabase SUBITO DOPO aver applicato la migrazione.
-- In locale: tools/prova-registrazione/prova.sh (lo stesso file, su una copia ridotta).
--
-- NON LASCIA TRACCE: crea utenti, codici, workout, file di prova, li prova come
-- utenti veri (ruolo `authenticated` + JWT finto) e alla fine annulla tutto con
-- un'eccezione «sentinella». Non c'è un database di prova (CLAUDE.md §4).
--
-- Esito: alla fine compare `TUTTI I CONTROLLI DELLA REGISTRAZIONE SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`.
--
-- Serve, fra i dati veri: un admin in `staff` che non sia il demo, l'account
-- demo@fleofit.it e federico_leo@hotmail.it. Il demo qui è sempre un COACH
-- (dal 10/12/2026 non è più admin: tools/admin-pushfit.sql), anche se lo
-- script non è ancora stato eseguito: la verifica lo fa coach da sé, dentro la
-- transazione che si annulla. Il caso 15 si salta, con
-- un avviso, se la tabella pdf_coach non c'è (è ancora «da applicare»); il
-- caso 10 prova le funzioni del codice invito solo se ci sono (in produzione,
-- al 09/12/2026, non ci sono).
-- ═══════════════════════════════════════════════════════════════════════════

-- Diventa l'utente `uid` fino alla fine della transazione.
create or replace function pg_temp.come(uid uuid, email text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'email', email, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- Torna a chi esegue lo script (per preparare dati e controllare da fuori).
-- JWT `{}` e non vuoto: i trigger che scattano qui (assegna_coach) chiamano
-- auth.uid(), e la copia locale non sa leggere una stringa vuota.
create or replace function pg_temp.torna() returns void
language plpgsql as $$
begin
  perform set_config('role', session_user, true);
  perform set_config('request.jwt.claims', '{}', true);
end $$;

-- Esegue `istruzione` e si aspetta un ERRORE. Se riesce: FALLITO.
create or replace function pg_temp.deve_fallire(istruzione text, caso text) returns void
language plpgsql as $$
begin
  begin
    execute istruzione;
  exception when others then
    return;  -- è fallita: giusto
  end;
  raise exception 'FALLITO: % (è riuscita, doveva fallire)', caso;
end $$;

-- Come sopra, ma l'errore deve avere quel codice (es. 42501, 22023).
create or replace function pg_temp.deve_fallire_con(istruzione text, codice text, caso text) returns void
language plpgsql as $$
begin
  begin
    execute istruzione;
  exception when others then
    if sqlstate = codice then return; end if;
    raise exception 'FALLITO: % (errore %, «%», atteso %)', caso, sqlstate, sqlerrm, codice;
  end;
  raise exception 'FALLITO: % (è riuscita, doveva fallire con %)', caso, codice;
end $$;

-- L'interruttore spento: l'errore dev'essere 42501 «registrazione chiusa»,
-- il messaggio che il client riconosce (src/lib/iscrizione.js).
create or replace function pg_temp.chiusa(istruzione text, caso text) returns void
language plpgsql as $$
begin
  begin
    execute istruzione;
  exception when others then
    if sqlstate = '42501' and sqlerrm = 'registrazione chiusa' then return; end if;
    raise exception 'FALLITO: % (errore %, «%», atteso 42501 «registrazione chiusa»)', caso, sqlstate, sqlerrm;
  end;
  raise exception 'FALLITO: % (è riuscita con l''interruttore non a tutti)', caso;
end $$;

-- Esegue `istruzione` (update/delete) e restituisce le righe toccate.
create or replace function pg_temp.righe(istruzione text) returns int
language plpgsql as $$
declare n int;
begin
  execute istruzione;
  get diagnostics n = row_count;
  return n;
end $$;

-- Come `righe`, per storage.objects: un permesso negato (42501) conta come 0
-- righe toccate. Ogni altro errore NON vuol dire niente e ferma la verifica.
-- (La protezione di Supabase sulle cancellazioni dirette è spenta per tutta la
-- prova da `storage.allow_delete_query`, all'inizio del blocco qui sotto.)
create or replace function pg_temp.righe_storage(istruzione text) returns int
language plpgsql as $$
declare n int;
begin
  execute istruzione;
  get diagnostics n = row_count;
  return n;
exception when insufficient_privilege then
  if sqlerrm like '%Storage API%' then
    raise exception 'FALLITO: la protezione di Supabase sulle cancellazioni dirette è accesa (storage.allow_delete_query): «%»', sqlerrm;
  end if;
  return 0;
end $$;

-- Conta le righe che la select vede.
create or replace function pg_temp.conta(sel text) returns int
language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || sel || ') x' into n;
  return n;
end $$;

-- Le email degli utenti di prova: `authenticated` non legge auth.users.
create temp table mail_prova (id uuid primary key, email text not null);
grant select on mail_prova to authenticated, anon;

create or replace function pg_temp.mail(u uuid) returns text
language sql as $$ select email from pg_temp.mail_prova where id = u $$;

-- Un account SENZA riga `athletes` (chi non ha ancora finito l'iscrizione).
create or replace function pg_temp.account(sigla text) returns uuid
language plpgsql as $$
declare
  u uuid := gen_random_uuid();
  m text := 'verifica-reg-' || sigla || '-' || left(u::text, 8) || '@prova.invalid';
begin
  insert into auth.users (id, email, aud, role) values (u, m, 'authenticated', 'authenticated');
  insert into pg_temp.mail_prova values (u, m);
  return u;
end $$;

-- Un account con la sua riga `athletes`.
create or replace function pg_temp.utente(sigla text, nome text) returns uuid
language plpgsql as $$
declare u uuid := pg_temp.account(sigla);
begin
  insert into public.athletes (id, name, surname) values (u, nome, 'Verifica');
  return u;
end $$;

-- Un coach come lo aggiunge un admin (account, scheda, riga staff).
create or replace function pg_temp.coach(sigla text, nome text) returns uuid
language plpgsql as $$
declare u uuid := pg_temp.utente(sigla, nome);
begin
  insert into public.staff (email, ruolo) values (pg_temp.mail(u), 'coach');
  return u;
end $$;

-- Un codice invito nuovo, di `autore`.
create or replace function pg_temp.codice(autore uuid) returns text
language plpgsql as $$
declare c text := 'VERREG' || upper(left(md5(random()::text), 10));
begin
  insert into public.invitation_codes (code, is_active, created_by) values (c, true, autore);
  return c;
end $$;


do $$
declare
  adm uuid; adm_email text;              -- un admin vero (non il demo)
  dem uuid; dem_email text := 'demo@fleofit.it';
  k1 uuid; k2 uuid; k3 uuid; k4 uuid;    -- coach aggiunti da un admin (k4 senza scheda)
  n uuid; cc uuid; v uuid;               -- iscritti da soli: coach, centro, uno che sbaglia
  a6 uuid; a7 uuid; a8 uuid; s9 uuid; r14 uuid; m14 uuid; l16 uuid; m16 uuid; m20 uuid;
  c6 text; c6b text; c7 text; c7b text; c8d text; c8u text; c8x text; c9 text; c10 text; c11 text; c16 text;
  z21 uuid; c21 text; st21 text;
  e23 uuid; f23 uuid; g23 uuid; h23 uuid; l23 uuid; ca23 uuid;   -- caso 23 (niente_ripiego_admin)
  r jsonb; ce uuid; seg uuid; wl uuid; t text;
  o1 uuid; o2 uuid; o3 uuid; o4 uuid; s1 uuid; s2 uuid;
  m_adm uuid; m_k1 uuid; m_nuovo uuid;
  x int;
begin
  begin
    -- ── preparazione ─────────────────────────────────────────────────────
    -- Supabase rifiuta ogni DELETE diretto su storage.objects (trigger per
    -- istruzione, storage.protect_delete) se questa impostazione non è 'true'.
    -- Vale solo per questa transazione, che alla fine si annulla.
    perform set_config('storage.allow_delete_query', 'true', true);
    select u.id, s.email into adm, adm_email
      from public.staff s join auth.users u on lower(u.email) = s.email
     where s.ruolo = 'admin' and s.email <> 'demo@fleofit.it'
     limit 1;
    if adm is null then raise exception 'Dati mancanti: serve un admin in staff (non il demo)'; end if;
    select id into dem from auth.users where lower(email) = dem_email;
    if dem is null then raise exception 'Dati mancanti: serve l''account demo@fleofit.it'; end if;
    -- Il demo è un coach (10/12/2026, tools/admin-pushfit.sql). Prima o dopo lo
    -- script, qui lo è: la transazione si annulla, la riga vera non cambia.
    insert into public.staff (email, ruolo) values (dem_email, 'coach')
      on conflict (email) do update set ruolo = 'coach';

    -- ── 1. le righe di oggi sono abilitate; un admin aggiunge un abilitato ─
    if not exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = 'staff' and column_name = 'abilitato_il') then
      raise exception 'FALLITO: 1. manca la colonna staff.abilitato_il';
    end if;
    if (select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d
          join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
         where d.adrelid = 'public.staff'::regclass and a.attname = 'abilitato_il') is distinct from 'now()' then
      raise exception 'FALLITO: 1. staff.abilitato_il non ha default now() (le app vecchie aggiungerebbero coach non abilitati)';
    end if;
    if exists (select 1 from public.staff where ruolo = 'admin' and abilitato_il is null)
       or (select abilitato_il from public.staff where email = adm_email) is null then
      raise exception 'FALLITO: 1. un admin di oggi non è abilitato';
    end if;
    perform pg_temp.come(adm, adm_email);
    insert into public.staff (email, ruolo) values ('verifica-reg-da-admin@prova.invalid', 'coach');
    perform pg_temp.torna();
    if (select abilitato_il from public.staff where email = 'verifica-reg-da-admin@prova.invalid') is null then
      raise exception 'FALLITO: 1. un coach aggiunto da un admin non nasce abilitato';
    end if;

    k1 := pg_temp.coach('k1', 'Uno');
    k2 := pg_temp.coach('k2', 'Due');
    k3 := pg_temp.coach('k3', 'Tre');
    k4 := pg_temp.account('k4');
    insert into public.staff (email, ruolo) values (pg_temp.mail(k4), 'coach');

    -- ── 21. l'interruttore è un cancello anche nel database ──────────────
    -- Spento, solo admin o riga assente: iscrivimi_staff e collega_coach
    -- rifiutano con 42501 «registrazione chiusa», anche chiamate a mano. Poi
    -- `tutti` (dentro questa transazione, che si annulla): da qui in giù tutti
    -- i casi lo trovano acceso, anche in produzione dove oggi è spento.
    z21 := pg_temp.utente('z21', 'Chiuso');
    c21 := pg_temp.codice(k1);
    foreach st21 in array array['spenta', 'admin', null] loop
      delete from public.funzioni_app where nome = 'registrazione_aperta';
      if st21 is not null then
        insert into public.funzioni_app (nome, stato) values ('registrazione_aperta', st21);
      end if;
      perform pg_temp.come(z21, pg_temp.mail(z21));
      perform pg_temp.chiusa('select public.iscrivimi_staff(''coach'')',
        format('21. iscrivimi_staff(coach) con l''interruttore %s', coalesce(st21, 'assente')));
      perform pg_temp.chiusa('select public.iscrivimi_staff(''centro'', ''Box Chiuso'')',
        format('21. iscrivimi_staff(centro) con l''interruttore %s', coalesce(st21, 'assente')));
      perform pg_temp.chiusa(format('select public.collega_coach(%L)', c21),
        format('21. collega_coach con l''interruttore %s', coalesce(st21, 'assente')));
      -- Chi è GIÀ dello staff (riprova dopo una risposta persa) non trova il
      -- cancello: `gia_staff`, non «registrazione chiusa» (M-c). E niente di nuovo.
      perform pg_temp.come(k1, pg_temp.mail(k1));
      begin
        r := public.iscrivimi_staff('coach');
      exception when others then
        raise exception 'FALLITO: 21. un coach che riprova con l''interruttore % riceve l''errore «%» (atteso gia_staff)',
          coalesce(st21, 'assente'), sqlerrm;
      end;
      if r ->> 'stato' is distinct from 'gia_staff' then
        raise exception 'FALLITO: 21. un coach che riprova con l''interruttore % riceve % (atteso gia_staff)',
          coalesce(st21, 'assente'), r;
      end if;
      perform pg_temp.torna();
    end loop;
    if (select count(*) from public.staff where email = pg_temp.mail(k1)) <> 1
       or exists (select 1 from public.centri where titolare_id = k1) then
      raise exception 'FALLITO: 21. il coach che riprova a interruttore spento ha lasciato una riga nuova';
    end if;
    if exists (select 1 from public.staff where email = pg_temp.mail(z21))
       or exists (select 1 from public.centri where titolare_id = z21)
       or exists (select 1 from public.coach_atleti where athlete_id = z21)
       or (select used_by from public.invitation_codes where code = c21) is not null then
      raise exception 'FALLITO: 21. con l''interruttore spento è rimasta una traccia (staff, centro, coppia o codice usato)';
    end if;
    insert into public.funzioni_app (nome, stato) values ('registrazione_aperta', 'tutti')
      on conflict (nome) do update set stato = excluded.stato;
    perform pg_temp.come(z21, pg_temp.mail(z21));
    r := public.collega_coach(c21);
    if r ->> 'esito' is distinct from 'collegato' then
      raise exception 'FALLITO: 21. con l''interruttore a tutti collega_coach risponde % (atteso collegato)', r;
    end if;
    perform pg_temp.torna();

    -- ── 2. iscrizione da soli come coach: non abilitato, idempotente ─────
    n := pg_temp.utente('n', 'Nuovo');
    perform pg_temp.come(n, pg_temp.mail(n));
    r := public.iscrivimi_staff('coach');
    if r ->> 'stato' is distinct from 'fatto' or jsonb_typeof(r -> 'centro_id') is distinct from 'null' then
      raise exception 'FALLITO: 2. iscrivimi_staff(coach) risponde %', r;
    end if;
    r := public.iscrivimi_staff('coach');
    if r ->> 'stato' is distinct from 'gia_staff' then
      raise exception 'FALLITO: 2. la seconda iscrizione risponde % (atteso gia_staff)', r;
    end if;
    perform pg_temp.torna();
    if (select count(*) from public.staff where email = pg_temp.mail(n)) <> 1 then
      raise exception 'FALLITO: 2. la doppia iscrizione ha scritto due righe';
    end if;
    if not exists (select 1 from public.staff where email = pg_temp.mail(n)
                   and ruolo = 'coach' and abilitato_il is null) then
      raise exception 'FALLITO: 2. l''iscritto da solo non è un coach NON abilitato';
    end if;

    -- ── 3. iscrizione come centro; nomi non validi ──────────────────────
    cc := pg_temp.utente('cc', 'Titolare');
    perform pg_temp.come(cc, pg_temp.mail(cc));
    r := public.iscrivimi_staff('centro', '  Box Test  ');
    ce := (r ->> 'centro_id')::uuid;
    if r ->> 'stato' is distinct from 'fatto' or ce is null then
      raise exception 'FALLITO: 3. iscrivimi_staff(centro) risponde %', r;
    end if;
    r := public.iscrivimi_staff('centro', 'Box Test');
    if r ->> 'stato' is distinct from 'gia_staff' or (r ->> 'centro_id')::uuid is distinct from ce then
      raise exception 'FALLITO: 3. la seconda iscrizione del centro risponde % (atteso gia_staff con lo stesso centro)', r;
    end if;
    perform pg_temp.deve_fallire(format('select public.centro_crea_interno(%L, %L::uuid)', 'Abusivo', cc),
      '3. centro_crea_interno si chiama dal client');
    perform pg_temp.torna();
    if not exists (select 1 from public.centri c where c.id = ce and c.titolare_id = cc and c.nome = 'Box Test') then
      raise exception 'FALLITO: 3. il centro non ha il chiamante come titolare (o il nome non è ripulito)';
    end if;
    if not exists (select 1 from public.centro_membri where centro_id = ce and utente_id = cc and ruolo = 'titolare') then
      raise exception 'FALLITO: 3. il chiamante non è titolare in centro_membri';
    end if;
    select c.segnaposto_id into seg from public.centri c where c.id = ce;
    if seg is null or (select date from public.workouts where id = seg) is null
       or (select title from public.workouts where id = seg) <> 'Allenamento al Box Test' then
      raise exception 'FALLITO: 3. il centro non ha il segnaposto «Allenamento al …» con la data';
    end if;
    if (select abilitato_il from public.staff where email = pg_temp.mail(cc)) is not null then
      raise exception 'FALLITO: 3. il titolare iscritto da solo è già abilitato';
    end if;
    v := pg_temp.utente('v', 'Sbaglia');
    perform pg_temp.come(v, pg_temp.mail(v));
    perform pg_temp.deve_fallire_con('select public.iscrivimi_staff(''centro'', ''   '')', '22023', '3. centro con nome vuoto');
    perform pg_temp.deve_fallire_con('select public.iscrivimi_staff(''centro'')', '22023', '3. centro senza nome');
    perform pg_temp.deve_fallire_con(format('select public.iscrivimi_staff(%L, %L)', 'centro', repeat('x', 61)), '22023', '3. centro con nome di 61 caratteri');
    perform pg_temp.deve_fallire_con('select public.iscrivimi_staff(''admin'')', '22023', '3. tipo «admin»');
    perform pg_temp.deve_fallire_con('select public.iscrivimi_staff(null)', '22023', '3. tipo nullo');
    perform pg_temp.torna();
    if exists (select 1 from public.staff where email = pg_temp.mail(v)) then
      raise exception 'FALLITO: 3. una richiesta non valida ha scritto in staff';
    end if;

    -- ── 4. il demo e chi non ha fatto login non si iscrivono ────────────
    perform pg_temp.come(dem, dem_email);
    perform pg_temp.deve_fallire_con('select public.iscrivimi_staff(''coach'')', '42501', '4. il demo si iscrive come coach');
    perform pg_temp.deve_fallire_con('select public.iscrivimi_staff(''centro'', ''Box Demo'')', '42501', '4. il demo si iscrive come centro');
    perform pg_temp.torna();
    perform set_config('role', 'authenticated', true);   -- ruolo giusto, ma nessun utente
    perform pg_temp.deve_fallire_con('select public.iscrivimi_staff(''coach'')', '42501', '4. senza utente (JWT vuoto)');
    perform pg_temp.torna();
    perform set_config('role', 'anon', true);
    perform pg_temp.deve_fallire_con('select public.iscrivimi_staff(''coach'')', '42501', '4. anonimo');
    perform pg_temp.deve_fallire_con('select public.collega_coach(''X'')', '42501', '4. anonimo chiama collega_coach');
    perform pg_temp.deve_fallire_con('select public.codice_invito_coach(''X'')', '42501', '4. anonimo chiama codice_invito_coach');
    perform pg_temp.torna();
    if exists (select 1 from public.centri where nome = 'Box Demo') then
      raise exception 'FALLITO: 4. il demo ha creato un centro';
    end if;

    -- ── 5. abilitare: solo gli admin, non il demo ───────────────────────
    perform pg_temp.come(n, pg_temp.mail(n));
    if public.e_abilitato() then raise exception 'FALLITO: 5. il coach iscritto da solo risulta abilitato'; end if;
    perform pg_temp.come(adm, adm_email);
    if not public.e_abilitato() then raise exception 'FALLITO: 5. un admin non risulta abilitato'; end if;
    perform public.abilita_coach(upper(pg_temp.mail(n)) || ' ', true);   -- maiuscole e spazi come dall'app
    perform pg_temp.come(n, pg_temp.mail(n));
    if not public.e_abilitato() then raise exception 'FALLITO: 5. abilitato da un admin, e_abilitato() è falso'; end if;
    perform pg_temp.come(adm, adm_email);
    perform public.abilita_coach(pg_temp.mail(n), false);
    perform pg_temp.come(n, pg_temp.mail(n));
    if public.e_abilitato() then raise exception 'FALLITO: 5. disabilitato da un admin, e_abilitato() è vero'; end if;
    perform pg_temp.come(k1, pg_temp.mail(k1));
    if not public.e_abilitato() then raise exception 'FALLITO: 5. un coach aggiunto da un admin non è abilitato'; end if;
    perform pg_temp.deve_fallire_con(format('select public.abilita_coach(%L, true)', pg_temp.mail(n)), '42501', '5. un coach abilita');
    perform pg_temp.come(dem, dem_email);
    perform pg_temp.deve_fallire_con(format('select public.abilita_coach(%L, true)', pg_temp.mail(n)), '42501', '5. il demo abilita');
    -- …e nemmeno scrivendo la colonna da sé (se tornasse admin, la policy
    -- «staff scrittura admin» lo lascerebbe passare: la colonna non è sua)
    begin
      x := pg_temp.righe(format('update public.staff set abilitato_il = now() where email = %L', pg_temp.mail(n)));
    exception when others then
      x := 0;
    end;
    perform pg_temp.come(v, pg_temp.mail(v));   -- chi non è staff
    if public.e_abilitato() then raise exception 'FALLITO: 5. chi non è staff risulta abilitato'; end if;
    perform pg_temp.torna();
    if (select abilitato_il from public.staff where email = pg_temp.mail(n)) is not null then
      raise exception 'FALLITO: 5. il demo ha abilitato un coach scrivendo staff.abilitato_il';
    end if;

    -- ── 6. un atleta senza coach si collega col codice ──────────────────
    a6 := pg_temp.utente('a6', 'Sei');
    c6 := pg_temp.codice(k1);
    perform pg_temp.come(a6, pg_temp.mail(a6));
    r := public.codice_invito_coach(c6);
    if (r ->> 'valido')::boolean is not true or (r ->> 'coach_id')::uuid is distinct from k1
       or r ->> 'coach' is distinct from 'Uno Verifica' or (r ->> 'gia_mio')::boolean
       or (r ->> 'sono_staff')::boolean or jsonb_array_length(r -> 'attuali') <> 0 then
      raise exception 'FALLITO: 6. codice_invito_coach prima del collegamento risponde %', r;
    end if;
    r := public.collega_coach(c6);
    if r ->> 'esito' is distinct from 'collegato' or (r ->> 'coach_id')::uuid is distinct from k1 then
      raise exception 'FALLITO: 6. collega_coach risponde % (atteso collegato)', r;
    end if;
    r := public.collega_coach(c6);
    if r ->> 'esito' is distinct from 'collegato' then
      raise exception 'FALLITO: 6. il secondo collega_coach risponde % (atteso collegato)', r;
    end if;
    r := public.codice_invito_coach(c6);
    if (r ->> 'valido')::boolean is not true or (r ->> 'gia_mio')::boolean is not true then
      raise exception 'FALLITO: 6. il codice già usato da me non risulta gia_mio: %', r;
    end if;
    perform pg_temp.torna();
    c6b := pg_temp.codice(k1);   -- un altro codice dello STESSO coach
    perform pg_temp.come(a6, pg_temp.mail(a6));
    r := public.codice_invito_coach(c6b);
    if (r ->> 'valido')::boolean is not true or (r ->> 'gia_mio')::boolean is not true
       or r -> 'attuali' <> '["Uno Verifica"]'::jsonb then
      raise exception 'FALLITO: 6. il codice di un coach che mi segue già non risulta gia_mio: %', r;
    end if;
    r := public.collega_coach(c6b);
    if r ->> 'esito' is distinct from 'gia_seguito' then
      raise exception 'FALLITO: 6. un codice del coach che mi segue già risponde % (atteso gia_seguito)', r;
    end if;
    perform pg_temp.torna();
    if (select count(*) from public.coach_atleti where athlete_id = a6) <> 1
       or not exists (select 1 from public.coach_atleti where athlete_id = a6 and coach_id = k1) then
      raise exception 'FALLITO: 6. dopo i collegamenti a6 non ha UNA riga col coach k1';
    end if;
    if (select used_by from public.invitation_codes where code = c6) is distinct from a6 then
      raise exception 'FALLITO: 6. il codice usato non è segnato';
    end if;
    if (select used_by from public.invitation_codes where code = c6b) is not null then
      raise exception 'FALLITO: 6. il codice del coach che lo seguiva già è stato consumato';
    end if;

    -- ── 7. già seguito: tenere tutti e due, o passare al nuovo ──────────
    a7 := pg_temp.utente('a7', 'Sette');
    insert into public.coach_atleti (athlete_id, coach_id) values (a7, k1);
    c7 := pg_temp.codice(k2);
    c7b := pg_temp.codice(k3);
    perform pg_temp.come(a7, pg_temp.mail(a7));
    r := public.codice_invito_coach(c7);
    if (r ->> 'gia_mio')::boolean or r -> 'attuali' <> '["Uno Verifica"]'::jsonb then
      raise exception 'FALLITO: 7. codice_invito_coach non dice chi lo segue: %', r;
    end if;
    r := public.collega_coach(c7, false);
    if r ->> 'esito' is distinct from 'collegato' then raise exception 'FALLITO: 7. «tieni tutti e due» risponde %', r; end if;
    perform pg_temp.torna();
    if (select count(*) from public.coach_atleti where athlete_id = a7) <> 2 then
      raise exception 'FALLITO: 7. «tieni tutti e due» non ha lasciato due coach';
    end if;
    perform pg_temp.come(a7, pg_temp.mail(a7));
    r := public.collega_coach(c7b, true);
    if r ->> 'esito' is distinct from 'collegato' then raise exception 'FALLITO: 7. «passa a» risponde %', r; end if;
    perform pg_temp.torna();
    if (select array_agg(coach_id) from public.coach_atleti where athlete_id = a7) <> array[k3] then
      raise exception 'FALLITO: 7. dopo «passa a» a7 non ha SOLO il coach nuovo';
    end if;

    -- Un admin sposta a7 da k3 a k2. Il codice vecchio di k3 (già usato da a7)
    -- non deve riportare k3, né togliere k2, nemmeno con «passa a».
    delete from public.coach_atleti where athlete_id = a7 and coach_id = k3;
    insert into public.coach_atleti (athlete_id, coach_id) values (a7, k2);
    perform pg_temp.come(a7, pg_temp.mail(a7));
    r := public.collega_coach(c7b, false);
    if r ->> 'esito' is distinct from 'non_valido' then
      raise exception 'FALLITO: 7. il codice vecchio di un coach da cui un admin l''ha spostato risponde % (atteso non_valido)', r;
    end if;
    r := public.collega_coach(c7b, true);
    if r ->> 'esito' is distinct from 'non_valido' then
      raise exception 'FALLITO: 7. lo stesso codice vecchio con «passa a» risponde % (atteso non_valido)', r;
    end if;
    r := public.codice_invito_coach(c7b);
    if (r ->> 'valido')::boolean or jsonb_typeof(r -> 'coach_id') <> 'null' then
      raise exception 'FALLITO: 7. codice_invito_coach dà per valido il codice vecchio: %', r;
    end if;
    -- il codice di k2, che lo segue ancora: collegato, e non cambia niente
    r := public.collega_coach(c7, true);
    if r ->> 'esito' is distinct from 'collegato' then
      raise exception 'FALLITO: 7. il codice del coach che lo segue ancora risponde % (atteso collegato)', r;
    end if;
    perform pg_temp.torna();
    if (select array_agg(coach_id) from public.coach_atleti where athlete_id = a7) <> array[k2] then
      raise exception 'FALLITO: 7. dopo lo spostamento dell''admin a7 non ha SOLO k2';
    end if;

    -- ── 8. codici non validi: niente collegamento, niente segnato ───────
    a8 := pg_temp.utente('a8', 'Otto');
    c8d := pg_temp.codice(k1);
    update public.invitation_codes set is_active = false where code = c8d;
    c8u := pg_temp.codice(k1);
    update public.invitation_codes set is_active = false, used_by = a6, used_at = now() where code = c8u;
    c8x := pg_temp.codice(a6);   -- creato da chi non è staff
    perform pg_temp.come(a8, pg_temp.mail(a8));
    foreach t in array array['VERREG-NON-ESISTE', c8d, c8u, c8x, ''] loop
      r := public.collega_coach(t);
      if r ->> 'esito' is distinct from 'non_valido' then
        raise exception 'FALLITO: 8. il codice «%» risponde % (atteso non_valido)', t, r;
      end if;
      r := public.codice_invito_coach(t);
      if (r ->> 'valido')::boolean or jsonb_typeof(r -> 'coach') <> 'null' or jsonb_typeof(r -> 'coach_id') <> 'null' then
        raise exception 'FALLITO: 8. codice_invito_coach su «%» risponde %', t, r;
      end if;
    end loop;
    r := public.collega_coach(null);
    if r ->> 'esito' is distinct from 'non_valido' then raise exception 'FALLITO: 8. il codice nullo risponde %', r; end if;
    perform pg_temp.torna();
    if exists (select 1 from public.coach_atleti where athlete_id = a8) then
      raise exception 'FALLITO: 8. un codice non valido ha collegato un coach';
    end if;
    if (select used_by from public.invitation_codes where code = c8d) is not null
       or (select used_by from public.invitation_codes where code = c8u) is distinct from a6
       or (select used_by from public.invitation_codes where code = c8x) is not null then
      raise exception 'FALLITO: 8. un codice non valido è stato segnato';
    end if;

    -- ── 9. lo staff non si collega; chi non ha il profilo sì, al trigger ─
    c9 := pg_temp.codice(k1);
    perform pg_temp.come(k2, pg_temp.mail(k2));
    r := public.collega_coach(c9);
    if r ->> 'esito' is distinct from 'staff' then raise exception 'FALLITO: 9. uno dello staff risponde % (atteso staff)', r; end if;
    r := public.codice_invito_coach(c9);
    if (r ->> 'sono_staff')::boolean is not true then raise exception 'FALLITO: 9. sono_staff falso per un coach: %', r; end if;
    perform pg_temp.torna();
    if (select used_by from public.invitation_codes where code = c9) is not null then
      raise exception 'FALLITO: 9. il codice è stato consumato da uno dello staff';
    end if;
    s9 := pg_temp.account('s9');
    perform pg_temp.come(s9, pg_temp.mail(s9));
    r := public.collega_coach(c9);
    if r ->> 'esito' is distinct from 'senza_profilo' then raise exception 'FALLITO: 9. senza profilo risponde % (atteso senza_profilo)', r; end if;
    perform pg_temp.torna();
    if (select used_by from public.invitation_codes where code = c9) is distinct from s9 then
      raise exception 'FALLITO: 9. senza profilo, il codice non resta segnato';
    end if;
    if exists (select 1 from public.coach_atleti where athlete_id = s9) then
      raise exception 'FALLITO: 9. senza profilo è comparsa una riga coach_atleti';
    end if;
    perform pg_temp.come(s9, pg_temp.mail(s9));
    insert into public.athletes (id, name, surname) values (s9, 'Nove', 'Verifica');
    perform pg_temp.torna();
    if not exists (select 1 from public.coach_atleti where athlete_id = s9 and coach_id = k1) then
      raise exception 'FALLITO: 9. al profilo creato il trigger non ha collegato il coach del codice';
    end if;

    -- ── 10. le funzioni del codice invito restano com'erano ────────────
    -- (tempo 1 di codici_invito_2026-11-11.sql). In produzione, al 09/12/2026,
    -- NON ci sono: possono mancare. La migrazione non le crea e non le cambia
    -- (tools/prova-registrazione/prova.sh lo controlla confrontando prima e
    -- dopo, con e senza). Qui: al più UNA per nome (un secondo overload fa
    -- rifiutare a PostgREST la chiamata delle app vecchie, PGRST203) e, se c'è,
    -- con la firma e il comportamento di prima.
    if (select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace
         where s.nspname = 'public' and p.proname = 'riscatta_codice_invito') > 1
       or (select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace
         where s.nspname = 'public' and p.proname = 'codice_invito_valido') > 1 then
      raise exception 'FALLITO: 10. riscatta_codice_invito o codice_invito_valido hanno più di un overload (PGRST203 per le app vecchie)';
    end if;
    if to_regprocedure('public.codice_invito_valido(text)') is not null then
      if pg_get_function_result('public.codice_invito_valido(text)'::regprocedure) <> 'boolean' then
        raise exception 'FALLITO: 10. codice_invito_valido: firma cambiata';
      end if;
      c10 := pg_temp.codice(k1);
      perform set_config('role', 'anon', true);
      execute 'select public.codice_invito_valido($1)::int' into x using c10;
      if x is distinct from 1 then raise exception 'FALLITO: 10. codice_invito_valido rifiuta un codice libero (anonimo)'; end if;
      perform pg_temp.torna();
    else
      raise notice 'AVVISO: 10. codice_invito_valido non c''è (come in produzione al 09/12/2026)';
    end if;
    if to_regprocedure('public.riscatta_codice_invito(text)') is not null then
      if pg_get_function_result('public.riscatta_codice_invito(text)'::regprocedure) <> 'boolean' then
        raise exception 'FALLITO: 10. riscatta_codice_invito: firma cambiata';
      end if;
      c10 := pg_temp.codice(k1);
      perform pg_temp.come(a8, pg_temp.mail(a8));
      execute 'select public.riscatta_codice_invito($1)::int' into x using c10;
      if x is distinct from 1 then raise exception 'FALLITO: 10. riscatta_codice_invito non riscatta'; end if;
      execute 'select public.riscatta_codice_invito($1)::int' into x using c10;
      if x is distinct from 1 then raise exception 'FALLITO: 10. riscatta_codice_invito non riconosce il codice già suo'; end if;
      perform pg_temp.torna();
      if exists (select 1 from public.coach_atleti where athlete_id = a8) then
        raise exception 'FALLITO: 10. riscatta_codice_invito ora crea coach_atleti (deve restare identica)';
      end if;
      if (select used_by from public.invitation_codes where code = c10) is distinct from a8 then
        raise exception 'FALLITO: 10. riscatta_codice_invito non ha segnato il codice';
      end if;
      update public.invitation_codes set used_by = null, used_at = null, is_active = true where code = c10;  -- a8 torna senza codice
    else
      raise notice 'AVVISO: 10. riscatta_codice_invito non c''è (come in produzione al 09/12/2026)';
    end if;

    -- ── 11. codice_invito_coach non mostra email ────────────────────────
    c11 := pg_temp.codice(k4);   -- k4 non ha scheda: nessun nome
    perform pg_temp.come(a7, pg_temp.mail(a7));
    r := public.codice_invito_coach(c11);
    if (r ->> 'valido')::boolean is not true or jsonb_typeof(r -> 'coach') <> 'null' or r::text like '%@%' then
      raise exception 'FALLITO: 11. coach senza nome: % (deve essere valido, coach null, senza email)', r;
    end if;
    perform pg_temp.torna();
    insert into public.coach_atleti (athlete_id, coach_id) values (a7, k4);
    perform pg_temp.come(a7, pg_temp.mail(a7));
    r := public.codice_invito_coach(c7);
    if r::text like '%@%' or jsonb_array_length(r -> 'attuali') <> 2 then
      raise exception 'FALLITO: 11. con un coach attuale senza nome: % (due attuali, nessuna email)', r;
    end if;
    perform pg_temp.torna();
    delete from public.coach_atleti where athlete_id = a7 and coach_id = k4;

    -- ── 12. note vocali: si modificano e cancellano solo le proprie ─────
    insert into storage.objects (bucket_id, name, owner) values ('voice-notes', 'verifica-reg/' || gen_random_uuid() || '.m4a', k1) returning id into o1;
    insert into storage.objects (bucket_id, name, owner) values ('voice-notes', 'verifica-reg/' || gen_random_uuid() || '.m4a', k2) returning id into o2;
    insert into storage.objects (bucket_id, name, owner) values ('voice-notes', 'verifica-reg/' || gen_random_uuid() || '.m4a', k2) returning id into o3;
    insert into storage.objects (bucket_id, name, owner) values ('voice-notes', 'verifica-reg/' || gen_random_uuid() || '.m4a', a6) returning id into o4;
    perform pg_temp.come(k2, pg_temp.mail(k2));
    if pg_temp.righe_storage(format('update storage.objects set name = name where id = %L', o1)) <> 0 then
      raise exception 'FALLITO: 12. un coach modifica il vocale di un altro';
    end if;
    if pg_temp.righe_storage(format('delete from storage.objects where id = %L', o1)) <> 0 then
      raise exception 'FALLITO: 12. un coach cancella il vocale di un altro';
    end if;
    if pg_temp.righe_storage(format('delete from storage.objects where id = %L', o4)) <> 0 then
      raise exception 'FALLITO: 12. un coach cancella il vocale di un atleta non suo';
    end if;
    -- Senza una policy SELECT su voice-notes (produzione, 10/12/2026: il bucket è
    -- pubblico, si legge dall'URL) Postgres non lascia aggiornare né cancellare
    -- nessuna riga, nemmeno la propria: era così anche prima della migrazione.
    if exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
               and cmd in ('SELECT', 'ALL') and coalesce(qual, '') like '%voice-notes%') then
      if pg_temp.righe_storage(format('update storage.objects set name = name where id = %L', o2)) = 0 then
        raise exception 'FALLITO: 12. un coach non modifica il suo vocale';
      end if;
      if pg_temp.righe_storage(format('delete from storage.objects where id = %L', o2)) = 0 then
        raise exception 'FALLITO: 12. un coach non cancella il suo vocale (il walkie-talkie di Home.jsx lo fa)';
      end if;
    else
      raise notice 'AVVISO: 12. nessuna policy SELECT su voice-notes: nemmeno il proprietario modifica o cancella il file (com''era prima). Il remove() del walkie-talkie non toglie il file.';
    end if;
    perform pg_temp.torna();
    perform set_config('role', 'anon', true);
    if pg_temp.righe_storage(format('delete from storage.objects where id = %L', o3)) <> 0
       or pg_temp.righe_storage(format('update storage.objects set name = name where id = %L', o3)) <> 0 then
      raise exception 'FALLITO: 12. un anonimo modifica o cancella un vocale';
    end if;
    perform pg_temp.come(adm, adm_email);
    if exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
               and cmd in ('SELECT', 'ALL') and coalesce(qual, '') like '%voice-notes%')
       and pg_temp.righe_storage(format('delete from storage.objects where id = %L', o1)) = 0 then
      raise exception 'FALLITO: 12. un admin non cancella un vocale';
    end if;
    perform pg_temp.torna();

    -- ── 13. catalogo scarpe: i modelli base solo agli admin ─────────────
    insert into public.scarpe_catalogo (marca, modello, creato_da)
      values ('VerificaReg', 'Base ' || gen_random_uuid(), adm) returning id into m_adm;
    insert into public.scarpe_catalogo (marca, modello, creato_da)
      values ('VerificaReg', 'Custom ' || gen_random_uuid(), k1) returning id into m_k1;
    insert into storage.objects (bucket_id, name, owner) values ('scarpe', 'verifica-reg-' || gen_random_uuid() || '.webp', adm) returning id into s1;
    insert into storage.objects (bucket_id, name, owner) values ('scarpe', 'verifica-reg-' || gen_random_uuid() || '.webp', k1) returning id into s2;
    perform pg_temp.come(k1, pg_temp.mail(k1));
    if pg_temp.righe(format('update public.scarpe_catalogo set modello = modello || '' x'' where id = %L', m_adm)) <> 0 then
      raise exception 'FALLITO: 13. un coach modifica un modello base';
    end if;
    if pg_temp.righe(format('delete from public.scarpe_catalogo where id = %L', m_adm)) <> 0 then
      raise exception 'FALLITO: 13. un coach cancella un modello base';
    end if;
    perform pg_temp.deve_fallire(format('update public.scarpe_catalogo set creato_da = %L where id = %L', k2, m_k1),
      '13. un coach regala il suo modello a un altro');
    if pg_temp.righe(format('update public.scarpe_catalogo set modello = modello || '' x'' where id = %L', m_k1)) <> 1 then
      raise exception 'FALLITO: 13. un coach non modifica il suo modello';
    end if;
    insert into public.scarpe_catalogo (marca, modello) values ('VerificaReg', 'Nuovo ' || gen_random_uuid());
    perform pg_temp.deve_fallire(format('insert into public.scarpe_catalogo (marca, modello, creato_da) values (%L, %L, %L)',
      'VerificaReg', 'Falso base ' || gen_random_uuid(), adm), '13. un coach inserisce un modello a nome di un admin');
    if pg_temp.righe_storage(format('delete from storage.objects where id = %L', s1)) <> 0
       or pg_temp.righe_storage(format('update storage.objects set name = name where id = %L', s1)) <> 0 then
      raise exception 'FALLITO: 13. un coach modifica o cancella la foto di un modello base';
    end if;
    if pg_temp.righe_storage(format('update storage.objects set name = name where id = %L', s2)) = 0 then
      raise exception 'FALLITO: 13. un coach non modifica la foto del suo modello';
    end if;
    perform pg_temp.torna();
    select id into m_nuovo from public.scarpe_catalogo where marca = 'VerificaReg' and modello like 'Nuovo %' and creato_da = k1;
    if m_nuovo is null then raise exception 'FALLITO: 13. il modello aggiunto dal coach non è suo (creato_da)'; end if;
    perform pg_temp.come(k2, pg_temp.mail(k2));
    if pg_temp.righe(format('delete from public.scarpe_catalogo where id = %L', m_nuovo)) <> 0
       or pg_temp.righe(format('delete from public.scarpe_catalogo where id = %L', m_k1)) <> 0 then
      raise exception 'FALLITO: 13. un coach cancella il modello custom di un altro coach';
    end if;
    perform pg_temp.come(k1, pg_temp.mail(k1));
    if pg_temp.righe(format('delete from public.scarpe_catalogo where id = %L', m_nuovo)) <> 1 then
      raise exception 'FALLITO: 13. un coach non cancella il modello che ha appena aggiunto';
    end if;
    perform pg_temp.come(dem, dem_email);
    if pg_temp.righe(format('update public.scarpe_catalogo set modello = modello where id = %L', m_adm)) <> 0 then
      raise exception 'FALLITO: 13. il demo modifica il catalogo';
    end if;
    perform pg_temp.come(adm, adm_email);
    if pg_temp.righe(format('update public.scarpe_catalogo set modello = modello where id = %L', m_k1)) <> 1
       or pg_temp.righe(format('delete from public.scarpe_catalogo where id = %L', m_adm)) <> 1 then
      raise exception 'FALLITO: 13. un admin non modifica o non cancella un modello';
    end if;
    if pg_temp.righe_storage(format('delete from storage.objects where id = %L', s2)) = 0 then
      raise exception 'FALLITO: 13. un admin non cancella la foto di un modello';
    end if;
    perform pg_temp.torna();

    -- ── 14. un coach non si prende la scheda di un utente registrato ────
    r14 := pg_temp.account('r14');   -- registrato, profilo non ancora fatto
    perform pg_temp.come(k1, pg_temp.mail(k1));
    perform pg_temp.deve_fallire(format('insert into public.athletes (id, name, surname) values (%L, %L, %L)', r14, 'Preso', 'Verifica'),
      '14. un coach crea la riga athletes di un utente registrato');
    m14 := gen_random_uuid();
    insert into public.athletes (id, name, surname) values (m14, 'Manuale', 'Verifica');
    insert into public.athletes (name, surname) values ('ManualeSenzaId', 'VerificaReg');   -- come Athletes.jsx
    perform pg_temp.come(a8, pg_temp.mail(a8));
    perform pg_temp.deve_fallire(format('insert into public.athletes (id, name, surname) values (%L, %L, %L)', gen_random_uuid(), 'Altro', 'Verifica'),
      '14. un atleta crea la riga athletes di un altro');
    perform pg_temp.torna();
    if exists (select 1 from public.athletes where id = r14) then
      raise exception 'FALLITO: 14. la riga dell''utente registrato esiste';
    end if;
    if not exists (select 1 from public.coach_atleti where athlete_id = m14 and coach_id = k1)
       or not exists (select 1 from public.coach_atleti ca join public.athletes a on a.id = ca.athlete_id
                      where a.name = 'ManualeSenzaId' and a.surname = 'VerificaReg' and ca.coach_id = k1) then
      raise exception 'FALLITO: 14. l''atleta creato a mano non è del coach che l''ha creato';
    end if;

    -- ── 15. pdf_coach: il coach, i suoi atleti, chi ha un suo workout, gli admin ─
    if to_regclass('public.pdf_coach') is null then
      raise notice 'AVVISO: 15. saltato, la tabella pdf_coach non c''è';
    else
      execute 'insert into public.pdf_coach (coach_id, nome_firma) values ($1, ''Uno''), ($2, ''Due'')
               on conflict (coach_id) do update set nome_firma = excluded.nome_firma' using k1, k2;
      perform pg_temp.come(k2, pg_temp.mail(k2));
      if pg_temp.conta(format('select 1 from public.pdf_coach where coach_id = %L', k1)) <> 0 then
        raise exception 'FALLITO: 15. un coach legge il template PDF di un altro coach';
      end if;
      perform pg_temp.come(a6, pg_temp.mail(a6));
      if pg_temp.conta(format('select 1 from public.pdf_coach where coach_id = %L', k1)) <> 1 then
        raise exception 'FALLITO: 15. l''atleta non legge il template del suo coach';
      end if;
      if pg_temp.conta(format('select 1 from public.pdf_coach where coach_id = %L', k2)) <> 0 then
        raise exception 'FALLITO: 15. l''atleta legge il template di un coach non suo';
      end if;
      perform pg_temp.come(k1, pg_temp.mail(k1));
      if pg_temp.conta(format('select 1 from public.pdf_coach where coach_id = %L', k1)) <> 1 then
        raise exception 'FALLITO: 15. il coach non legge il suo template';
      end if;
      perform pg_temp.come(adm, adm_email);
      if pg_temp.conta(format('select 1 from public.pdf_coach where coach_id in (%L, %L)', k1, k2)) <> 2 then
        raise exception 'FALLITO: 15. un admin non legge i template';
      end if;
      perform pg_temp.torna();
    end if;

    -- ── 16. gli admin vedono anche gli atleti liberi (10/12/2026) ───────
    -- «L'admin può vedere sempre tutto»: scheda, assegnazioni e allenamento
    -- libero. Un coach (anche il demo) no, finché l'atleta non è suo.
    l16 := pg_temp.utente('l16', 'Libero');
    insert into public.workouts (title, date, sections, creato_da)
      values ('Verifica libero', current_date, '{"category": "Custom", "isAutonomous": true}', l16) returning id into wl;
    insert into public.athlete_workouts (athlete_id, workout_id) values (l16, wl);
    m16 := gen_random_uuid();
    insert into public.athletes (id, name, surname) values (m16, 'Manuale', 'SenzaCoach');   -- come oggi: senza account, senza coach
    if not public.atleta_libero(l16) or public.atleta_libero(m16) or public.atleta_libero(a6) then
      raise exception 'FALLITO: 16. atleta_libero sbaglia (libero %, manuale %, col coach %)',
        public.atleta_libero(l16), public.atleta_libero(m16), public.atleta_libero(a6);
    end if;
    perform pg_temp.come(adm, adm_email);
    if pg_temp.conta(format('select 1 from public.athletes where id = %L', l16)) <> 1
       or pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L', l16)) <> 1
       or pg_temp.conta(format('select 1 from public.workouts where id = %L', wl)) <> 1 then
      raise exception 'FALLITO: 16. un admin non vede un atleta libero (scheda, assegnazioni o allenamento libero)';
    end if;
    if pg_temp.conta(format('select 1 from public.athletes where id = %L', m16)) <> 1 then
      raise exception 'FALLITO: 16. un admin non vede più un atleta senza coach creato a mano';
    end if;
    if pg_temp.conta(format('select 1 from public.athletes where id = %L', a6)) <> 1 then
      raise exception 'FALLITO: 16. un admin non vede un atleta con il coach';
    end if;
    -- Il demo è un coach: l'atleta libero non è suo, e nemmeno quello creato a mano senza coach.
    perform pg_temp.come(dem, dem_email);
    if pg_temp.conta(format('select 1 from public.athletes where id = %L', l16)) <> 0
       or pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L', l16)) <> 0
       or pg_temp.conta(format('select 1 from public.workouts where id = %L', wl)) <> 0 then
      raise exception 'FALLITO: 16. il demo (coach) vede un atleta libero non suo';
    end if;
    if pg_temp.conta(format('select 1 from public.athletes where id = %L', m16)) <> 0 then
      raise exception 'FALLITO: 16. il demo (coach) vede un atleta senza coach creato a mano: è ancora admin?';
    end if;
    perform pg_temp.torna();
    perform pg_temp.come((select id from auth.users where lower(email) = 'federico_leo@hotmail.it' limit 1), 'federico_leo@hotmail.it');
    if pg_temp.conta(format('select 1 from public.workouts where id = %L', wl)) <> 1 then
      raise exception 'FALLITO: 16. federico_leo@hotmail.it (legge tutti i workout) non vede l''allenamento di un atleta libero';
    end if;
    perform pg_temp.come(l16, pg_temp.mail(l16));
    if pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L', l16)) <> 1
       or pg_temp.conta(format('select 1 from public.workouts where id = %L', wl)) <> 1 then
      raise exception 'FALLITO: 16. l''atleta libero non vede il suo allenamento';
    end if;
    perform pg_temp.torna();
    c16 := pg_temp.codice(k2);
    perform pg_temp.come(l16, pg_temp.mail(l16));
    r := public.collega_coach(c16);
    if r ->> 'esito' is distinct from 'collegato' then raise exception 'FALLITO: 16. collega_coach dell''atleta libero risponde %', r; end if;
    perform pg_temp.come(k2, pg_temp.mail(k2));
    if pg_temp.conta(format('select 1 from public.athletes where id = %L', l16)) <> 1
       or pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L', l16)) <> 1
       or pg_temp.conta(format('select 1 from public.workouts where id = %L', wl)) <> 1 then
      raise exception 'FALLITO: 16. il coach non vede l''atleta che si è appena collegato';
    end if;
    perform pg_temp.come(adm, adm_email);
    if pg_temp.conta(format('select 1 from public.athletes where id = %L', l16)) <> 1 then
      raise exception 'FALLITO: 16. collegato a un coach, l''admin non lo vede';
    end if;
    perform pg_temp.torna();

    -- ── 18. le schede dello staff restano visibili agli admin ───────────
    -- Admin e coach hanno una riga athletes e nessun coach: non sono «liberi»
    -- (ma le loro notifiche non ripiegano sugli admin, se non sono admin: caso 23).
    if public.atleta_libero(k1) or public.atleta_libero(n) or public.atleta_libero(adm) or public.atleta_libero(dem) then
      raise exception 'FALLITO: 18. atleta_libero vero per uno dello staff';
    end if;
    perform pg_temp.come(adm, adm_email);
    if pg_temp.conta(format('select 1 from public.athletes where id in (%L, %L, %L)', k1, n, dem)) <> 3 then
      raise exception 'FALLITO: 18. un admin non vede le schede dello staff (un coach, un coach iscritto da solo, il demo)';
    end if;
    -- Il demo, ora coach, non vede le schede degli altri coach (da admin le vedeva).
    perform pg_temp.come(dem, dem_email);
    if pg_temp.conta(format('select 1 from public.athletes where id in (%L, %L)', k1, n)) <> 0 then
      raise exception 'FALLITO: 18. il demo vede le schede degli altri coach: è ancora admin?';
    end if;
    perform pg_temp.torna();

    -- ── 17. elenco_staff ha abilitato_il e iscritto_il ──────────────────
    t := pg_get_function_result('public.elenco_staff()'::regprocedure);
    if t not like '%abilitato_il timestamp with time zone%' or t not like '%iscritto_il timestamp with time zone%'
       or t not like 'TABLE(email text, ruolo text, user_id uuid, nome text,%' then
      raise exception 'FALLITO: 17. elenco_staff restituisce %', t;
    end if;
    perform pg_temp.come(adm, adm_email);
    if pg_temp.conta(format('select 1 from public.elenco_staff() where email = %L and abilitato_il is null and iscritto_il is not null and nome = %L',
                            pg_temp.mail(n), 'Nuovo Verifica')) <> 1 then
      raise exception 'FALLITO: 17. elenco_staff non mostra il coach iscritto da solo, non abilitato, con la data';
    end if;
    perform pg_temp.come(k1, pg_temp.mail(k1));
    if pg_temp.conta('select 1 from public.elenco_staff()') <> 0 then
      raise exception 'FALLITO: 17. elenco_staff risponde a un coach';
    end if;
    perform pg_temp.torna();

    -- ── 19. l'interruttore si legge senza accesso, ma solo quello ────────
    insert into public.funzioni_app (nome, stato) values ('registrazione_aperta', 'tutti'), ('scarpe', 'tutti'), ('centro', 'tutti')
      on conflict (nome) do update set stato = excluded.stato;
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    perform set_config('role', 'anon', true);
    if pg_temp.conta('select 1 from public.funzioni_app where nome = ''registrazione_aperta''') <> 1 then
      raise exception 'FALLITO: 19. anon non legge l''interruttore registrazione_aperta';
    end if;
    if pg_temp.conta('select 1 from public.funzioni_app where nome <> ''registrazione_aperta''') <> 0 then
      raise exception 'FALLITO: 19. anon legge altre righe di funzioni_app (scarpe, centro…)';
    end if;
    begin
      insert into public.funzioni_app (nome, stato) values ('x_anon', 'tutti');
      raise exception 'FALLITO: 19. anon scrive in funzioni_app';
    exception when insufficient_privilege or others then
      if sqlerrm like 'FALLITO%' then raise; end if;
    end;
    perform pg_temp.torna();

    -- ── 20. i messaggi «tutti» degli admin arrivano anche agli atleti liberi ─
    -- (10/12/2026: la policy «messaggi_coach lettura» non si tocca più.)
    m20 := pg_temp.utente('l20', 'Libero2');
    insert into public.messaggi_coach (testo, autore, destinatari) values ('Verifica tutti', adm, 'tutti');
    perform pg_temp.come(m20, pg_temp.mail(m20));
    if pg_temp.conta('select 1 from public.messaggi_coach where testo = ''Verifica tutti''') <> 1 then
      raise exception 'FALLITO: 20. un atleta libero non legge un messaggio «tutti» di un admin';
    end if;
    perform pg_temp.come(a6, pg_temp.mail(a6));
    if pg_temp.conta('select 1 from public.messaggi_coach where testo = ''Verifica tutti''') <> 1 then
      raise exception 'FALLITO: 20. un atleta seguito non legge un messaggio «tutti» di un admin';
    end if;
    perform pg_temp.come(adm, adm_email);
    if pg_temp.conta('select 1 from public.messaggi_coach where testo = ''Verifica tutti''') <> 1 then
      raise exception 'FALLITO: 20. un admin non legge un messaggio «tutti»';
    end if;
    perform pg_temp.torna();
    -- Si collega a un coach: lo legge ancora.
    insert into public.coach_atleti (coach_id, athlete_id) values (k1, m20);
    perform pg_temp.come(m20, pg_temp.mail(m20));
    if pg_temp.conta('select 1 from public.messaggi_coach where testo = ''Verifica tutti''') <> 1 then
      raise exception 'FALLITO: 20. un atleta collegato a un coach non legge più i messaggi «tutti»';
    end if;
    -- Un messaggio «tutti» di un COACH (il demo) non arriva a chi non è suo.
    perform pg_temp.torna();
    insert into public.messaggi_coach (testo, autore, destinatari) values ('Verifica tutti demo', dem, 'tutti');
    perform pg_temp.come(m20, pg_temp.mail(m20));
    if pg_temp.conta('select 1 from public.messaggi_coach where testo = ''Verifica tutti demo''') <> 0 then
      raise exception 'FALLITO: 20. un «tutti» del demo (coach) arriva a un atleta non suo: il demo è ancora admin?';
    end if;
    perform pg_temp.torna();

    -- ── 22. atleta_libero è solo delle Edge Function; workout_di_liberi non c'è ─
    -- (10/12/2026: nessuna policy usa più atleta_libero, quindi nessun utente la chiama.)
    if to_regprocedure('public.workout_di_liberi(uuid)') is not null then
      raise exception 'FALLITO: 22. workout_di_liberi esiste ancora';
    end if;
    if has_function_privilege('authenticated', 'public.atleta_libero(uuid)', 'execute')
       or has_function_privilege('anon', 'public.atleta_libero(uuid)', 'execute') then
      raise exception 'FALLITO: 22. authenticated o anon possono chiamare atleta_libero';
    end if;
    if exists (select 1 from pg_roles where rolname = 'service_role')
       and not has_function_privilege('service_role', 'public.atleta_libero(uuid)', 'execute') then
      raise exception 'FALLITO: 22. service_role (send-reminders) non può chiamare atleta_libero';
    end if;

    if has_function_privilege('authenticated', 'public.niente_ripiego_admin(uuid)', 'execute')
       or has_function_privilege('anon', 'public.niente_ripiego_admin(uuid)', 'execute') then
      raise exception 'FALLITO: 22. authenticated o anon possono chiamare niente_ripiego_admin';
    end if;
    if exists (select 1 from pg_roles where rolname = 'service_role')
       and not has_function_privilege('service_role', 'public.niente_ripiego_admin(uuid)', 'execute') then
      raise exception 'FALLITO: 22. service_role (send-reminders) non può chiamare niente_ripiego_admin';
    end if;

    -- ── 23. il ripiego sugli admin dipende da CHI è l'atleta (I-a) ──────
    -- Senza coach, la notifica va agli admin solo per gli atleti di prima e per
    -- i membri dei centri di un admin. Mai per un libero, per lo staff non
    -- admin (anche il demo), per i membri del centro aperto da sé (ce, di cc).
    e23 := pg_temp.utente('e23', 'CentroAperto');
    insert into public.centro_membri (centro_id, utente_id, ruolo) values (ce, e23, 'atleta');
    ca23 := public.centro_crea_interno('Box Admin Verifica', adm);
    f23 := pg_temp.utente('f23', 'CentroAdmin');
    insert into public.centro_membri (centro_id, utente_id, ruolo) values (ca23, f23, 'atleta');
    g23 := pg_temp.utente('g23', 'DueCentri');
    insert into public.centro_membri (centro_id, utente_id, ruolo) values (ca23, g23, 'atleta'), (ce, g23, 'atleta');
    h23 := pg_temp.utente('h23', 'ConCodice');
    insert into public.invitation_codes (code, is_active, created_by, used_by)
      values ('VERREG23' || upper(left(md5(random()::text), 8)), false, k1, h23);
    l23 := pg_temp.utente('l23', 'Libero');   -- l16 intanto si è collegato a k2
    if not public.niente_ripiego_admin(l23) then
      raise exception 'FALLITO: 23. un atleta libero ripiega sugli admin';
    end if;
    if not public.niente_ripiego_admin(k1) or not public.niente_ripiego_admin(n)
       or not public.niente_ripiego_admin(cc) or not public.niente_ripiego_admin(dem) then
      raise exception 'FALLITO: 23. uno dello staff non admin (coach, iscritto da solo, titolare, demo) ripiega sugli admin';
    end if;
    if not public.niente_ripiego_admin(e23) or not public.niente_ripiego_admin(g23) then
      raise exception 'FALLITO: 23. un membro di un centro di un titolare non admin ripiega sugli admin (solo %, con due centri %)',
        not public.niente_ripiego_admin(e23), not public.niente_ripiego_admin(g23);
    end if;
    if public.niente_ripiego_admin(adm) or public.niente_ripiego_admin(f23)
       or public.niente_ripiego_admin(h23) or public.niente_ripiego_admin(m16) then
      raise exception 'FALLITO: 23. niente ripiego per chi lo aveva (admin %, centro di un admin %, codice usato %, creato a mano %)',
        public.niente_ripiego_admin(adm), public.niente_ripiego_admin(f23),
        public.niente_ripiego_admin(h23), public.niente_ripiego_admin(m16);
    end if;

    raise exception 'SENTINELLA';
  exception when others then
    if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  raise notice 'TUTTI I CONTROLLI DELLA REGISTRAZIONE SONO PASSATI';
end $$;
