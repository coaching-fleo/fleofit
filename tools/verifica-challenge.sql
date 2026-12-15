-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica della PUSHFIT CHALLENGE (supabase/schema/challenge_2026-12-14.sql,
-- casi 1–16) e della prova condotta per un ospite
-- (supabase/schema/challenge_ospiti_2026-12-14.sql, casi 17–30) e
-- dell'eliminazione dei tempi di prova (challenge_elimina_2026-12-14.sql, casi 31–33)
-- e delle prove condotte solo dagli admin (challenge_solo_admin_2026-12-15.sql:
-- casi 19, 22, 25, 30 riscritti e caso 34) e dei parziali del primo
-- (challenge_primo_2026-12-15.sql, caso 35: senza, si ferma al caso 35).
-- e del tempo vero sul workout (challenge_tempo_2026-12-15.sql, caso 36: senza,
-- si ferma al caso 36) e del nome in classifica scelto dall'admin
-- (challenge_nome_2026-12-15.sql: casi 26 e 28 riscritti e caso 37; senza, si
-- ferma al caso 26 con «la riga non è di Quinto, col nome scritto»).
-- Eseguire nell'SQL editor di Supabase SUBITO DOPO aver applicato le migrazioni.
-- ⚠️ Il caso 1 e i casi 17–30 vogliono anche la seconda (il blocco For Time e
-- la prova condotta): senza, si fermano al caso 1. I casi 31–33 vogliono
-- anche la terza (challenge_elimina): senza, si fermano al caso 31.
-- ⚠️ Dal 15/12/2026 i casi 19, 22, 25, 30 e 34 vogliono anche la quarta
-- (challenge_solo_admin): senza, il 19 si ferma con «Paolo, abilitato, conduce».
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
  k text; k2 text;                 -- la chiave della classifica restituita da challenge_salva_per
  xc uuid; xc_email text;          -- un coach di prova (caso 25)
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
    -- L'interruttore nasce spento, ma dopo la prima migrazione il committente
    -- lo accende: qui basta che la riga ci sia. Lo stato vero non si tocca, lo
    -- script annulla tutto alla fine (14/12/2026, la verifica rifatta a
    -- challenge già accesa si fermava qui).
    if not exists (select 1 from public.funzioni_app f where f.nome = 'challenge') then
      raise exception 'FALLITO: 0. manca la riga «challenge» in funzioni_app';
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
         or sez -> 'blocks' -> 0 ->> 'type' <> 'For Time'
         or sez -> 'blocks' -> 0 -> 'params' ->> 'timecap' is distinct from '30:00'
         or sez -> 'blocks' -> 0 -> 'params' ? 'rounds'
         or jsonb_array_length(sez -> 'blocks' -> 0 -> 'exercises') <> 4 then
        raise exception 'FALLITO: 1. sections sbagliate (atteso un For Time a time cap di 30:00): %', sez;
      end if;
      if (select string_agg(e ->> 'name', ',' order by i)
            from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') with ordinality as t(e, i))
         <> 'SkiErg,Lunges,Rowing,Wall Balls' then
        raise exception 'FALLITO: 1. le stazioni non sono SkiErg, Lunges, Rowing, Wall Balls in quest''ordine';
      end if;
      if (select e ->> 'kg' from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') e
           where e ->> 'name' = 'Lunges') is distinct from '20'
         or (select e ->> 'kg' from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') e
              where e ->> 'name' = 'Wall Balls') is distinct from '6' then
        raise exception 'FALLITO: 1. uomo: Lunges 20 kg e Wall Balls 6 kg attesi: %', sez;
      end if;
      if not exists (select 1 from public.workouts wk where wk.id = w and wk.creato_da = m
                       and wk.date = oggi and wk.title = 'PUSHFIT CHALLENGE') then
        raise exception 'FALLITO: 1. il workout non è di Mario, di oggi, «PUSHFIT CHALLENGE»';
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
           where e ->> 'name' = 'Lunges') is distinct from '10'
         or (select e ->> 'kg' from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') e
              where e ->> 'name' = 'Wall Balls') is distinct from '4' then
        raise exception 'FALLITO: 1. donna: Lunges 10 kg e Wall Balls 4 kg attesi: %', sez;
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

    -- ═══ La prova condotta per un ospite (challenge_ospiti_2026-12-14.sql) ═══

    -- ── 17. conduce solo chi conduce, e con gli argomenti giusti ─────────
    begin
      perform pg_temp.come(m, pg_temp.mail(m));
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''uomo'', null, ''Ospite Prova'', true)',
        'non autorizzato', '17. un atleta qualunque conduce una prova');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_inizia_per(''uomo'', %L, null, false)', d),
        'non autorizzato', '17. un atleta qualunque conduce per un altro atleta');
      -- Né salva la prova condotta da un admin.
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, 'Ospite Prova', true) x;
      perform pg_temp.come(m, pg_temp.mail(m));
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 400000, ''[]''::jsonb)', w),
        'non autorizzato', '17. un atleta salva la prova condotta da un admin');
      -- Gli argomenti: esattamente uno fra nome e atleta, il nome da 1 a 80, il sesso.
      perform pg_temp.come(adm, adm_email);
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''uomo'', null, null, true)',
        'nome non valido', '17. né nome né atleta');
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''uomo'', null, ''   '', true)',
        'nome non valido', '17. un nome di soli spazi');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_inizia_per(''uomo'', %L, ''Ospite Prova'', true)', m),
        'nome non valido', '17. nome e atleta insieme');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_inizia_per(''uomo'', null, %L, true)', repeat('x', 81)),
        'nome non valido', '17. un nome di 81 caratteri');
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''altro'', null, ''Ospite Prova'', true)',
        'sesso non valido', '17. un sesso che non c''è');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_inizia_per(''uomo'', %L, null, true)', gen_random_uuid()),
        'senza_profilo_atleta', '17. un atleta che non esiste');
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 18. l'admin fa partire una prova per un nome nuovo ───────────────
    begin
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, '  Ospite Prova ', true) x;
      perform pg_temp.torna();
      select wk.sections into sez from public.workouts wk where wk.id = w;
      if sez -> 'per' ->> 'nome' is distinct from 'Ospite Prova'
         or jsonb_typeof(sez -> 'per' -> 'utente') is distinct from 'null'
         or sez -> 'per' ->> 'ospite' is distinct from 'true'
         or sez -> 'per' ->> 'fatta' is distinct from 'false' then
        raise exception 'FALLITO: 18. sections.per sbagliato: %', sez -> 'per';
      end if;
      if sez ->> 'category' <> 'Hyrox' or sez ->> 'sesso' <> 'uomo' or sez ->> 'challenge' <> ch::text
         or sez -> 'blocks' -> 0 ->> 'type' <> 'For Time'
         or sez -> 'blocks' -> 0 -> 'params' ->> 'timecap' is distinct from '30:00'
         or sez ->> 'durataStimata' <> '15'
         or jsonb_array_length(sez -> 'blocks' -> 0 -> 'exercises') <> 4
         or (select e ->> 'kg' from jsonb_array_elements(sez -> 'blocks' -> 0 -> 'exercises') e
              where e ->> 'name' = 'Wall Balls') is distinct from '6' then
        raise exception 'FALLITO: 18. il workout non è la challenge degli uomini: %', sez;
      end if;
      if not exists (select 1 from public.workouts wk where wk.id = w and wk.creato_da = adm
                       and wk.date = oggi and wk.title = 'PUSHFIT CHALLENGE') then
        raise exception 'FALLITO: 18. il workout non è dell''admin, di oggi, «PUSHFIT CHALLENGE»';
      end if;
      select count(*) into n from public.athlete_workouts x where x.workout_id = w;
      if n <> 0 then raise exception 'FALLITO: 18. la prova condotta ha % assegnazioni alla partenza', n; end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 19. «Fai partire» due volte per lo stesso ospite: la stessa prova ─
    begin
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, 'Ospite Prova', true) x;
      select x.workout_id into w2 from public.challenge_inizia_per('uomo', null, 'Ospite Prova', true) x;
      if w2 is distinct from w then
        raise exception 'FALLITO: 19. la seconda partenza per lo stesso ospite ha creato una prova nuova';
      end if;
      -- Con «Ospite ufficiale» spento si riusa la stessa, aggiornata.
      select x.workout_id into w2 from public.challenge_inizia_per('uomo', null, 'Ospite Prova', false) x;
      if w2 is distinct from w then
        raise exception 'FALLITO: 19. spento «Ospite ufficiale» la prova non si riusa';
      end if;
      perform pg_temp.torna();
      if (select wk.sections -> 'per' ->> 'ospite' from public.workouts wk where wk.id = w) is distinct from 'false' then
        raise exception 'FALLITO: 19. riusata con «Ospite ufficiale» spento, per.ospite non è falso';
      end if;
      -- Un altro nome, l'altro sesso: un'altra prova.
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w2 from public.challenge_inizia_per('uomo', null, 'Altro Ospite', true) x;
      if w2 = w then raise exception 'FALLITO: 19. un altro nome riceve la stessa prova'; end if;
      select x.workout_id into w2 from public.challenge_inizia_per('donna', null, 'Ospite Prova', true) x;
      if w2 = w then raise exception 'FALLITO: 19. l''altro sesso riceve la stessa prova'; end if;
      perform pg_temp.torna();
      select count(*) into n from public.workouts wk
       where wk.creato_da = adm and wk.date = oggi and wk.sections ->> 'sesso' = 'uomo'
         and wk.sections -> 'per' ->> 'nome' = 'Ospite Prova';
      if n <> 1 then raise exception 'FALLITO: 19. % prove per «Ospite Prova» uomo, attesa 1', n; end if;
      -- Un atleta abilitato non conduce (challenge_solo_admin): non riceve la
      -- prova dell'admin né ne crea una sua.
      insert into public.challenge_persone (utente_id, conduce) values (p, true)
        on conflict (utente_id) do update set conduce = true;
      perform pg_temp.come(p, pg_temp.mail(p));
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''uomo'', null, ''Ospite Prova'', true)',
        'non autorizzato', '19. Paolo, abilitato, conduce');
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 20. il tempo va all'ospite, una volta sola ───────────────────────
    begin
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, 'Ospite Prova', true) x;
      select x.risultato_id, x.sospetto, x.nuovo, x.chiave into rid, s, nv, k
        from public.challenge_salva_per(w, 90000, '[20000, 20000, 25000, 25000]'::jsonb) x;
      if s is distinct from true or nv is distinct from true or k is distinct from 'm:' || rid::text then
        raise exception 'FALLITO: 20. primo salvataggio: sospetto %, nuovo %, chiave %', s, nv, k;
      end if;
      select x.risultato_id, x.nuovo, x.chiave into rid2, nv, k2
        from public.challenge_salva_per(w, 95000, '[]'::jsonb) x;
      if rid2 is distinct from rid or nv is distinct from false or k2 is distinct from k then
        raise exception 'FALLITO: 20. il secondo salvataggio non restituisce lo stesso risultato (nuovo %)', nv;
      end if;
      perform pg_temp.torna();
      if not exists (select 1 from public.challenge_risultati x
                      where x.id = rid and x.fonte = 'condotta' and x.utente_id is null
                        and x.nome_libero = 'Ospite Prova' and x.ospite_manuale and x.sospetto
                        and x.condotto_da = adm and x.workout_id = w and x.athlete_workout_id is null
                        and x.tempo_ms = 90000 and x.sesso = 'uomo' and x.giorno = oggi
                        and x.parziali = '[20000, 20000, 25000, 25000]'::jsonb) then
        raise exception 'FALLITO: 20. la riga salvata non è condotta, senza account, «Ospite Prova», ospite, sospetta, dell''admin';
      end if;
      select count(*) into n from public.challenge_risultati x where x.workout_id = w;
      if n <> 1 then raise exception 'FALLITO: 20. % righe per la stessa prova condotta', n; end if;
      if (select wk.sections -> 'per' ->> 'fatta' from public.workouts wk where wk.id = w) is distinct from 'true' then
        raise exception 'FALLITO: 20. dopo il salvataggio sections.per.fatta non è vero';
      end if;
      select count(*) into n from public.athlete_workouts x where x.workout_id = w;
      if n <> 0 then raise exception 'FALLITO: 20. un nome nuovo ha lasciato % assegnazioni', n; end if;
      -- Fatta: la prossima partenza per lo stesso nome è una prova nuova.
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w2 from public.challenge_inizia_per('uomo', null, 'Ospite Prova', true) x;
      if w2 = w then raise exception 'FALLITO: 20. torna una prova già fatta'; end if;
      -- Tempo e parziali come in challenge_salva.
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 0, ''[]''::jsonb)', w2),
        'tempo non valido', '20. un tempo zero');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 400000, ''[1, 2, 3, 4, 5]''::jsonb)', w2),
        'parziali non validi', '20. cinque parziali');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 400000, ''[1000, -1]''::jsonb)', w2),
        'parziali non validi', '20. un parziale negativo');
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 21. l'ospite in classifica, col segno «Ospite» ───────────────────
    begin
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, 'Ospite Prova', true) x;
      select x.risultato_id into rid from public.challenge_salva_per(w, 90000, '[]'::jsonb) x;
      select x.workout_id into w2 from public.challenge_inizia_per('uomo', null, 'Senza Segno', false) x;
      select x.risultato_id into rid2 from public.challenge_salva_per(w2, 500000, '[]'::jsonb) x;
      perform pg_temp.torna();
      select * into r from pg_temp.in_classifica(m, 'uomo', 'm:' || rid::text);
      if r.nome is distinct from 'Ospite Prova' or r.ospite is distinct from true
         or r.tempo_ms is distinct from 90000 or r.mio is distinct from false then
        raise exception 'FALLITO: 21. in classifica l''ospite è «%», ospite %, tempo %, mio %', r.nome, r.ospite, r.tempo_ms, r.mio;
      end if;
      if (select c.ospite from pg_temp.in_classifica(m, 'uomo', 'm:' || rid2::text) c) is distinct from false then
        raise exception 'FALLITO: 21. con «Ospite ufficiale» spento il tempo ha il segno «Ospite»';
      end if;
      select count(*) into n from pg_temp.in_classifica(m, 'donna', 'm:' || rid::text);
      if n <> 0 then raise exception 'FALLITO: 21. l''ospite degli uomini è nella classifica delle donne'; end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 22. un atleta, anche abilitato, non conduce (challenge_solo_admin) ─
    begin
      -- Paolo non si abilita da solo.
      perform pg_temp.come(p, pg_temp.mail(p));
      perform pg_temp.deve_fallire_con(format(
        'insert into public.challenge_persone (utente_id, conduce) values (%L, true)', p),
        'row-level security', '22. Paolo si scrive la riga con conduce');
      perform public.challenge_mia_scelta('nome', false);
      if pg_temp.righe(format('update public.challenge_persone set conduce = true where utente_id = %L', p)) <> 0 then
        raise exception 'FALLITO: 22. Paolo si abilita da solo';
      end if;
      -- Anche con `conduce` acceso da un admin (una riga rimasta da prima):
      -- challenge_conduce è falso, e non parte niente.
      perform pg_temp.come(adm, adm_email);
      if pg_temp.righe(format('update public.challenge_persone set conduce = true where utente_id = %L', p)) <> 1 then
        raise exception 'FALLITO: 22. preparazione: l''admin non accende conduce di Paolo';
      end if;
      perform pg_temp.come(p, pg_temp.mail(p));
      if public.challenge_conduce() is distinct from false then
        raise exception 'FALLITO: 22. challenge_conduce è vero per Paolo, atleta abilitato';
      end if;
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''uomo'', null, ''Amico di Paolo'', true)',
        'non autorizzato', '22. Paolo, abilitato, conduce un nome nuovo da ospite');
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''uomo'', null, ''Amico di Paolo'', false)',
        'non autorizzato', '22. Paolo, abilitato, conduce un nome nuovo');
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_inizia_per(''uomo'', %L, null, false)', m),
        'non autorizzato', '22. Paolo, abilitato, conduce per un atleta');
      -- La prova per sé resta: «Fai la challenge» parte, ma challenge_salva_per no.
      select x.workout_id into w2 from public.challenge_inizia('uomo') x;
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 400000, ''[]''::jsonb)', w2),
        'non autorizzato', '22. challenge_salva_per su un «Fai la challenge» di Paolo');
      perform pg_temp.torna();
      if exists (select 1 from public.workouts wk where wk.creato_da = p
                   and jsonb_typeof(wk.sections -> 'per') = 'object') then
        raise exception 'FALLITO: 22. Paolo ha una prova condotta';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 23. l'admin conduce per un atleta: il tempo e l'allenamento sono suoi ─
    begin
      if exists (select 1 from public.challenge_persone x where x.utente_id = d) then
        raise exception 'FALLITO: 23. preparazione: Daria ha già la riga in challenge_persone';
      end if;
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('donna', d, null, false) x;
      perform pg_temp.torna();
      select wk.sections into sez from public.workouts wk where wk.id = w;
      if sez -> 'per' ->> 'nome' is distinct from 'Daria Verdi' or sez -> 'per' ->> 'utente' is distinct from d::text
         or sez -> 'per' ->> 'ospite' is distinct from 'false' or sez ->> 'sesso' <> 'donna' then
        raise exception 'FALLITO: 23. sections.per sbagliato: %', sez -> 'per';
      end if;
      select count(*) into n from public.athlete_workouts x where x.workout_id = w;
      if n <> 0 then raise exception 'FALLITO: 23. alla partenza Daria ha già % assegnazioni', n; end if;
      perform pg_temp.come(adm, adm_email);
      select x.risultato_id, x.chiave into rid, k from public.challenge_salva_per(w, 400000, '[]'::jsonb) x;
      perform pg_temp.torna();
      if k is distinct from md5(d::text) then
        raise exception 'FALLITO: 23. la chiave non è quella di Daria in classifica: %', k;
      end if;
      select x.id into aw from public.athlete_workouts x
       where x.workout_id = w and x.athlete_id = d and x.status = 'completed' and x.completed_date = oggi;
      if aw is null then raise exception 'FALLITO: 23. Daria non ha la challenge fatta oggi nel calendario'; end if;
      select count(*) into n from public.athlete_workouts x where x.workout_id = w;
      if n <> 1 then raise exception 'FALLITO: 23. % assegnazioni per la prova di Daria, attesa 1', n; end if;
      if not exists (select 1 from public.challenge_risultati x where x.id = rid and x.fonte = 'condotta'
                       and x.utente_id = d and x.nome_libero is null and x.athlete_workout_id = aw
                       and x.workout_id = w and x.condotto_da = adm and not x.ospite_manuale
                       and x.sesso = 'donna' and not x.sospetto) then
        raise exception 'FALLITO: 23. il risultato non è di Daria, legato alla sua assegnazione, condotto dall''admin';
      end if;
      if not exists (select 1 from public.challenge_persone x where x.utente_id = d and x.mostra = 'iniziali'
                       and not x.ospite and not x.fuori_classifica and not x.conduce) then
        raise exception 'FALLITO: 23. Daria non ha la riga con le iniziali in challenge_persone';
      end if;
      select * into r from pg_temp.in_classifica(d, 'donna', md5(d::text));
      if r.nome is distinct from 'D. V.' or r.mio is distinct from true or r.tempo_ms is distinct from 400000 then
        raise exception 'FALLITO: 23. Daria in classifica è «%» (mio %, tempo %)', r.nome, r.mio, r.tempo_ms;
      end if;
      if (select c.mio from pg_temp.in_classifica(m, 'donna', md5(d::text)) c) is distinct from false then
        raise exception 'FALLITO: 23. la riga di Daria è «mia» anche per Mario';
      end if;
      -- Daria vede il workout; non lo risalva con challenge_salva (non l'ha creato lei).
      perform pg_temp.come(d, pg_temp.mail(d));
      if not exists (select 1 from public.workouts wk where wk.id = w) then
        raise exception 'FALLITO: 23. Daria non legge il workout della prova condotta per lei';
      end if;
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva(%L, 300000, ''[]''::jsonb)', aw),
        'non autorizzato', '23. Daria salva un altro tempo sulla prova condotta per lei');
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 24. «ospite» è della persona: spento non lo toglie, acceso lo mette ─
    begin
      perform pg_temp.come(adm, adm_email);
      insert into public.challenge_persone (utente_id, ospite) values (m, true)
        on conflict (utente_id) do update set ospite = true;
      select x.workout_id into w from public.challenge_inizia_per('uomo', m, null, false) x;
      perform public.challenge_salva_per(w, 400000, '[]'::jsonb);
      select x.workout_id into w2 from public.challenge_inizia_per('uomo', q, null, true) x;
      perform public.challenge_salva_per(w2, 410000, '[]'::jsonb);
      perform pg_temp.torna();
      if not exists (select 1 from public.challenge_persone x where x.utente_id = m and x.ospite and x.mostra = 'nome') then
        raise exception 'FALLITO: 24. Mario, già ospite, non lo è più (o ha cambiato la sua scelta)';
      end if;
      if (select wk.sections -> 'per' ->> 'ospite' from public.workouts wk where wk.id = w2) is distinct from 'true' then
        raise exception 'FALLITO: 24. l''admin che segna Quinto ospite non lo scrive nella prova';
      end if;
      if not exists (select 1 from public.challenge_persone x where x.utente_id = q and x.ospite and x.mostra = 'iniziali') then
        raise exception 'FALLITO: 24. Quinto, condotto da ospite da un admin, non è ospite con le iniziali';
      end if;
      select * into r from pg_temp.in_classifica(q, 'uomo', md5(q::text));
      if r.nome is distinct from 'Q. N.' or r.ospite is distinct from true or r.mio is distinct from true then
        raise exception 'FALLITO: 24. Quinto in classifica è «%», ospite %, mio %', r.nome, r.ospite, r.mio;
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 25. un coach, anche abilitato, non conduce (challenge_solo_admin) ─
    begin
      xc := pg_temp.utente('c', 'Coach', 'Prova');
      xc_email := pg_temp.mail(xc);
      insert into public.staff (email, ruolo) values (xc_email, 'coach');
      insert into public.coach_atleti (athlete_id, coach_id) values (q, xc);
      -- Senza conduce, no.
      perform pg_temp.come(xc, xc_email);
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_inizia_per(''uomo'', %L, null, false)', q),
        'non autorizzato', '25. un coach non abilitato conduce per il suo atleta');
      perform pg_temp.torna();
      -- Con conduce (una riga rimasta da prima), nemmeno: né il suo atleta né un nome nuovo.
      insert into public.challenge_persone (utente_id, conduce) values (xc, true);
      perform pg_temp.come(xc, xc_email);
      if public.challenge_conduce() is distinct from false then
        raise exception 'FALLITO: 25. challenge_conduce è vero per un coach abilitato';
      end if;
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_inizia_per(''uomo'', %L, null, false)', q),
        'non autorizzato', '25. un coach abilitato conduce per il suo atleta');
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''uomo'', null, ''Ospite del Coach'', true)',
        'non autorizzato', '25. un coach abilitato conduce un nome nuovo da ospite');
      perform pg_temp.torna();
      if exists (select 1 from public.workouts wk where wk.creato_da = xc
                   and jsonb_typeof(wk.sections -> 'per') = 'object') then
        raise exception 'FALLITO: 25. il coach ha una prova condotta';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 26. collegare un tempo condotto a un profilo ─────────────────────
    begin
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, 'Ospite Prova', true) x;
      select x.risultato_id into rid from public.challenge_salva_per(w, 90000, '[]'::jsonb) x;
      perform pg_temp.torna();
      -- La prova di tre giorni fa: l'allenamento va nel giorno della prova, non di oggi.
      update public.challenge_risultati set giorno = oggi - 3 where id = rid;
      -- Quinto ha già scelto le iniziali: collegare non cambia la sua scelta.
      perform pg_temp.come(q, pg_temp.mail(q));
      perform public.challenge_mia_scelta('iniziali', false);
      perform pg_temp.come(adm, adm_email);
      perform public.challenge_collega(rid, q);
      perform pg_temp.torna();
      select x.athlete_workout_id into aw from public.challenge_risultati x
       where x.id = rid and x.utente_id = q and x.nome_libero = 'Ospite Prova' and x.fonte = 'condotta'
         and x.workout_id = w and x.tempo_ms = 90000;
      -- Dal 15/12/2026 (challenge_nome) il nome scritto al volo RESTA sulla riga.
      if aw is null then
        raise exception 'FALLITO: 26. dopo il collegamento la riga non è di Quinto, col nome scritto, con l''assegnazione';
      end if;
      if not exists (select 1 from public.athlete_workouts x where x.id = aw and x.athlete_id = q
                       and x.workout_id = w and x.status = 'completed' and x.completed_date = oggi - 3) then
        raise exception 'FALLITO: 26. Quinto non ha la challenge fatta nel giorno della prova';
      end if;
      if not exists (select 1 from public.challenge_persone x where x.utente_id = q and x.ospite
                       and x.mostra = 'iniziali' and not x.fuori_classifica
                       and x.nome_classifica = 'Ospite Prova') then
        raise exception 'FALLITO: 26. Quinto collegato non è ospite, ha perso la sua scelta o non ha il nome in classifica';
      end if;
      -- In classifica il nome scritto dall'admin vince anche sulle iniziali.
      select * into r from pg_temp.in_classifica(q, 'uomo', md5(q::text));
      if r.nome is distinct from 'Ospite Prova' or r.tempo_ms is distinct from 90000
         or r.ospite is distinct from true or r.mio is distinct from true then
        raise exception 'FALLITO: 26. Quinto in classifica è «%», tempo %, ospite %, mio %', r.nome, r.tempo_ms, r.ospite, r.mio;
      end if;
      select count(*) into n from pg_temp.in_classifica(q, 'uomo', 'm:' || rid::text);
      if n <> 0 then raise exception 'FALLITO: 26. il nome scritto al volo è ancora in classifica'; end if;
      -- Lo stesso salvataggio ripetuto (la coda): lo stesso risultato, con la chiave del profilo.
      perform pg_temp.come(adm, adm_email);
      select x.risultato_id, x.nuovo, x.chiave into rid2, nv, k
        from public.challenge_salva_per(w, 90000, '[]'::jsonb) x;
      if rid2 is distinct from rid or nv is distinct from false or k is distinct from md5(q::text) then
        raise exception 'FALLITO: 26. dopo il collegamento challenge_salva_per dà un altro risultato (nuovo %, chiave %)', nv, k;
      end if;
      -- Ricollegare no; un profilo che non c'è no.
      perform pg_temp.deve_fallire_con(format(
        'select public.challenge_collega(%L, %L)', rid, m),
        'già collegato', '26. ricollegare un tempo già collegato');
      select x.workout_id into w2 from public.challenge_inizia_per('uomo', null, 'Secondo Ospite', true) x;
      select x.risultato_id into rid2 from public.challenge_salva_per(w2, 400000, '[]'::jsonb) x;
      perform pg_temp.deve_fallire_con(format(
        'select public.challenge_collega(%L, %L)', rid2, gen_random_uuid()),
        'senza_profilo_atleta', '26. collegare a un profilo che non esiste');
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 27. collega solo l'admin, e solo con challenge_collega ───────────
    begin
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, 'Ospite Prova', true) x;
      select x.risultato_id into rid from public.challenge_salva_per(w, 400000, '[]'::jsonb) x;
      insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, fonte, ospite_manuale)
      values ('Ospite Verifica', 'uomo', 280000, 'manuale', true) returning id into man;
      -- Un atleta no.
      perform pg_temp.come(m, pg_temp.mail(m));
      perform pg_temp.deve_fallire_con(format(
        'select public.challenge_collega(%L, %L)', rid, m),
        'non autorizzato', '27. un atleta collega un tempo');
      -- Chi conduce, se non è admin, no (né collega né nasconde).
      perform pg_temp.torna();
      insert into public.challenge_persone (utente_id, conduce) values (p, true)
        on conflict (utente_id) do update set conduce = true;
      perform pg_temp.come(p, pg_temp.mail(p));
      perform pg_temp.deve_fallire_con(format(
        'select public.challenge_collega(%L, %L)', rid, p),
        'non autorizzato', '27. un abilitato collega un tempo');
      if pg_temp.righe(format('update public.challenge_risultati set nascosto = true where id = %L', rid)) <> 0 then
        raise exception 'FALLITO: 27. un abilitato nasconde un tempo condotto';
      end if;
      -- Il revisore Apple, anche admin, no: né collega né conduce.
      perform pg_temp.torna();
      insert into public.staff (email, ruolo) values ('demo@fleofit.it', 'admin')
        on conflict (email) do update set ruolo = 'admin';
      perform pg_temp.come(gen_random_uuid(), 'demo@fleofit.it');
      perform pg_temp.deve_fallire_con(format(
        'select public.challenge_collega(%L, %L)', rid, m),
        'non autorizzato', '27. il demo collega un tempo');
      perform pg_temp.deve_fallire_con(
        'select * from public.challenge_inizia_per(''uomo'', null, ''Demo'', true)',
        'non autorizzato', '27. il demo conduce una prova');
      -- L'admin non lega a mano: il trigger lo ferma, sulla condotta e sulla manuale.
      perform pg_temp.come(adm, adm_email);
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_risultati set utente_id = %L where id = %L', q, rid),
        'challenge_collega', '27. l''admin lega a mano una prova condotta');
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_risultati set utente_id = %L where id = %L', q, man),
        'challenge_collega', '27. l''admin lega a mano una riga manuale');
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_risultati set workout_id = null where id = %L', rid),
        'challenge_collega', '27. l''admin stacca il workout da una prova condotta');
      -- Di una prova condotta si cambia solo «nascosto», come dei tempi dell'app.
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_risultati set tempo_ms = 1000 where id = %L', rid),
        'si cambia solo', '27. l''admin cambia il tempo di una prova condotta');
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_risultati set nome_libero = ''Altro'' where id = %L', rid),
        'si cambia solo', '27. l''admin cambia il nome di una prova condotta');
      if pg_temp.righe(format('update public.challenge_risultati set nascosto = true where id = %L', rid)) <> 1 then
        raise exception 'FALLITO: 27. l''admin non nasconde una prova condotta';
      end if;
      -- Una riga manuale si corregge ancora, ma non porta un workout.
      if pg_temp.righe(format('update public.challenge_risultati set nome_libero = ''Ospite Corretto'' where id = %L', man)) <> 1 then
        raise exception 'FALLITO: 27. l''admin non corregge più il nome di una riga manuale';
      end if;
      perform pg_temp.deve_fallire_con(format(
        'insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, fonte, ospite_manuale, workout_id) values (''Finto'', ''uomo'', 1000, ''manuale'', true, %L)', w),
        'una riga manuale', '27. una riga manuale con un workout');
      perform pg_temp.torna();
      if exists (select 1 from public.challenge_risultati x where x.id in (rid, man) and x.utente_id is not null) then
        raise exception 'FALLITO: 27. un tempo senza account si è legato a un profilo';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 28. collegare una riga manuale: resta manuale, senza allenamento ─
    begin
      if exists (select 1 from public.challenge_persone x where x.utente_id = p) then
        raise exception 'FALLITO: 28. preparazione: Paolo ha già la riga in challenge_persone';
      end if;
      perform pg_temp.come(adm, adm_email);
      insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, fonte, ospite_manuale)
      values ('Ospite Verifica', 'uomo', 280000, 'manuale', true) returning id into man;
      perform public.challenge_collega(man, p);
      perform pg_temp.torna();
      if not exists (select 1 from public.challenge_risultati x where x.id = man and x.fonte = 'manuale'
                       and x.utente_id = p and x.nome_libero = 'Ospite Verifica' and x.athlete_workout_id is null
                       and x.workout_id is null and x.condotto_da is null and x.tempo_ms = 280000) then
        -- Dal 15/12/2026 (challenge_nome) il nome scritto a mano resta sulla riga.
        raise exception 'FALLITO: 28. la riga manuale collegata non è manuale, di Paolo, col nome scritto, senza assegnazione';
      end if;
      select count(*) into n from public.athlete_workouts x where x.athlete_id = p;
      if n <> 0 then raise exception 'FALLITO: 28. collegare una riga manuale ha creato % assegnazioni', n; end if;
      if not exists (select 1 from public.challenge_persone x where x.utente_id = p and x.ospite
                       and x.mostra = 'nome' and not x.fuori_classifica and not x.conduce
                       and x.nome_classifica = 'Ospite Verifica') then
        raise exception 'FALLITO: 28. Paolo non ha la riga di challenge_persone coi valori di sempre, ospite e col nome in classifica';
      end if;
      -- In classifica il nome scritto dall'admin, non quello del profilo.
      select * into r from pg_temp.in_classifica(p, 'uomo', md5(p::text));
      if r.nome is distinct from 'Ospite Verifica' or r.tempo_ms is distinct from 280000
         or r.ospite is distinct from true or r.mio is distinct from true then
        raise exception 'FALLITO: 28. Paolo in classifica è «%», tempo %, ospite %, mio %', r.nome, r.tempo_ms, r.ospite, r.mio;
      end if;
      -- Collegata, l'admin la nasconde e la rimette ancora, ma non la passa ad altri.
      perform pg_temp.come(adm, adm_email);
      if pg_temp.righe(format('update public.challenge_risultati set nascosto = true where id = %L', man)) <> 1 then
        raise exception 'FALLITO: 28. l''admin non nasconde una riga manuale collegata';
      end if;
      perform pg_temp.torna();
      select count(*) into n from pg_temp.in_classifica(p, 'uomo', md5(p::text));
      if n <> 0 then raise exception 'FALLITO: 28. la riga manuale nascosta è ancora in classifica'; end if;
      perform pg_temp.come(adm, adm_email);
      if pg_temp.righe(format('update public.challenge_risultati set nascosto = false where id = %L', man)) <> 1 then
        raise exception 'FALLITO: 28. l''admin non rimette una riga manuale collegata';
      end if;
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_risultati set utente_id = %L where id = %L', q, man),
        'challenge_collega', '28. l''admin passa a un altro una riga manuale collegata');
      perform pg_temp.deve_fallire_con(format(
        'select public.challenge_collega(%L, %L)', man, q),
        'già collegato', '28. ricollegare una riga manuale');
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 29. il blocco della challenge è un For Time anche nei workout di prima ─
    begin
      -- Dopo la migrazione nessun workout creato da challenge_inizia o da
      -- challenge_inizia_per è ancora un Cash In né ha il titolo col codice.
      -- ⚠️ Solo QUESTI: una copia fatta da un coach («Duplica») porta dentro
      -- `sections.challenge` ma può avere un altro titolo, e rieseguendo la
      -- verifica non deve fallire. Il predicato: assegnato al suo stesso
      -- creatore (challenge_inizia assegna a chi chiama), oppure con
      -- `sections.per` (challenge_inizia_per non assegna a nessuno e lo scrive).
      -- Queste due verifiche SONO l'effetto reale della migrazione sui dati
      -- veri: l'update non si può rieseguire da qui (cambia dati e fa scattare
      -- garmin_invii_workout).
      select count(*) into n from public.workouts wk
       where wk.sections ? 'challenge'
         and (wk.sections ? 'per'
              or exists (select 1 from public.athlete_workouts x where x.workout_id = wk.id and x.athlete_id = wk.creato_da))
         and wk.sections -> 'blocks' -> 0 ->> 'type' = 'Cash In';
      if n <> 0 then raise exception 'FALLITO: 29. % workout della challenge sono ancora Cash In', n; end if;
      select count(*) into n from public.workouts wk
       where wk.sections ? 'challenge'
         and (wk.sections ? 'per'
              or exists (select 1 from public.athlete_workouts x where x.workout_id = wk.id and x.athlete_id = wk.creato_da))
         and wk.title is distinct from 'PUSHFIT CHALLENGE';
      if n <> 0 then raise exception 'FALLITO: 29. % workout della challenge non si chiamano «PUSHFIT CHALLENGE»', n; end if;
      -- Copia dell'espressione dell'update della migrazione (da tenere uguale) su un workout
      -- della forma vecchia: cambia tipo e parametri, tiene id, note ed esercizi.
      perform pg_temp.come_servizio();
      insert into public.workouts (title, date, sections, creato_da)
      values ('PUSHFIT CHALLENGE · 15′ @9', oggi,
              jsonb_build_object('category', 'Hyrox', 'intensity', '9', 'challenge', ch, 'sesso', 'uomo',
                'durataStimata', 15,
                'blocks', jsonb_build_array(jsonb_build_object('id', 0.5, 'type', 'Cash In',
                  'params', jsonb_build_object('rounds', '1'), 'notes', 'nota di prova',
                  'exercises', '[{"id": 0.1, "name": "SkiErg", "meters": "500m"}]'::jsonb))), m)
      returning id into w;
      update public.workouts wk
         set title = 'PUSHFIT CHALLENGE',
             sections = case
               when wk.sections -> 'blocks' -> 0 ->> 'type' = 'Cash In' then
                 jsonb_set(wk.sections, '{blocks,0}',
                   (wk.sections -> 'blocks' -> 0) || '{"type": "For Time", "params": {"timecap": "30:00"}}'::jsonb)
               else wk.sections
             end
       where wk.sections ? 'challenge'
         and (wk.title is distinct from 'PUSHFIT CHALLENGE'
              or wk.sections -> 'blocks' -> 0 ->> 'type' = 'Cash In')
         and wk.id = w;  -- solo quello di prova
      perform pg_temp.torna();
      select wk.sections -> 'blocks' -> 0 into sez from public.workouts wk where wk.id = w;
      if sez is distinct from '{"id": 0.5, "type": "For Time", "params": {"timecap": "30:00"}, "notes": "nota di prova", "exercises": [{"id": 0.1, "name": "SkiErg", "meters": "500m"}]}'::jsonb then
        raise exception 'FALLITO: 29. la conversione dà %', sez;
      end if;
      if (select wk.sections ->> 'durataStimata' from public.workouts wk where wk.id = w) <> '15' then
        raise exception 'FALLITO: 29. la conversione ha toccato la durata stimata';
      end if;
      if (select wk.title from public.workouts wk where wk.id = w) is distinct from 'PUSHFIT CHALLENGE' then
        raise exception 'FALLITO: 29. la conversione non ha tolto il codice dal titolo';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 30. challenge_salva_per non si fida di sections.per (lo scrive il client) ─
    begin
      -- Un coach abilitato (Quinto è suo, Mario no): una riga rimasta da prima.
      xc := pg_temp.utente('c', 'Coach', 'Prova');
      xc_email := pg_temp.mail(xc);
      insert into public.staff (email, ruolo) values (xc_email, 'coach');
      insert into public.coach_atleti (athlete_id, coach_id) values (q, xc);
      insert into public.challenge_persone (utente_id, conduce) values (xc, true);
      if exists (select 1 from public.challenge_persone x where x.utente_id in (m, q)) then
        raise exception 'FALLITO: 30. preparazione: Mario o Quinto hanno già la riga in challenge_persone';
      end if;

      -- a) Il coach abilitato si scrive da sé un workout «condotto» per il suo
      --    atleta e prova a salvarlo: non conduce, quindi no.
      perform pg_temp.come(xc, xc_email);
      insert into public.workouts (title, date, sections, creato_da)
      values ('Finto', oggi,
              jsonb_build_object('category', 'Hyrox', 'isAutonomous', true, 'challenge', ch, 'sesso', 'uomo',
                'blocks', '[]'::jsonb,
                'per', jsonb_build_object('nome', 'Quinto Neri', 'utente', q, 'ospite', false, 'fatta', false)),
              xc)
      returning id into w;
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 400000, ''[]''::jsonb)', w),
        'non autorizzato', '30a. il coach salva un tempo a nome del suo atleta con un workout scritto da sé');
      perform pg_temp.torna();
      if exists (select 1 from public.challenge_risultati x where x.workout_id = w)
         or exists (select 1 from public.athlete_workouts x where x.workout_id = w) then
        raise exception 'FALLITO: 30a. è rimasto un risultato o un''assegnazione';
      end if;

      -- b) Paolo, abilitato ma solo atleta, si scrive un workout «autonomo» con per.utente = Mario.
      insert into public.challenge_persone (utente_id, conduce) values (p, true);
      perform pg_temp.come(p, pg_temp.mail(p));
      insert into public.workouts (title, date, sections, creato_da)
      values ('Finto', oggi,
              jsonb_build_object('category', 'Hyrox', 'isAutonomous', true, 'challenge', ch, 'sesso', 'uomo',
                'blocks', '[]'::jsonb,
                'per', jsonb_build_object('nome', 'Mario Rossi', 'utente', m, 'ospite', true, 'fatta', false)),
              p)
      returning id into w2;
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 400000, ''[]''::jsonb)', w2),
        'non autorizzato', '30b. un abilitato non staff salva a nome di un atleta con un workout scritto da sé');
      -- Un nome troppo lungo o un sesso che non c'è, scritti nel workout: li
      -- prova l'admin, l'unico che conduce (a Paolo il server risponde prima
      -- «non autorizzato»).
      perform pg_temp.come(adm, adm_email);
      insert into public.workouts (title, date, sections, creato_da)
      values ('Finto', oggi,
              jsonb_build_object('category', 'Hyrox', 'isAutonomous', true, 'challenge', ch, 'sesso', 'uomo',
                'blocks', '[]'::jsonb,
                'per', jsonb_build_object('nome', repeat('x', 81), 'utente', null, 'ospite', true, 'fatta', false)),
              adm)
      returning id into wn;
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 400000, ''[]''::jsonb)', wn),
        'nome non valido', '30b. un nome di 81 caratteri scritto nel workout');
      insert into public.workouts (title, date, sections, creato_da)
      values ('Finto', oggi,
              jsonb_build_object('category', 'Hyrox', 'isAutonomous', true, 'challenge', ch, 'sesso', 'altro',
                'blocks', '[]'::jsonb,
                'per', jsonb_build_object('nome', 'Ospite Finto', 'utente', null, 'ospite', true, 'fatta', false)),
              adm)
      returning id into wn;
      perform pg_temp.deve_fallire_con(format(
        'select * from public.challenge_salva_per(%L, 400000, ''[]''::jsonb)', wn),
        'sesso non valido', '30b. un sesso che non c''è scritto nel workout');
      perform pg_temp.torna();
      if exists (select 1 from public.challenge_risultati x where x.workout_id = w2 or x.utente_id = m)
         or exists (select 1 from public.athlete_workouts x where x.workout_id = w2)
         or exists (select 1 from public.challenge_persone x where x.utente_id = m) then
        raise exception 'FALLITO: 30b. il workout scritto da Paolo ha lasciato un tempo, un''assegnazione o una riga per Mario';
      end if;

      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 31. l'admin elimina il SUO tempo di prova, con la prova ──────────
    -- (challenge_elimina_2026-12-14.sql: senza, si ferma qui con «function … does not exist»)
    begin
      xa := pg_temp.utente('e', 'Admin', 'Elimina');
      xa_email := pg_temp.mail(xa);
      insert into public.staff (email, ruolo) values (xa_email, 'admin');
      perform pg_temp.come(xa, xa_email);
      select x.workout_id, x.athlete_workout_id into w, aw from public.challenge_inizia('uomo') x;
      select x.risultato_id into rid from public.challenge_salva(aw, 60000, '[15000, 15000, 15000, 15000]'::jsonb) x;
      perform pg_temp.come(adm, adm_email);
      if not exists (select 1 from public.challenge_eliminabili() e where e.risultato_id = rid) then
        raise exception 'FALLITO: 31. il tempo di un admin non è fra gli eliminabili';
      end if;
      perform public.challenge_elimina(rid);
      perform pg_temp.torna();
      if exists (select 1 from public.challenge_risultati x where x.id = rid) then
        raise exception 'FALLITO: 31. il tempo è ancora lì';
      end if;
      if exists (select 1 from public.workouts x where x.id = w)
         or exists (select 1 from public.athlete_workouts x where x.id = aw) then
        raise exception 'FALLITO: 31. la prova (workout o assegnazione) è ancora lì';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 32. l'admin elimina una prova che ha condotto ────────────────────
    begin
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, 'Ospite Da Eliminare', false) x;
      select x.risultato_id into rid from public.challenge_salva_per(w, 60000, '[15000, 15000, 15000, 15000]'::jsonb) x;
      if not exists (select 1 from public.challenge_eliminabili() e where e.risultato_id = rid) then
        raise exception 'FALLITO: 32. la prova condotta da un admin non è fra gli eliminabili';
      end if;
      perform public.challenge_elimina(rid);
      perform pg_temp.torna();
      if exists (select 1 from public.challenge_risultati x where x.id = rid)
         or exists (select 1 from public.workouts x where x.id = w) then
        raise exception 'FALLITO: 32. il tempo o la scheda della prova condotta è ancora lì';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 33. il tempo di un atleta NON si elimina (si nasconde soltanto) ──
    begin
      rid := pg_temp.tentativo(m, 'uomo', 60000);
      perform pg_temp.come(adm, adm_email);
      if exists (select 1 from public.challenge_eliminabili() e where e.risultato_id = rid) then
        raise exception 'FALLITO: 33. il tempo di un atleta è fra gli eliminabili';
      end if;
      perform pg_temp.deve_fallire_con(format('select public.challenge_elimina(%L)', rid),
        'non_eliminabile', '33. l''admin elimina il tempo di un atleta');
      -- L'atleta non elimina niente, nemmeno il suo, e non vede eliminabili.
      perform pg_temp.come(m, pg_temp.mail(m));
      perform pg_temp.deve_fallire_con(format('select public.challenge_elimina(%L)', rid),
        'non autorizzato', '33. un atleta chiama challenge_elimina');
      select count(*) into n from public.challenge_eliminabili();
      if n <> 0 then raise exception 'FALLITO: 33. un atleta vede % tempi eliminabili', n; end if;
      perform pg_temp.torna();
      if not exists (select 1 from public.challenge_risultati x where x.id = rid) then
        raise exception 'FALLITO: 33. il tempo dell''atleta è sparito';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 34. nessuno resta abilitato, e l'admin conduce ancora (challenge_solo_admin) ─
    begin
      select count(*) into n from public.challenge_persone x where x.conduce;
      if n <> 0 then raise exception 'FALLITO: 34. % persone hanno ancora conduce acceso', n; end if;
      perform pg_temp.come(adm, adm_email);
      if public.challenge_conduce() is distinct from true then
        raise exception 'FALLITO: 34. challenge_conduce è falso per l''admin';
      end if;
      perform pg_temp.torna();
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 35. i parziali del primo in classifica (challenge_parziali_primo) ─
    -- Le righe manuali da 1 e 2 ms battono qualunque tempo vero: il primo è
    -- per forza una delle due. Nascosta la prima, il primo diventa la seconda.
    begin
      perform pg_temp.come(adm, adm_email);
      insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, parziali, fonte)
      values ('Primo Verifica', 'uomo', 1, '[1, 0, 0, 0]'::jsonb, 'manuale') returning id into man;
      insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, parziali, fonte)
      values ('Secondo Verifica', 'uomo', 2, '[2, 0, 0, 0]'::jsonb, 'manuale');
      perform pg_temp.torna();
      perform pg_temp.come(m, pg_temp.mail(m));
      select * into r from public.challenge_parziali_primo('uomo');
      if r.tempo_ms is distinct from 1 or r.parziali is distinct from '[1, 0, 0, 0]'::jsonb then
        raise exception 'FALLITO: 35. il primo è % con %', r.tempo_ms, r.parziali;
      end if;
      perform pg_temp.torna();
      perform pg_temp.come(adm, adm_email);
      if pg_temp.righe(format('update public.challenge_risultati set nascosto = true where id = %L', man)) <> 1 then
        raise exception 'FALLITO: 35. l''admin non nasconde il tempo';
      end if;
      perform pg_temp.torna();
      perform pg_temp.come(m, pg_temp.mail(m));
      select * into r from public.challenge_parziali_primo('uomo');
      if r.tempo_ms is distinct from 2 then
        raise exception 'FALLITO: 35. un tempo nascosto resta il primo (%)', r.tempo_ms;
      end if;
      -- Le donne non vedono il primo degli uomini.
      if exists (select 1 from public.challenge_parziali_primo('donna') x where x.tempo_ms in (1, 2)) then
        raise exception 'FALLITO: 35. la classifica delle donne prende un tempo degli uomini';
      end if;
      perform pg_temp.torna();
      if has_function_privilege('anon', 'public.challenge_parziali_primo(text)', 'execute') then
        raise exception 'FALLITO: 35. anon può leggere i parziali del primo';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 36. il tempo vero sul workout (challenge_tempo_2026-12-15.sql) ────
    -- Il tempo salvato finisce in blocks[0].fatto_ms del workout della prova,
    -- sia dell'atleta sia condotta; un tempo corretto dal SQL editor lo cambia
    -- anche lì; una riga scritta a mano (nessun workout) non dà errore.
    begin
      rid := pg_temp.tentativo(m, 'uomo', 654321);
      select aw0.workout_id into w from public.challenge_risultati x
        join public.athlete_workouts aw0 on aw0.id = x.athlete_workout_id where x.id = rid;
      if (select (wk.sections -> 'blocks' -> 0 ->> 'fatto_ms')::int from public.workouts wk where wk.id = w)
         is distinct from 654321 then
        raise exception 'FALLITO: 36. il tempo dell''atleta non è sul workout';
      end if;
      if (select wk.sections -> 'blocks' -> 0 -> 'params' ->> 'timecap' from public.workouts wk where wk.id = w)
         is distinct from '30:00' then
        raise exception 'FALLITO: 36. il time cap è cambiato';
      end if;
      -- Un tempo dell'app lo corregge solo il SQL editor (le regole lo vietano
      -- dal client): qui si è chi esegue lo script.
      if pg_temp.righe(format('update public.challenge_risultati set tempo_ms = 600000 where id = %L', rid)) <> 1 then
        raise exception 'FALLITO: 36. il SQL editor non corregge il tempo';
      end if;
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into wn from public.challenge_inizia_per('donna', null, 'Ospite Tempo', false) x;
      perform public.challenge_salva_per(wn, 512345, '[]'::jsonb);
      insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, parziali, fonte)
      values ('Manuale Tempo', 'uomo', 700000, '[]'::jsonb, 'manuale');
      perform pg_temp.torna();
      if (select (wk.sections -> 'blocks' -> 0 ->> 'fatto_ms')::int from public.workouts wk where wk.id = w)
         is distinct from 600000 then
        raise exception 'FALLITO: 36. il tempo corretto non è sul workout';
      end if;
      if (select (wk.sections -> 'blocks' -> 0 ->> 'fatto_ms')::int from public.workouts wk where wk.id = wn)
         is distinct from 512345 then
        raise exception 'FALLITO: 36. il tempo della prova condotta non è sul workout';
      end if;
      if has_function_privilege('authenticated', 'public.challenge_tempo_sul_workout()', 'execute') then
        raise exception 'FALLITO: 36. authenticated può chiamare la funzione del trigger';
      end if;
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    -- ── 37. il nome in classifica scelto dall'admin (challenge_nome_2026-12-15.sql) ──
    -- Il nome scritto al volo resta il nome in classifica anche per le prove
    -- fatte dopo col proprio account; un secondo collegamento non lo cambia; la
    -- persona non lo cambia (né con «Come compari» né scrivendo la riga); senza
    -- nome scelto torna nome e cognome; una riga scritta a mano fa lo stesso.
    begin
      perform pg_temp.come(adm, adm_email);
      select x.workout_id into w from public.challenge_inizia_per('uomo', null, 'IlFulmine', true) x;
      select x.risultato_id into rid from public.challenge_salva_per(w, 500000, '[]'::jsonb) x;
      perform public.challenge_collega(rid, p);
      select x.workout_id into w2 from public.challenge_inizia_per('uomo', null, 'AltroNome', true) x;
      select x.risultato_id into rid2 from public.challenge_salva_per(w2, 510000, '[]'::jsonb) x;
      perform public.challenge_collega(rid2, p);
      perform pg_temp.torna();
      if (select x.nome_classifica from public.challenge_persone x where x.utente_id = p) is distinct from 'IlFulmine' then
        raise exception 'FALLITO: 37. il secondo collegamento ha cambiato il nome in classifica';
      end if;
      -- Paolo la rifà col suo account, più veloce: il nome resta IlFulmine.
      rid2 := pg_temp.tentativo(p, 'uomo', 300000);
      select * into r from pg_temp.in_classifica(m, 'uomo', md5(p::text));
      if r.nome is distinct from 'IlFulmine' or r.tempo_ms is distinct from 300000 then
        raise exception 'FALLITO: 37. Paolo in classifica è «%» con %', r.nome, r.tempo_ms;
      end if;
      -- «Come compari» non tocca il nome scelto dall'admin.
      perform pg_temp.come(p, pg_temp.mail(p));
      perform public.challenge_mia_scelta('iniziali', false);
      if pg_temp.righe(format('update public.challenge_persone set nome_classifica = ''Io'' where utente_id = %L', p)) <> 0 then
        raise exception 'FALLITO: 37. la persona cambia da sola il nome in classifica';
      end if;
      perform pg_temp.torna();
      select * into r from pg_temp.in_classifica(m, 'uomo', md5(p::text));
      if r.nome is distinct from 'IlFulmine' then
        raise exception 'FALLITO: 37. dopo «Iniziali» Paolo è «%»', r.nome;
      end if;
      -- Il revisore Apple non lo cambia; l'admin sì, e togliendolo torna il profilo.
      perform pg_temp.come(gen_random_uuid(), 'demo@fleofit.it');
      if pg_temp.righe(format('update public.challenge_persone set nome_classifica = ''Demo'' where utente_id = %L', p)) <> 0 then
        raise exception 'FALLITO: 37. il demo cambia il nome in classifica';
      end if;
      perform pg_temp.come(adm, adm_email);
      if pg_temp.righe(format('update public.challenge_persone set nome_classifica = null where utente_id = %L', p)) <> 1 then
        raise exception 'FALLITO: 37. l''admin non toglie il nome in classifica';
      end if;
      perform pg_temp.torna();
      select * into r from pg_temp.in_classifica(m, 'uomo', md5(p::text));
      if r.nome is distinct from 'P. B.' then
        raise exception 'FALLITO: 37. senza nome scelto Paolo è «%» (atteso «P. B.»)', r.nome;
      end if;
      -- Una riga scritta a mano, collegata: il suo nome diventa quello in classifica.
      perform pg_temp.come(adm, adm_email);
      insert into public.challenge_risultati (nome_libero, sesso, tempo_ms, parziali, fonte)
      values ('Daria la Rossa', 'donna', 640000, '[]'::jsonb, 'manuale') returning id into man;
      perform public.challenge_collega(man, d);
      perform pg_temp.torna();
      select * into r from pg_temp.in_classifica(d, 'donna', md5(d::text));
      if r.nome is distinct from 'Daria la Rossa' then
        raise exception 'FALLITO: 37. la riga a mano collegata è «%»', r.nome;
      end if;
      -- Un nome troppo lungo no.
      perform pg_temp.deve_fallire_con(format(
        'update public.challenge_persone set nome_classifica = %L where utente_id = %L', repeat('x', 81), d),
        'check', '37. un nome in classifica di 81 caratteri');
      raise exception 'SENTINELLA';
    exception when others then if sqlerrm <> 'SENTINELLA' then raise; end if;
    end;

    raise exception 'SENTINELLA';
  exception when others then
    if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  raise notice 'TUTTI I CONTROLLI DELLA CHALLENGE SONO PASSATI';
end $$;

-- Il SQL editor di Supabase non mostra il `raise notice` qui sopra: questa riga
-- sì, nella tabella dei risultati. Arriva solo se il blocco è passato (un
-- FALLITO ferma lo script prima).
select 'TUTTI I CONTROLLI DELLA CHALLENGE SONO PASSATI' as esito;
