-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica della PUSHFIT CHALLENGE (supabase/schema/challenge_2026-12-14.sql).
-- Eseguire nell'SQL editor di Supabase SUBITO DOPO aver applicato la migrazione.
--
-- NON LASCIA TRACCE: crea utenti, workout e risultati di prova, li prova come
-- utenti veri (ruolo `authenticated` + JWT finto) e annulla tutto con
-- un'eccezione «sentinella», caso per caso e alla fine. Non c'è un database di
-- prova (CLAUDE.md §4): per questo niente resta scritto. Anche le chiamate dei
-- trigger Garmin sulle assegnazioni (pg_net) partono solo a transazione
-- confermata: annullata, non partono.
--
-- Esito: alla fine compare `TUTTI I CONTROLLI DELLA CHALLENGE SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`.
--
-- Serve, fra i dati veri, solo un admin in `staff` che non sia il demo.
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
create or replace function pg_temp.torna() returns void
language plpgsql as $$
begin
  perform set_config('role', session_user, true);
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Come la Edge Function: chi esegue lo script (scavalca la RLS come il service
-- role) con un JWT di servizio, senza utente (auth.uid() è null).
create or replace function pg_temp.come_servizio() returns void
language plpgsql as $$
begin
  perform set_config('role', session_user, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
end $$;

-- Esegue `istruzione` e si aspetta un ERRORE che contiene `atteso`: un errore
-- qualsiasi (un tipo sbagliato, una funzione che manca) non vale.
create or replace function pg_temp.deve_fallire_con(istruzione text, atteso text, caso text) returns void
language plpgsql as $$
begin
  begin
    execute istruzione;
  exception when others then
    if position(atteso in sqlerrm) > 0 then
      return;  -- è fallita per il motivo giusto
    end if;
    raise exception 'FALLITO: % (errore «%», atteso «%»)', caso, sqlerrm, atteso;
  end;
  raise exception 'FALLITO: % (è riuscita, doveva fallire)', caso;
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

-- Le email degli utenti di prova: `authenticated` non legge auth.users, e
-- pg_temp.come(u, mail(u)) si valuta quando il ruolo è già cambiato.
create temp table mail_prova (id uuid primary key, email text not null);
grant select on mail_prova to authenticated, anon;

-- Un utente di prova con la sua riga `athletes`.
create or replace function pg_temp.utente(sigla text, nome text, cognome text) returns uuid
language plpgsql as $$
declare
  u uuid := gen_random_uuid();
  m text := 'verifica-challenge-' || sigla || '-' || left(u::text, 8) || '@prova.invalid';
begin
  insert into auth.users (id, email, aud, role) values (u, m, 'authenticated', 'authenticated');
  insert into public.athletes (id, name, surname) values (u, nome, cognome);
  insert into pg_temp.mail_prova values (u, m);
  return u;
end $$;

create or replace function pg_temp.mail(u uuid) returns text
language sql as $$ select email from pg_temp.mail_prova where id = u $$;

-- Un tentativo intero, come lo fa l'app: `u` inizia la challenge e salva `ms`.
-- Restituisce l'id del risultato.
create or replace function pg_temp.tentativo(u uuid, sesso text, ms int) returns uuid
language plpgsql as $$
declare aw uuid; rid uuid;
begin
  perform pg_temp.come(u, pg_temp.mail(u));
  select x.athlete_workout_id into aw from public.challenge_inizia(sesso) x;
  select x.risultato_id into rid from public.challenge_salva(aw, ms, '[1000, 1000, 1000, 1000]'::jsonb) x;
  perform pg_temp.torna();
  return rid;
end $$;

-- La riga di `chiave` nella classifica di `sesso`, vista da `u` (null = non c'è).
create or replace function pg_temp.in_classifica(u uuid, sesso text, chiave text)
returns table (posizione int, nome text, tempo_ms int, ospite boolean, mio boolean)
language plpgsql as $$
begin
  perform pg_temp.come(u, pg_temp.mail(u));
  return query select c.posizione, c.nome, c.tempo_ms, c.ospite, c.mio
                 from public.challenge_classifica(sesso) c where c.chiave = in_classifica.chiave;
  perform pg_temp.torna();
end $$;


do $$
declare
  adm uuid; adm_email text;        -- un admin vero (non il demo)
  m uuid; d uuid; p uuid; q uuid;  -- Mario Rossi, Daria Verdi, Paolo Bianchi, Quinto (uomo)
  xa uuid; xa_email text;          -- un admin di prova CON la riga in athletes (caso 11)
  ch uuid;                         -- la PUSHFIT CHALLENGE
  oggi date := (now() at time zone 'Europe/Rome')::date;
  w uuid; aw uuid; aw2 uuid; wn uuid; awn uuid; w2 uuid; awd uuid;
  rid uuid; rid2 uuid; s boolean; nv boolean;
  sez jsonb; n int; man uuid;
  r record;
begin
  begin
    -- ── preparazione ─────────────────────────────────────────────────────
    select u.id, s2.email into adm, adm_email
      from public.staff s2 join auth.users u on lower(u.email) = s2.email
     where s2.ruolo = 'admin' and s2.email <> 'demo@fleofit.it'
     limit 1;
    if adm is null then raise exception 'Dati mancanti: serve un admin in staff (non il demo)'; end if;
    insert into pg_temp.mail_prova values (adm, adm_email);

    select c.id into ch from public.challenge c where c.nome = 'PUSHFIT CHALLENGE';
    if ch is null then raise exception 'FALLITO: 0. manca la riga «PUSHFIT CHALLENGE» in challenge'; end if;
    if (select c.soglia_sospetto_s from public.challenge c where c.id = ch) <> 300 then
      raise exception 'FALLITO: 0. la soglia sospetta non è 300 secondi';
    end if;
    if (select f.stato from public.funzioni_app f where f.nome = 'challenge') is distinct from 'spenta' then
      raise exception 'FALLITO: 0. l''interruttore «challenge» non è spento';
    end if;

    -- Da qui la challenge è accesa per tutti (il caso 11 prova l'interruttore).
    update public.funzioni_app set stato = 'tutti' where nome = 'challenge';

    m := pg_temp.utente('m', 'Mario', 'Rossi');
    d := pg_temp.utente('d', 'Daria', 'Verdi');
    p := pg_temp.utente('p', 'Paolo', 'Bianchi');
    q := pg_temp.utente('q', 'Quinto', 'Neri');

    -- ── 1. il workout ha i pesi del sesso scelto ─────────────────────────
    begin
      perform pg_temp.come(m, pg_temp.mail(m));
      select x.workout_id, x.athlete_workout_id into w, aw from public.challenge_inizia('uomo') x;
      perform pg_temp.torna();
      select wk.sections into sez from public.workouts wk where wk.id = w;
      if sez ->> 'category' <> 'Hyrox' or sez ->> 'sesso' <> 'uomo' or sez ->> 'challenge' <> ch::text
         or sez ->> 'intensity' <> '9' or sez ->> 'durataStimata' <> '15'
         or sez -> 'blocks' -> 0 ->> 'type' <> 'Cash In'
         or sez -> 'blocks' -> 0 -> 'params' ->> 'rounds' <> '1'
         or jsonb_array_length(sez -> 'blocks' -> 0 -> 'exercises') <> 4 then
        raise exception 'FALLITO: 1. sections sbagliate: %', sez;
      end if;
      if (select string_agg(e ->> 'name', ',' order by i)
            from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') with ordinality as t(e, i))
         <> 'SkiErg,Sandbag Lunges,Rowing,Wall Balls' then
        raise exception 'FALLITO: 1. le stazioni non sono SkiErg, Sandbag Lunges, Rowing, Wall Balls in quest''ordine';
      end if;
      if (select e ->> 'kg' from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') e
           where e ->> 'name' = 'Sandbag Lunges') is distinct from '20'
         or (select e ->> 'kg' from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') e
              where e ->> 'name' = 'Wall Balls') is distinct from '6' then
        raise exception 'FALLITO: 1. uomo: Sandbag Lunges 20 kg e Wall Balls 6 kg attesi: %', sez;
      end if;
      if not exists (select 1 from public.workouts wk where wk.id = w and wk.creato_da = m
                       and wk.date = oggi and wk.title like 'PUSHFIT CHALLENGE%') then
        raise exception 'FALLITO: 1. il workout non è di Mario, di oggi, «PUSHFIT CHALLENGE…»';
      end if;
      if not exists (select 1 from public.athlete_workouts x where x.id = aw and x.athlete_id = m
                       and x.workout_id = w and x.status = 'pending' and x.completed_date = oggi) then
        raise exception 'FALLITO: 1. l''assegnazione non è di Mario, da fare, per oggi';
      end if;
      if not exists (select 1 from public.challenge_persone x where x.utente_id = m) then
        raise exception 'FALLITO: 1. manca la riga di Mario in challenge_persone';
      end if;

      perform pg_temp.come(d, pg_temp.mail(d));
      select x.workout_id into w from public.challenge_inizia('donna') x;
      perform pg_temp.torna();
      select wk.sections into sez from public.workouts wk where wk.id = w;
      if (select e ->> 'kg' from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') e
           where e ->> 'name' = 'Sandbag Lunges') is distinct from '10'
         or (select e ->> 'kg' from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') e
              where e ->> 'name' = 'Wall Balls') is distinct from '4' then
        raise exception 'FALLITO: 1. donna: Sandbag Lunges 10 kg e Wall Balls 4 kg attesi: %', sez;
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 2. senza riga in athletes non si comincia ────────────────────────
    begin
      perform pg_temp.come(gen_random_uuid(), 'verifica-challenge-senza@prova.invalid');
      perform pg_temp.deve_fallire_con('select * from public.challenge_inizia(''uomo'')',
        'senza_profilo_atleta', '2. challenge_inizia senza riga in athletes');
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 3. sotto i 5:00 è sospetto, a 5:00 no ────────────────────────────
    begin
      perform pg_temp.come(m, pg_temp.mail(m));
      select x.athlete_workout_id into aw from public.challenge_inizia('uomo') x;
      -- Fatta un altro giorno (in programma ieri): il giorno è quello del salvataggio.
      perform pg_temp.torna();
      update public.athlete_workouts set completed_date = oggi - 1 where id = aw;
      perform pg_temp.come(m, pg_temp.mail(m));
      select x.sospetto, x.nuovo into s, nv from public.challenge_salva(aw, 299000, '[]'::jsonb) x;
      if s is distinct from true or nv is distinct from true then
        raise exception 'FALLITO: 3. 4:59.0 non è sospetto (sospetto %, nuovo %)', s, nv;
      end if;
      select x.athlete_workout_id into aw2 from public.challenge_inizia('uomo') x;
      select x.sospetto into s from public.challenge_salva(aw2, 300000, '[]'::jsonb) x;
      if s is distinct from false then
        raise exception 'FALLITO: 3. 5:00.0 è sospetto';
      end if;
      perform pg_temp.torna();
      if (select x.status from public.athlete_workouts x where x.id = aw) is distinct from 'completed' then
        raise exception 'FALLITO: 3. dopo il salvataggio l''assegnazione non è completata';
      end if;
      if (select x.completed_date from public.athlete_workouts x where x.id = aw) is distinct from oggi
         or (select x.giorno from public.challenge_risultati x where x.athlete_workout_id = aw) is distinct from oggi then
        raise exception 'FALLITO: 3. il giorno dell''assegnazione e quello del risultato non sono il giorno del salvataggio';
      end if;
      if not exists (select 1 from public.challenge_risultati x where x.athlete_workout_id = aw
                       and x.fonte = 'app' and x.utente_id = m and x.sesso = 'uomo' and x.giorno = oggi
                       and not x.nascosto and x.tempo_orologio_ms is null) then
        raise exception 'FALLITO: 3. il risultato salvato non ha fonte app, Mario, uomo, oggi';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 4. doppio salvataggio: una riga sola, nuovo solo la prima volta ──
    begin
      perform pg_temp.come(m, pg_temp.mail(m));
      select x.athlete_workout_id into aw from public.challenge_inizia('uomo') x;
      select x.risultato_id, x.nuovo into rid, nv from public.challenge_salva(aw, 420000, '[]'::jsonb) x;
      if nv is distinct from true then raise exception 'FALLITO: 4. il primo salvataggio non è nuovo'; end if;
      select x.risultato_id, x.nuovo into rid2, nv from public.challenge_salva(aw, 410000, '[]'::jsonb) x;
      if nv is distinct from false then raise exception 'FALLITO: 4. il secondo salvataggio è nuovo'; end if;
      if rid2 is distinct from rid then raise exception 'FALLITO: 4. il secondo salvataggio ha un altro id'; end if;
      perform pg_temp.torna();
      select count(*) into n from public.challenge_risultati x where x.athlete_workout_id = aw;
      if n <> 1 then raise exception 'FALLITO: 4. % righe per lo stesso tentativo', n; end if;
      if (select x.tempo_ms from public.challenge_risultati x where x.id = rid) <> 420000 then
        raise exception 'FALLITO: 4. il secondo salvataggio ha cambiato il tempo';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 5. non si salva sul tentativo di un altro, né su un workout normale ─
    begin
      perform pg_temp.come(m, pg_temp.mail(m));
      select x.athlete_workout_id into aw from public.challenge_inizia('uomo') x;
      perform pg_temp.come(d, pg_temp.mail(d));
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[]''::jsonb)', aw),
        'non autorizzato', '5. Daria salva sul tentativo di Mario');
      perform pg_temp.torna();
      insert into public.workouts (title, date, sections, creato_da)
      values ('Verifica normale', oggi, '{"category":"Hyrox","blocks":[]}'::jsonb, m) returning id into wn;
      insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
      values (m, wn, 'pending', oggi) returning id into awn;
      perform pg_temp.come(m, pg_temp.mail(m));
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[]''::jsonb)', awn),
        'non è una challenge', '5. salvataggio su un workout che non è la challenge');
      perform pg_temp.torna();
      if exists (select 1 from public.challenge_risultati x where x.athlete_workout_id in (aw, awn)) then
        raise exception 'FALLITO: 5. è rimasto un risultato';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 6. una riga per persona, il migliore; nascosto → il secondo ──────
    begin
      perform pg_temp.tentativo(p, 'uomo', 400000);
      rid := pg_temp.tentativo(p, 'uomo', 350000);
      select count(*) into n from pg_temp.in_classifica(p, 'uomo', md5(p::text));
      if n <> 1 then raise exception 'FALLITO: 6. Paolo ha % righe in classifica', n; end if;
      if (select c.tempo_ms from pg_temp.in_classifica(p, 'uomo', md5(p::text)) c) <> 350000 then
        raise exception 'FALLITO: 6. in classifica non c''è il tempo migliore di Paolo';
      end if;
      perform pg_temp.come(adm, adm_email);
      if pg_temp.righe(format('update public.challenge_risultati set nascosto = true where id = %L', rid)) <> 1 then
        raise exception 'FALLITO: 6. l''admin non nasconde il tempo';
      end if;
      perform pg_temp.torna();
      if (select c.tempo_ms from pg_temp.in_classifica(p, 'uomo', md5(p::text)) c) is distinct from 400000 then
        raise exception 'FALLITO: 6. col migliore nascosto non compare il secondo tempo di Paolo';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 7. nome, iniziali, fuori dalla classifica ────────────────────────
    begin
      perform pg_temp.tentativo(m, 'uomo', 420000);
      select * into r from pg_temp.in_classifica(m, 'uomo', md5(m::text));
      if r.nome is distinct from 'Mario Rossi' or r.mio is distinct from true then
        raise exception 'FALLITO: 7. Mario si vede come «%» (mio %)', r.nome, r.mio;
      end if;
      select count(*) into n from pg_temp.in_classifica(d, 'uomo', m::text);
      if n <> 0 then raise exception 'FALLITO: 7. la classifica mostra l''id dell''account come chiave'; end if;
      if (select c.mio from pg_temp.in_classifica(d, 'uomo', md5(m::text)) c) is distinct from false then
        raise exception 'FALLITO: 7. la riga di Mario è «mia» anche per Daria';
      end if;
      perform pg_temp.come(m, pg_temp.mail(m));
      perform public.challenge_mia_scelta('nome', true);
      perform pg_temp.torna();
      select count(*) into n from pg_temp.in_classifica(d, 'uomo', md5(m::text));
      if n <> 0 then raise exception 'FALLITO: 7. Mario fuori classifica si vede ancora'; end if;
      perform pg_temp.come(m, pg_temp.mail(m));
      perform public.challenge_mia_scelta('iniziali', false);
      perform pg_temp.torna();
      if (select c.nome from pg_temp.in_classifica(d, 'uomo', md5(m::text)) c) is distinct from 'M. R.' then
        raise exception 'FALLITO: 7. con le iniziali Mario non è «M. R.»';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 8. ospiti: la riga manuale dell'admin e la persona segnata ospite ─
    begin
      perform pg_temp.tentativo(q, 'uomo', 380000);
      perform pg_temp.come(adm, adm_email);
      insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, fonte, ospite_manuale)
      values ('Ospite Verifica', 'uomo', 280000, 'manuale', true) returning id into man;
      if pg_temp.righe(format('update public.challenge_persone set ospite = true where utente_id = %L', q)) <> 1 then
        raise exception 'FALLITO: 8. l''admin non segna Quinto come ospite';
      end if;
      perform pg_temp.torna();
      select * into r from pg_temp.in_classifica(q, 'uomo', 'm:' || man::text);
      if r.nome is distinct from 'Ospite Verifica' or r.ospite is distinct from true
         or r.tempo_ms is distinct from 280000 or r.mio is distinct from false then
        raise exception 'FALLITO: 8. la riga manuale è «%», ospite %, tempo %', r.nome, r.ospite, r.tempo_ms;
      end if;
      if (select c.ospite from pg_temp.in_classifica(q, 'uomo', md5(q::text)) c) is distinct from true then
        raise exception 'FALLITO: 8. Quinto segnato ospite non ha il segno «Ospite»';
      end if;
      -- Solo l'admin scrive e toglie le righe manuali.
      perform pg_temp.come(q, pg_temp.mail(q));
      perform pg_temp.deve_fallire_con(
        'insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, fonte, ospite_manuale) values (''Abusivo'', ''uomo'', 1000, ''manuale'', true)',
        'row-level security', '8. un atleta scrive una riga manuale');
      if pg_temp.righe(format('delete from public.challenge_risultati where id = %L', man)) <> 0 then
        raise exception 'FALLITO: 8. un atleta toglie una riga manuale';
      end if;
      perform pg_temp.come(adm, adm_email);
      if pg_temp.righe(format('delete from public.challenge_risultati where id = %L', man)) <> 1 then
        raise exception 'FALLITO: 8. l''admin non toglie la riga manuale';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 9. un atleta non nasconde e non scrive; l'admin non cambia un tempo ─
    begin
      rid := pg_temp.tentativo(m, 'uomo', 420000);
      perform pg_temp.come(m, pg_temp.mail(m));
      if pg_temp.righe(format('update public.challenge_risultati set nascosto = true where id = %L', rid)) <> 0 then
        raise exception 'FALLITO: 9. l''atleta ha nascosto un tempo';
      end if;
      if pg_temp.righe(format('update public.challenge_risultati set tempo_ms = 1000 where id = %L', rid)) <> 0 then
        raise exception 'FALLITO: 9. l''atleta ha cambiato il proprio tempo';
      end if;
      perform pg_temp.deve_fallire_con(format(
        'insert into public.challenge_risultati (utente_id, sesso, tempo_ms, fonte) values (%L, ''uomo'', 1000, ''app'')', m),
        'row-level security', '9. l''atleta scrive un tempo senza challenge_salva');
      perform pg_temp.come(adm, adm_email);
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_risultati set tempo_ms = 1000 where id = %L', rid),
        'si cambia solo', '9. l''admin cambia il tempo ufficiale di un risultato dell''app');
      perform pg_temp.torna();
      if (select x.tempo_ms from public.challenge_risultati x where x.id = rid) <> 420000 then
        raise exception 'FALLITO: 9. il tempo è cambiato';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 10. uomini e donne non si mescolano ──────────────────────────────
    begin
      perform pg_temp.tentativo(m, 'uomo', 420000);
      perform pg_temp.tentativo(d, 'donna', 430000);
      select count(*) into n from pg_temp.in_classifica(m, 'uomo', md5(d::text));
      if n <> 0 then raise exception 'FALLITO: 10. Daria è nella classifica degli uomini'; end if;
      select count(*) into n from pg_temp.in_classifica(m, 'donna', md5(m::text));
      if n <> 0 then raise exception 'FALLITO: 10. Mario è nella classifica delle donne'; end if;
      select count(*) into n from pg_temp.in_classifica(m, 'donna', md5(d::text));
      if n <> 1 then raise exception 'FALLITO: 10. Daria non è nella classifica delle donne'; end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 11. l'interruttore vale anche sul server ─────────────────────────
    begin
      perform pg_temp.come(m, pg_temp.mail(m));
      select x2.athlete_workout_id into aw from public.challenge_inizia('uomo') x2;
      perform pg_temp.torna();
      update public.funzioni_app set stato = 'spenta' where nome = 'challenge';
      perform pg_temp.come(m, pg_temp.mail(m));
      perform pg_temp.deve_fallire_con('select * from public.challenge_inizia(''uomo'')',
        'challenge_spenta', '11. challenge_inizia con l''interruttore spento');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[]''::jsonb)', aw),
        'challenge_spenta', '11. challenge_salva con l''interruttore spento');
      perform pg_temp.torna();
      -- Solo admin: l'atleta no, un admin sì.
      update public.funzioni_app set stato = 'admin' where nome = 'challenge';
      xa := pg_temp.utente('x', 'Admin', 'Prova');
      xa_email := pg_temp.mail(xa);
      insert into public.staff (email, ruolo) values (xa_email, 'admin');
      perform pg_temp.come(m, pg_temp.mail(m));
      perform pg_temp.deve_fallire_con('select * from public.challenge_inizia(''uomo'')',
        'challenge_spenta', '11. un atleta comincia con l''interruttore «admin»');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[]''::jsonb)', aw),
        'challenge_spenta', '11. un atleta salva con l''interruttore «admin»');
      perform pg_temp.come(xa, xa_email);
      select x2.athlete_workout_id into aw2 from public.challenge_inizia('uomo') x2;
      select x2.nuovo into nv from public.challenge_salva(aw2, 400000, '[]'::jsonb) x2;
      if nv is distinct from true then raise exception 'FALLITO: 11. l''admin non salva con l''interruttore «admin»'; end if;
      -- Riga assente = spenta.
      perform pg_temp.torna();
      delete from public.funzioni_app where nome = 'challenge';
      perform pg_temp.come(xa, xa_email);
      perform pg_temp.deve_fallire_con('select * from public.challenge_inizia(''uomo'')',
        'challenge_spenta', '11. challenge_inizia senza la riga dell''interruttore');
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 12. i parziali: null o al massimo 4 numeri non negativi ─────────
    begin
      perform pg_temp.come(m, pg_temp.mail(m));
      select x2.athlete_workout_id into aw from public.challenge_inizia('uomo') x2;
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''{"a": 1}''::jsonb)', aw),
        'parziali non validi', '12. parziali che non sono una lista');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[1, 2, 3, 4, 5]''::jsonb)', aw),
        'parziali non validi', '12. cinque parziali');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[1000, -1]''::jsonb)', aw),
        'parziali non validi', '12. un parziale negativo');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[1000, "x"]''::jsonb)', aw),
        'parziali non validi', '12. un parziale che non è un numero');
      select x2.nuovo into nv from public.challenge_salva(aw, 400000, null) x2;
      if nv is distinct from true then raise exception 'FALLITO: 12. parziali null rifiutati'; end if;
      perform pg_temp.torna();
      if (select x2.parziali from public.challenge_risultati x2 where x2.athlete_workout_id = aw) <> '[]'::jsonb then
        raise exception 'FALLITO: 12. con parziali null il risultato non ha la lista vuota';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 13. il revisore Apple, anche da admin, non scrive ─────────────────
    begin
      rid := pg_temp.tentativo(m, 'uomo', 420000);
      insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, fonte, ospite_manuale)
      values ('Ospite Verifica', 'uomo', 280000, 'manuale', true) returning id into man;
      insert into public.staff (email, ruolo) values ('demo@fleofit.it', 'admin')
        on conflict (email) do update set ruolo = 'admin';
      perform pg_temp.come(gen_random_uuid(), 'demo@fleofit.it');
      if pg_temp.righe(format('update public.challenge_risultati set nascosto = true where id = %L', rid)) <> 0 then
        raise exception 'FALLITO: 13. il demo nasconde un tempo';
      end if;
      if pg_temp.righe(format('update public.challenge_persone set ospite = true where utente_id = %L', m)) <> 0 then
        raise exception 'FALLITO: 13. il demo segna un ospite';
      end if;
      if pg_temp.righe(format('delete from public.challenge_risultati where id = %L', man)) <> 0 then
        raise exception 'FALLITO: 13. il demo toglie una riga manuale';
      end if;
      perform pg_temp.deve_fallire_con(
        'insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, fonte, ospite_manuale) values (''Abusivo'', ''uomo'', 1000, ''manuale'', true)',
        'row-level security', '13. il demo scrive una riga manuale');
      -- Leggere sì: è un admin.
      if not exists (select 1 from public.challenge_risultati x2 where x2.id = rid) then
        raise exception 'FALLITO: 13. il demo admin non legge i risultati';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 14. si salva solo sul PROPRIO workout della challenge ────────────
    -- «Assegna ad atleta» o «Duplica» di un coach porterebbero la challenge a
    -- chi non ha visto l'avviso né scelto il sesso: challenge_salva vuole che il
    -- workout l'abbia creato challenge_inizia per chi salva (`creato_da`).
    begin
      perform pg_temp.come(m, pg_temp.mail(m));
      select x2.workout_id into w from public.challenge_inizia('uomo') x2;
      perform pg_temp.torna();
      -- Lo stesso workout assegnato a Daria (come farebbe «Assegna ad atleta»).
      insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
      values (d, w, 'pending', oggi) returning id into awd;
      perform pg_temp.come(d, pg_temp.mail(d));
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[]''::jsonb)', awd),
        'non autorizzato', '14. Daria salva sul workout della challenge di Mario assegnato a lei');
      perform pg_temp.torna();
      -- Una copia fatta da un coach (sections con `challenge`, creato_da = il coach).
      insert into public.workouts (title, date, sections, creato_da)
      values ('Copia', oggi, (select wk.sections from public.workouts wk where wk.id = w), adm) returning id into w2;
      insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
      values (m, w2, 'pending', oggi) returning id into awn;
      perform pg_temp.come(m, pg_temp.mail(m));
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 400000, ''[]''::jsonb)', awn),
        'non autorizzato', '14. Mario salva su una copia della challenge fatta da un coach');
      perform pg_temp.torna();
      if exists (select 1 from public.challenge_risultati x2 where x2.athlete_workout_id in (awd, awn)) then
        raise exception 'FALLITO: 14. è rimasto un risultato';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 15. «Fai la challenge» due volte: lo stesso tentativo, se è ancora da fare ─
    begin
      -- Una copia della challenge assegnata a Mario da un coach: non è un suo tentativo.
      insert into public.workouts (title, date, sections, creato_da)
      values ('Copia', oggi, jsonb_build_object('category', 'Hyrox', 'challenge', ch, 'sesso', 'uomo', 'blocks', '[]'::jsonb), adm)
      returning id into wn;
      insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
      values (m, wn, 'pending', oggi) returning id into awn;
      perform pg_temp.come(m, pg_temp.mail(m));
      select x2.workout_id, x2.athlete_workout_id into w, aw from public.challenge_inizia('uomo') x2;
      if aw = awn then raise exception 'FALLITO: 15. challenge_inizia riusa una copia assegnata da un coach'; end if;
      select x2.workout_id, x2.athlete_workout_id into w2, aw2 from public.challenge_inizia('uomo') x2;
      perform pg_temp.torna();
      if w2 is distinct from w or aw2 is distinct from aw then
        raise exception 'FALLITO: 15. il secondo «Fai la challenge» di oggi ha creato un tentativo nuovo';
      end if;
      select count(*) into n from public.workouts wk where wk.creato_da = m and wk.sections ->> 'challenge' is not null;
      if n <> 1 then raise exception 'FALLITO: 15. % workout della challenge per Mario, atteso 1', n; end if;
      -- L'altro sesso è un altro tentativo.
      perform pg_temp.come(m, pg_temp.mail(m));
      select x2.athlete_workout_id into aw2 from public.challenge_inizia('donna') x2;
      if aw2 = aw then raise exception 'FALLITO: 15. cambiando sesso torna il tentativo dell''altro sesso'; end if;
      -- Un tentativo di un altro non si riusa mai.
      perform pg_temp.come(p, pg_temp.mail(p));
      select x2.athlete_workout_id into aw2 from public.challenge_inizia('uomo') x2;
      if aw2 = aw then raise exception 'FALLITO: 15. Paolo riceve il tentativo di Mario'; end if;
      -- Salvato il tempo, il prossimo è un tentativo nuovo.
      perform pg_temp.come(m, pg_temp.mail(m));
      perform public.challenge_salva(aw, 400000, '[]'::jsonb);
      select x2.athlete_workout_id into aw2 from public.challenge_inizia('uomo') x2;
      if aw2 = aw then raise exception 'FALLITO: 15. dopo il salvataggio torna lo stesso tentativo'; end if;
      -- Col risultato salvato non si riusa nemmeno se torna «da fare» (un'app vecchia, «Segna come da fare»).
      perform pg_temp.torna();
      update public.athlete_workouts set status = 'pending' where id = aw;
      update public.athlete_workouts set status = 'completed' where id = aw2;
      perform pg_temp.come(m, pg_temp.mail(m));
      select x2.athlete_workout_id into aw2 from public.challenge_inizia('uomo') x2;
      if aw2 = aw then raise exception 'FALLITO: 15. torna un tentativo che ha già il risultato'; end if;
      -- Segnato fatto a mano (senza risultato): non è più «da fare», non si riusa.
      perform pg_temp.torna();
      update public.athlete_workouts set status = 'completed' where id = aw2;
      perform pg_temp.come(m, pg_temp.mail(m));
      select x2.athlete_workout_id into aw from public.challenge_inizia('uomo') x2;
      if aw = aw2 then raise exception 'FALLITO: 15. torna un tentativo già segnato fatto'; end if;
      -- Quello di ieri, rimasto da fare: non si riusa.
      perform pg_temp.torna();
      update public.athlete_workouts set completed_date = oggi - 1 where id = aw;
      perform pg_temp.come(m, pg_temp.mail(m));
      select x2.athlete_workout_id into aw2 from public.challenge_inizia('uomo') x2;
      if aw2 = aw then raise exception 'FALLITO: 15. torna il tentativo di ieri'; end if;
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 16. avvisato_il: lo segna una volta sola la Edge Function ────────
    begin
      rid := pg_temp.tentativo(m, 'uomo', 250000);
      if (select x2.avvisato_il from public.challenge_risultati x2 where x2.id = rid) is not null then
        raise exception 'FALLITO: 16. un risultato nuovo ha già avvisato_il';
      end if;
      -- La Edge Function (service role, nessun utente): la prima volta una riga, poi zero.
      perform pg_temp.come_servizio();
      if pg_temp.righe(format('update public.challenge_risultati set avvisato_il = now() where id = %L and avvisato_il is null', rid)) <> 1 then
        raise exception 'FALLITO: 16. la prima segnatura di avvisato_il non tocca la riga';
      end if;
      if pg_temp.righe(format('update public.challenge_risultati set avvisato_il = now() where id = %L and avvisato_il is null', rid)) <> 0 then
        raise exception 'FALLITO: 16. avvisato_il si segna due volte';
      end if;
      -- Né l'atleta né un admin lo toccano dal client.
      perform pg_temp.come(m, pg_temp.mail(m));
      if pg_temp.righe(format('update public.challenge_risultati set avvisato_il = null where id = %L', rid)) <> 0 then
        raise exception 'FALLITO: 16. l''atleta cambia avvisato_il';
      end if;
      perform pg_temp.come(adm, adm_email);
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_risultati set avvisato_il = null where id = %L', rid),
        'si cambia solo', '16. l''admin cambia avvisato_il');
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    raise exception 'SENTINELLA';
  exception when others then
    if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  raise notice 'TUTTI I CONTROLLI DELLA CHALLENGE SONO PASSATI';
end $$;
