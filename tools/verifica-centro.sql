-- ═══════════════════════════════════════════════════════════════════════════
-- Verifica dei permessi del CENTRO (supabase/schema/centro_2026-12-05.sql).
-- Dal caso 25: lezioni singole, chiusure, avvio guidato (centro_orario_2026-12-11.sql).
-- Eseguire nell'SQL editor di Supabase SUBITO DOPO aver applicato la migrazione.
-- In locale: tools/prova-centro/prova.sh (lo stesso file, su una copia ridotta).
--
-- NON LASCIA TRACCE: crea utenti, centri, classi e workout di prova, li prova
-- come utenti veri (ruolo `authenticated` + JWT finto) e alla fine annulla
-- tutto con un'eccezione «sentinella». Non c'è un database di prova
-- (CLAUDE.md §4): per questo niente resta scritto.
--
-- Esito: alla fine compare `TUTTI I CONTROLLI DEL CENTRO SONO PASSATI`.
-- Un caso sbagliato si ferma con `FALLITO: <caso>`.
--
-- Serve, fra i dati veri, solo un admin in `staff` che non sia il demo.
-- ⚠️ Se `athletes` in produzione ha colonne obbligatorie che qui non si
-- scrivono, la preparazione si ferma con un errore chiaro di Postgres: è la
-- verifica che non parte, non un permesso sbagliato.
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

-- Come deve_fallire, ma l'errore deve contenere `atteso`: un errore qualsiasi
-- (un tipo sbagliato nella chiamata, una funzione che manca) non vale.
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

-- Conta le righe che la select vede.
create or replace function pg_temp.conta(sel text) returns int
language plpgsql as $$
declare n int;
begin
  execute 'select count(*) from (' || sel || ') x' into n;
  return n;
end $$;

-- Le email degli utenti di prova: `authenticated` non legge auth.users, e
-- pg_temp.come(u, mail(u)) si valuta quando il ruolo è già cambiato.
create temp table mail_prova (id uuid primary key, email text not null);
grant select on mail_prova to authenticated, anon;

-- Un utente di prova con la sua riga `athletes`.
create or replace function pg_temp.utente(sigla text, nome text) returns uuid
language plpgsql as $$
declare
  u uuid := gen_random_uuid();
  m text := 'verifica-centro-' || sigla || '-' || left(u::text, 8) || '@prova.invalid';
begin
  insert into auth.users (id, email, aud, role) values (u, m, 'authenticated', 'authenticated');
  insert into public.athletes (id, name, surname) values (u, nome, 'Verifica');
  insert into pg_temp.mail_prova values (u, m);
  return u;
end $$;

create or replace function pg_temp.mail(u uuid) returns text
language sql as $$ select email from pg_temp.mail_prova where id = u $$;


do $$
declare
  adm uuid; adm_email text;               -- un admin vero (non il demo)
  t uuid; c uuid; k uuid; t2 uuid;        -- titolare, coach del centro, coach personal, titolare dell'altro centro
  a1 uuid; a2 uuid; p uuid; e uuid; x uuid;  -- atleti: due del centro, uno in comune col personal, uno dell'altro centro, uno nuovo
  ce uuid; ce2 uuid;                      -- il centro e l'altro centro
  cl uuid;                                -- la classe (1 posto, tutti i giorni)
  oggi date;
  l1 uuid; l2 uuid; l3 uuid; l4 uuid; l5 uuid; lieri uuid;
  w1 uuid; w2 uuid; w3 uuid; wp uuid; wt uuid; copia uuid;
  codice text; esito text; n int;
  seg uuid;                               -- il segnaposto del centro
  codici_prima int; coach_atleti_prima int;
begin
  begin
    -- ── preparazione ─────────────────────────────────────────────────────
    select u.id, s.email into adm, adm_email
      from public.staff s join auth.users u on lower(u.email) = s.email
     where s.ruolo = 'admin' and s.email <> 'demo@fleofit.it'
     limit 1;
    if adm is null then raise exception 'Dati mancanti: serve un admin in staff (non il demo)'; end if;

    t  := pg_temp.utente('t', 'Titolare');
    c  := pg_temp.utente('c', 'Coach');
    k  := pg_temp.utente('k', 'Personal');
    t2 := pg_temp.utente('t2', 'Altro');
    a1 := pg_temp.utente('a1', 'Uno');
    a2 := pg_temp.utente('a2', 'Due');
    p  := pg_temp.utente('p', 'Comune');
    e  := pg_temp.utente('e', 'Esterno');
    x  := pg_temp.utente('x', 'Nuovo');

    -- K segue P in personal, fuori dal centro.
    insert into public.staff (email, ruolo) values (pg_temp.mail(k), 'coach');
    insert into public.coach_atleti (athlete_id, coach_id) values (p, k);

    select public.oggi_roma() into oggi;

    -- ── 0. l'admin crea i centri; il titolare aggiunge il coach ──────────
    perform pg_temp.come(adm, adm_email);
    ce  := public.centro_crea('Verifica centro', pg_temp.mail(t));
    ce2 := public.centro_crea('Verifica altro centro', pg_temp.mail(t2));
    if ce is null or ce2 is null then raise exception 'FALLITO: 0. centro_crea non ha creato il centro'; end if;
    perform pg_temp.torna();
    select c.segnaposto_id into seg from public.centri c where c.id = ce;
    if seg is null or (select title from public.workouts where id = seg) <> 'Allenamento al Verifica centro' then
      raise exception 'FALLITO: 0. il centro non ha il suo segnaposto «Allenamento al …»';
    end if;

    perform pg_temp.come(t, pg_temp.mail(t));
    perform pg_temp.deve_fallire(format('select public.centro_crea(%L, %L)', 'Abusivo', pg_temp.mail(t)),
      '0. un titolare crea un centro (solo admin)');
    if not public.centro_aggiungi_coach(ce, pg_temp.mail(c)) then
      raise exception 'FALLITO: 0. il titolare non aggiunge un coach esistente';
    end if;
    if public.centro_aggiungi_coach(ce, 'nessuno-verifica@prova.invalid') then
      raise exception 'FALLITO: 0. aggiunto come coach un account che non esiste';
    end if;

    perform pg_temp.torna();
    if not exists (select 1 from public.staff where email = pg_temp.mail(c) and ruolo = 'coach') then
      raise exception 'FALLITO: 0. il coach del centro non è diventato coach in staff';
    end if;

    -- Gli atleti entrano con gli inviti del centro.
    perform pg_temp.come(t, pg_temp.mail(t));
    codice := public.crea_invito_centro(ce, 'Uno', null);
    perform pg_temp.come(a1, pg_temp.mail(a1));
    if public.riscatta_invito_centro(codice) is distinct from ce then raise exception 'FALLITO: 0. A1 non entra col suo invito'; end if;
    perform pg_temp.come(t, pg_temp.mail(t));
    codice := public.crea_invito_centro(ce, 'Due', null);
    perform pg_temp.come(a2, pg_temp.mail(a2));
    perform public.riscatta_invito_centro(codice);
    perform pg_temp.come(t, pg_temp.mail(t));
    codice := public.crea_invito_centro(ce, 'Comune', null);
    perform pg_temp.come(p, pg_temp.mail(p));
    perform public.riscatta_invito_centro(codice);
    perform pg_temp.come(t2, pg_temp.mail(t2));
    codice := public.crea_invito_centro(ce2, 'Esterno', null);
    perform pg_temp.come(e, pg_temp.mail(e));
    perform public.riscatta_invito_centro(codice);

    -- La classe: tutti i giorni alle 23:59, 1 posto. Il trigger genera le lezioni.
    perform pg_temp.come(c, pg_temp.mail(c));
    insert into public.centro_classi (centro_id, nome, giorni, ora, durata_min, posti)
    values (ce, 'WOD', array[1,2,3,4,5,6,7]::smallint[], '23:59', 60, 1)
    returning id into cl;
    insert into public.workouts (title, date, sections, centro_id) values ('Verifica W1', oggi, '{"category":"Hyrox"}', ce) returning id into w1;
    insert into public.workouts (title, date, sections, centro_id) values ('Verifica W2', oggi, '{"category":"Hyrox"}', ce) returning id into w2;
    insert into public.workouts (title, date, sections, centro_id) values ('Verifica W3', oggi, '{"category":"Hyrox"}', ce) returning id into w3;

    perform pg_temp.torna();
    select count(*) into n from public.centro_lezioni where classe_id = cl;
    if n <> 29 then raise exception 'FALLITO: 0. lezioni generate: % (attese 29, da oggi a oggi+28)', n; end if;
    select id into l1 from public.centro_lezioni where classe_id = cl and data = oggi + 1;
    select id into l2 from public.centro_lezioni where classe_id = cl and data = oggi + 2;
    select id into l3 from public.centro_lezioni where classe_id = cl and data = oggi + 3;
    select id into l4 from public.centro_lezioni where classe_id = cl and data = oggi + 4;
    select id into l5 from public.centro_lezioni where classe_id = cl and data = oggi + 5;
    insert into public.centro_lezioni (classe_id, centro_id, data, ora, durata_min, posti)
    values (cl, ce, oggi - 1, '09:00', 60, 1) returning id into lieri;
    -- A1 ieri c'era, con W1, e l'ha segnata fatta: è la sua storia.
    update public.centro_lezioni set workout_id = w1 where id = lieri;
    insert into public.centro_prenotazioni (lezione_id, atleta_id) values (lieri, a1);
    update public.athlete_workouts set status = 'completed' where athlete_id = a1 and lezione_id = lieri;

    select count(*) into codici_prima from public.invitation_codes;
    select count(*) into coach_atleti_prima from public.coach_atleti;

    -- ── 1. il coach assegna un workout a due lezioni ─────────────────────
    perform pg_temp.come(c, pg_temp.mail(c));
    if public.centro_assegna(array[l1, l2], w1) <> 2 then raise exception 'FALLITO: 1. centro_assegna non ha cambiato 2 lezioni'; end if;
    perform public.centro_assegna(array[l3], w1);
    perform public.centro_assegna(array[l4], w3);
    perform pg_temp.deve_fallire(format('select public.centro_assegna(array[%L]::uuid[], %L)', lieri, w1),
      '1. assegnato un workout a una lezione passata');

    -- ── 2. chi è di un altro centro non vede niente di questo ────────────
    perform pg_temp.come(e, pg_temp.mail(e));
    if pg_temp.conta(format('select 1 from public.centro_classi where centro_id = %L', ce)) <> 0
       or pg_temp.conta(format('select 1 from public.centro_lezioni where centro_id = %L', ce)) <> 0
       or pg_temp.conta(format('select 1 from public.centri where id = %L', ce)) <> 0 then
      raise exception 'FALLITO: 2. un atleta di un altro centro vede classi, lezioni o il centro';
    end if;
    if pg_temp.conta(format('select 1 from public.workouts where id = %L', w1)) <> 0 then
      raise exception 'FALLITO: 2. un atleta di un altro centro vede il workout di una lezione';
    end if;
    if pg_temp.conta(format('select 1 from public.centro_occupati(%L, %L, %L)', ce, oggi, oggi + 28)) <> 0 then
      raise exception 'FALLITO: 2. un atleta di un altro centro legge i posti occupati';
    end if;

    -- ── 3. l'atleta vede il workout PRIMA di prenotarsi ──────────────────
    perform pg_temp.come(a1, pg_temp.mail(a1));
    if pg_temp.conta(format('select 1 from public.workouts where id = %L', w1)) <> 1 then
      raise exception 'FALLITO: 3. l''atleta del centro non vede il workout di una lezione futura';
    end if;

    -- ── 4. l'ultimo posto: entra uno solo; una lezione passata è chiusa ──
    if public.prenota(l1) <> 'ok' then raise exception 'FALLITO: 4. A1 non riesce a prenotare'; end if;
    if public.prenota(l1) <> 'ok' then raise exception 'FALLITO: 4. prenotare due volte non è idempotente'; end if;
    perform pg_temp.come(a2, pg_temp.mail(a2));
    esito := public.prenota(l1);
    if esito <> 'piena' then raise exception 'FALLITO: 4. A2 sull''ultimo posto: «%» invece di «piena»', esito; end if;
    -- A2 non vede la prenotazione di A1, ma sa che il posto è preso.
    if pg_temp.conta(format('select 1 from public.centro_prenotazioni where lezione_id = %L', l1)) <> 0 then
      raise exception 'FALLITO: 4. A2 vede la prenotazione di un altro atleta';
    end if;
    if (select prenotati from public.centro_occupati(ce, oggi, oggi + 28) where lezione_id = l1) is distinct from 1 then
      raise exception 'FALLITO: 4. centro_occupati non dice 1 prenotato sull''ultimo posto';
    end if;
    esito := public.prenota(lieri);
    if esito <> 'chiusa' then raise exception 'FALLITO: 4. prenotata una lezione passata: «%»', esito; end if;

    -- ── 5. la prenotazione porta il workout all'atleta ───────────────────
    perform pg_temp.come(a1, pg_temp.mail(a1));
    -- La riga punta al SEGNAPOSTO (quello che le app vecchie e il coach personal
    -- leggono); il workout vero sta in workout_lezione.
    if pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L and lezione_id = %L and workout_id = %L and workout_lezione = %L',
                            a1, l1, seg, w1)) <> 1 then
      raise exception 'FALLITO: 5. dopo la prenotazione A1 non ha la riga del workout';
    end if;
    -- completed_date è il giorno programmato (come le assegnazioni del coach):
    -- senza, la lezione sparisce da calendario e Storico.
    if pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L and lezione_id = %L and completed_date = %L',
                            a1, l1, oggi + 1)) <> 1 then
      raise exception 'FALLITO: 5. la riga della lezione non porta la data della lezione';
    end if;

    -- ── 6. cambiare il workout non tocca chi l'ha già fatto ──────────────
    if pg_temp.righe(format('update public.athlete_workouts set status = ''completed'', completed_date = %L where athlete_id = %L and lezione_id = %L',
                            oggi, a1, l1)) <> 1 then
      raise exception 'FALLITO: 6. A1 non riesce a segnare fatta la sua lezione';
    end if;
    perform pg_temp.come(a2, pg_temp.mail(a2));
    if public.prenota(l2) <> 'ok' then raise exception 'FALLITO: 6. A2 non prenota L2'; end if;
    perform pg_temp.come(c, pg_temp.mail(c));
    perform public.centro_assegna(array[l1, l2], w2);
    perform pg_temp.torna();
    if (select workout_lezione from public.athlete_workouts where athlete_id = a1 and lezione_id = l1) <> w1 then
      raise exception 'FALLITO: 6. la lezione già fatta da A1 ha cambiato workout';
    end if;
    if (select workout_lezione from public.athlete_workouts where athlete_id = a2 and lezione_id = l2) <> w2 then
      raise exception 'FALLITO: 6. la prenotazione non fatta di A2 non è passata al workout nuovo';
    end if;
    -- Togliere il workout dalla lezione toglie la riga non fatta, non quella fatta.
    perform pg_temp.come(c, pg_temp.mail(c));
    perform public.centro_assegna(array[l2], null);
    perform pg_temp.torna();
    if exists (select 1 from public.athlete_workouts where athlete_id = a2 and lezione_id = l2) then
      raise exception 'FALLITO: 6. tolto il workout, la riga non fatta di A2 è rimasta';
    end if;
    perform pg_temp.come(c, pg_temp.mail(c));
    perform public.centro_assegna(array[l2], w2);
    perform pg_temp.torna();
    if not exists (select 1 from public.athlete_workouts where athlete_id = a2 and lezione_id = l2 and workout_lezione = w2) then
      raise exception 'FALLITO: 6. rimesso il workout, A2 prenotato non ha di nuovo la riga';
    end if;

    -- ── 7. il coach personal vede che P ha una lezione al centro… ───────
    perform pg_temp.come(p, pg_temp.mail(p));
    if public.prenota(l3) <> 'ok' then raise exception 'FALLITO: 7. P non prenota L3'; end if;
    perform pg_temp.come(k, pg_temp.mail(k));
    if pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L and lezione_id = %L', p, l3)) <> 1 then
      raise exception 'FALLITO: 7. il coach personal non vede la lezione al centro del suo atleta';
    end if;

    -- ── 8. …ma non il contenuto, a meno che non sia coach del centro ─────
    if pg_temp.conta(format('select 1 from public.workouts where id = %L', w1)) <> 0 then
      raise exception 'FALLITO: 8. il coach personal legge il workout del centro';
    end if;
    -- …ma la riga ha un workout leggibile: le app vecchie non trovano un buco.
    if pg_temp.conta(format('select 1 from public.athlete_workouts aw join public.workouts w on w.id = aw.workout_id where aw.athlete_id = %L and aw.lezione_id = %L', p, l3)) <> 1 then
      raise exception 'FALLITO: 8. il coach personal non legge il segnaposto della lezione (le app vecchie andrebbero in errore)';
    end if;
    perform pg_temp.torna();
    insert into public.centro_membri (centro_id, utente_id, ruolo) values (ce, k, 'coach');
    perform pg_temp.come(k, pg_temp.mail(k));
    if pg_temp.conta(format('select 1 from public.workouts where id = %L', w1)) <> 1 then
      raise exception 'FALLITO: 8. il coach personal che è anche coach del centro non legge il workout';
    end if;
    perform pg_temp.torna();
    delete from public.centro_membri where centro_id = ce and utente_id = k;

    -- ── 9. chi vede l'elenco degli atleti, chi toglie ────────────────────
    perform pg_temp.come(t, pg_temp.mail(t));
    if pg_temp.conta(format('select 1 from public.centro_atleti(%L)', ce)) <> 3 then
      raise exception 'FALLITO: 9. il titolare non vede i 3 atleti del centro';
    end if;
    perform pg_temp.come(c, pg_temp.mail(c));
    if pg_temp.conta(format('select 1 from public.centro_atleti(%L)', ce)) <> 3 then
      raise exception 'FALLITO: 9. il coach del centro non vede gli atleti';
    end if;
    if pg_temp.conta(format('select 1 from public.centro_prenotati(%L)', l1)) <> 1 then
      raise exception 'FALLITO: 9. il coach del centro non vede chi è prenotato';
    end if;
    perform pg_temp.deve_fallire(format('select public.centro_togli_membro(%L, %L)', ce, a2),
      '9. un coach (non titolare) toglie un atleta');
    perform pg_temp.come(e, pg_temp.mail(e));
    if pg_temp.conta(format('select 1 from public.centro_atleti(%L)', ce)) <> 0
       or pg_temp.conta(format('select 1 from public.centro_prenotati(%L)', l1)) <> 0 then
      raise exception 'FALLITO: 9. un estraneo vede atleti o prenotati del centro';
    end if;
    perform pg_temp.come(a2, pg_temp.mail(a2));
    if pg_temp.conta(format('select 1 from public.centro_atleti(%L)', ce)) <> 0 then
      raise exception 'FALLITO: 9. un atleta vede l''elenco degli altri atleti';
    end if;

    -- ── 10. sospeso dal 4° giorno: niente workout futuri né prenotazioni ─
    perform pg_temp.come(a1, pg_temp.mail(a1));
    if public.prenota(l5) <> 'ok' then raise exception 'FALLITO: 10. A1 non prenota L5'; end if;
    perform pg_temp.torna();
    update public.centro_membri set scadenza = oggi - 4 where centro_id = ce and utente_id = a1;
    perform pg_temp.come(a1, pg_temp.mail(a1));
    esito := public.prenota(l4);
    if esito <> 'non_attivo' then raise exception 'FALLITO: 10. A1 sospeso prenota: «%»', esito; end if;
    if pg_temp.conta(format('select 1 from public.workouts where id = %L', w3)) <> 0 then
      raise exception 'FALLITO: 10. A1 sospeso vede il workout di una lezione futura';
    end if;
    if pg_temp.conta(format('select 1 from public.workouts where id = %L', w1)) <> 1 then
      raise exception 'FALLITO: 10. A1 sospeso non vede più il workout della lezione che ha fatto';
    end if;
    perform pg_temp.torna();
    perform public.centro_pulizia_giornaliera();
    if exists (select 1 from public.centro_prenotazioni where atleta_id = a1 and lezione_id = l5) then
      raise exception 'FALLITO: 10. la pulizia non ha tolto la prenotazione futura di A1 sospeso';
    end if;
    if not exists (select 1 from public.athlete_workouts where athlete_id = a1 and lezione_id = lieri) then
      raise exception 'FALLITO: 10. la pulizia ha tolto la lezione di ieri, fatta da A1';
    end if;
    if exists (select 1 from public.athlete_workouts where athlete_id = a1 and lezione_id = l1) then
      raise exception 'FALLITO: 10. la lezione di domani, segnata fatta in anticipo, resta ad A1 sospeso';
    end if;

    -- ── 11. il titolare toglie: il centro perde la storia, l'atleta no ──
    perform pg_temp.come(t, pg_temp.mail(t));
    perform public.centro_togli_membro(ce, a2);
    perform public.centro_togli_membro(ce, a1);
    perform pg_temp.deve_fallire(format('select public.centro_togli_membro(%L, %L)', ce, t),
      '11. il titolare toglie sé stesso');
    perform pg_temp.torna();
    if exists (select 1 from public.centro_prenotazioni where atleta_id = a2) then
      raise exception 'FALLITO: 11. tolto A2, le sue prenotazioni future sono rimaste';
    end if;
    if exists (select 1 from public.athlete_workouts where athlete_id = a2 and lezione_id = l2) then
      raise exception 'FALLITO: 11. tolto A2, la riga non fatta è rimasta';
    end if;
    perform pg_temp.come(a1, pg_temp.mail(a1));
    if pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L and lezione_id = %L', a1, lieri)) <> 1
       or pg_temp.conta(format('select 1 from public.workouts where id = %L', w1)) <> 1 then
      raise exception 'FALLITO: 11. tolto A1, ha perso la sua lezione fatta (o il suo contenuto)';
    end if;
    if pg_temp.conta(format('select 1 from public.centro_classi where centro_id = %L', ce)) <> 0 then
      raise exception 'FALLITO: 11. tolto A1, vede ancora le classi del centro';
    end if;
    perform pg_temp.come(t, pg_temp.mail(t));
    if pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L', a1)) <> 0 then
      raise exception 'FALLITO: 11. tolto A1, il titolare vede ancora la sua storia';
    end if;
    perform pg_temp.come(c, pg_temp.mail(c));
    if pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L', a1)) <> 0 then
      raise exception 'FALLITO: 11. tolto A1, il coach del centro vede ancora la sua storia';
    end if;

    -- ── 12. il 3° giorno dopo la scadenza è ancora tolleranza ────────────
    perform pg_temp.torna();
    update public.centro_membri set scadenza = oggi - 3 where centro_id = ce and utente_id = p;
    perform pg_temp.come(p, pg_temp.mail(p));
    if pg_temp.conta(format('select 1 from public.workouts where id = %L', w3)) <> 1 then
      raise exception 'FALLITO: 12. al 3° giorno dalla scadenza P non vede più i workout futuri';
    end if;
    perform pg_temp.come(t, pg_temp.mail(t));
    if (select stato from public.centro_atleti(ce) where utente_id = p) <> 'scaduto' then
      raise exception 'FALLITO: 12. centro_atleti non dice «scaduto» al 3° giorno';
    end if;

    -- ── 13. niente scritture dirette: solo dalle funzioni ────────────────
    perform pg_temp.come(p, pg_temp.mail(p));
    perform pg_temp.deve_fallire(format('insert into public.centro_prenotazioni (lezione_id, atleta_id) values (%L, %L)', l4, p),
      '13. un atleta scrive una prenotazione senza prenota()');
    perform pg_temp.deve_fallire(format('insert into public.centro_membri (centro_id, utente_id, ruolo) values (%L, %L, ''titolare'')', ce, p),
      '13. un atleta si fa titolare');
    perform pg_temp.deve_fallire(format('update public.centro_lezioni set workout_id = %L where id = %L', w2, l4),
      '13. un atleta cambia il workout di una lezione');
    perform pg_temp.come(c, pg_temp.mail(c));
    -- La colonna workout_id non si scrive dal client (grant per colonna): solo centro_assegna.
    perform pg_temp.deve_fallire(format('update public.centro_lezioni set workout_id = %L where id = %L', w2, l4),
      '13. il workout di una lezione cambia senza centro_assegna');
    if pg_temp.righe(format('update public.centro_lezioni set annullata = true where id = %L', l4)) <> 1 then
      raise exception 'FALLITO: 13. il coach del centro non riesce ad annullare una lezione';
    end if;

    -- ── 14. un account esistente entra in un secondo centro ──────────────
    perform pg_temp.come(t, pg_temp.mail(t));
    codice := public.crea_invito_centro(ce, 'Esterno', oggi + 30);
    perform pg_temp.come(e, pg_temp.mail(e));
    if public.riscatta_invito_centro(codice) is distinct from ce then
      raise exception 'FALLITO: 14. E (già nell''altro centro) non entra nel secondo';
    end if;
    perform pg_temp.torna();
    if (select scadenza from public.centro_membri where centro_id = ce and utente_id = e) is distinct from oggi + 30 then
      raise exception 'FALLITO: 14. E è entrato senza la scadenza dell''invito';
    end if;
    if (select count(*) from public.centro_membri where utente_id = e) <> 2 then
      raise exception 'FALLITO: 14. E non sta in due centri insieme';
    end if;
    perform pg_temp.come(x, pg_temp.mail(x));
    if public.riscatta_invito_centro(codice) is not null then
      raise exception 'FALLITO: 14. un invito già usato fa entrare un altro';
    end if;
    -- La pagina del link (prima del login) sa solo il nome del centro.
    perform pg_temp.torna();
    perform set_config('role', 'anon', true);
    if (select valido from public.info_invito_centro(codice)) then
      raise exception 'FALLITO: 14. un invito usato risulta ancora valido';
    end if;
    perform pg_temp.torna();

    -- ── 15. il centro non tocca i codici e i coach personal ──────────────
    if (select count(*) from public.invitation_codes) <> codici_prima then
      raise exception 'FALLITO: 15. gli inviti del centro hanno scritto in invitation_codes';
    end if;
    if (select count(*) from public.coach_atleti) <> coach_atleti_prima then
      raise exception 'FALLITO: 15. gli inviti del centro hanno scritto in coach_atleti';
    end if;

    -- ── 17. le righe delle lezioni le scrivono solo prenota e centro_assegna ─
    perform pg_temp.come(p, pg_temp.mail(p));
    if pg_temp.conta(format('select 1 from public.athlete_workouts where athlete_id = %L and lezione_id = %L', p, l3)) <> 1 then
      raise exception 'FALLITO: 17. preparazione: P non ha la riga della sua lezione';
    end if;
    perform pg_temp.deve_fallire(format('update public.athlete_workouts set lezione_id = null where athlete_id = %L and lezione_id = %L', p, l3),
      '17. l''atleta stacca la sua riga dalla lezione (il coach personal leggerebbe il workout)');
    perform pg_temp.deve_fallire(format('update public.athlete_workouts set workout_lezione = %L where athlete_id = %L and lezione_id = %L', w2, p, l3),
      '17. l''atleta cambia il workout della sua lezione');
    perform pg_temp.deve_fallire(format('insert into public.athlete_workouts (athlete_id, workout_id, workout_lezione, status) values (%L, %L, %L, ''pending'')', p, seg, w3),
      '17. l''atleta si copia il workout di una lezione dietro un segnaposto');
    perform pg_temp.deve_fallire(format('insert into public.athlete_workouts (athlete_id, workout_id, status) values (%L, %L, ''pending'')', p, w3),
      '17. l''atleta si copia il workout di una lezione come allenamento suo');
    perform pg_temp.come(k, pg_temp.mail(k));
    perform pg_temp.deve_fallire(format('update public.athlete_workouts set status = ''completed'' where athlete_id = %L and lezione_id = %L', p, l3),
      '17. il coach personal modifica la riga di una lezione al centro');
    perform pg_temp.deve_fallire(format('delete from public.athlete_workouts where athlete_id = %L and lezione_id = %L', p, l3),
      '17. il coach personal cancella la riga di una lezione al centro');

    -- ── 18. «fatta» in anticipo non salva una lezione futura dalla pulizia ─
    perform pg_temp.come(p, pg_temp.mail(p));
    perform pg_temp.righe(format('update public.athlete_workouts set status = ''completed'' where athlete_id = %L and lezione_id = %L', p, l3));
    perform pg_temp.torna();
    update public.centro_membri set scadenza = oggi - 10 where centro_id = ce and utente_id = p;
    perform public.centro_pulizia_giornaliera();
    if exists (select 1 from public.athlete_workouts where athlete_id = p and lezione_id = l3) then
      raise exception 'FALLITO: 18. una lezione futura segnata fatta resta a chi è sospeso (col suo contenuto)';
    end if;
    update public.centro_membri set scadenza = null where centro_id = ce and utente_id = p;

    -- ── 19. un workout personal assegnato a una lezione si COPIA ─────────
    perform pg_temp.come(c, pg_temp.mail(c));
    insert into public.workouts (title, date, sections) values ('Verifica personal', oggi, '{"category":"Hyrox"}') returning id into wp;
    perform public.centro_assegna(array[l5], wp);
    perform pg_temp.torna();
    select workout_id into copia from public.centro_lezioni where id = l5;
    if copia = wp or copia is null then
      raise exception 'FALLITO: 19. la lezione punta al workout personal invece che a una copia';
    end if;
    if (select centro_id from public.workouts where id = wp) is not null then
      raise exception 'FALLITO: 19. il workout personal è diventato del centro';
    end if;
    if (select centro_id from public.workouts where id = copia) is distinct from ce
       or (select title from public.workouts where id = copia) <> 'Verifica personal' then
      raise exception 'FALLITO: 19. la copia non è del centro o ha perso il titolo';
    end if;
    -- Il workout del centro non cambia autore, e non si attacca a un centro altrui.
    perform pg_temp.come(t, pg_temp.mail(t));
    insert into public.workouts (title, date, sections, centro_id) values ('Verifica del titolare', oggi, '{}', ce) returning id into wt;
    perform pg_temp.come(c, pg_temp.mail(c));
    if pg_temp.righe(format('update public.workouts set title = ''Cambiato'' where id = %L', wt)) <> 1 then
      raise exception 'FALLITO: 19. un coach del centro non modifica un workout del centro';
    end if;
    perform pg_temp.deve_fallire(format('update public.workouts set creato_da = %L where id = %L', c, wt),
      '19. un coach del centro si prende un workout del titolare');
    perform pg_temp.come(k, pg_temp.mail(k));
    perform pg_temp.deve_fallire(format('insert into public.workouts (title, date, sections, centro_id) values (''Intruso'', current_date, ''{}'', %L)', ce),
      '19. un coach esterno attacca un workout a un centro');

    -- Il segnaposto non lo cambia né lo cancella nessun coach del centro
    -- (cancellarlo porterebbe via le righe di tutti).
    perform pg_temp.come(t, pg_temp.mail(t));
    if pg_temp.righe(format('update public.workouts set title = ''X'' where id = %L', seg)) <> 0
       or pg_temp.righe(format('delete from public.workouts where id = %L', seg)) <> 0 then
      raise exception 'FALLITO: 19. il titolare cambia o cancella il segnaposto';
    end if;

    -- ── 20. il titolare non trasforma in coach l'atleta di un personal ───
    perform pg_temp.come(t, pg_temp.mail(t));
    perform pg_temp.deve_fallire(format('select public.centro_aggiungi_coach(%L, %L)', ce, pg_temp.mail(p)),
      '20. il titolare fa coach (staff) un atleta seguito da un coach personal');

    -- ── 21. le funzioni di servizio non si chiamano dall'app ────────────
    perform pg_temp.come(p, pg_temp.mail(p));
    perform pg_temp.deve_fallire('select public.centro_pulizia_giornaliera()', '21. un atleta lancia la pulizia notturna');
    perform pg_temp.deve_fallire('select public.centro_genera_lezioni()', '21. un atleta genera le lezioni');
    perform pg_temp.deve_fallire(format('select public.atleta_attivo(%L, %L)', ce, a2), '21. un atleta chiede lo stato dell''abbonamento di un altro');

    -- ── 23. i coach del centro con il nome: li legge solo il suo staff; l'email solo il titolare ──
    -- (centro_coach_2026-12-05.sql: finché non è applicata, il caso si salta
    -- con un avviso, così la verifica resta usabile in produzione)
    if to_regprocedure('public.centro_coach(uuid)') is null then
      raise notice 'SALTATO: 23. centro_coach non è applicata';
    else
    perform pg_temp.come(t, pg_temp.mail(t));
    if (select count(*) from public.centro_coach(ce)) <> 2 then
      raise exception 'FALLITO: 23. il titolare non vede sé e il suo coach';
    end if;
    if not exists (select 1 from public.centro_coach(ce) x where x.utente_id = c and x.ruolo = 'coach' and x.email = pg_temp.mail(c)) then
      raise exception 'FALLITO: 23. il coach del centro non ha ruolo o email';
    end if;
    perform pg_temp.come(c, pg_temp.mail(c));
    if (select count(*) from public.centro_coach(ce)) <> 2 then
      raise exception 'FALLITO: 23. un coach del centro non vede i colleghi';
    end if;
    if exists (select 1 from public.centro_coach(ce) x where x.email is not null) then
      raise exception 'FALLITO: 23. un coach (non titolare) vede le email dei colleghi';
    end if;
    perform pg_temp.come(t2, pg_temp.mail(t2));
    if (select count(*) from public.centro_coach(ce)) <> 0 then
      raise exception 'FALLITO: 23. il titolare di un altro centro vede i coach di questo';
    end if;
    perform pg_temp.come(p, pg_temp.mail(p));
    if (select count(*) from public.centro_coach(ce)) <> 0 then
      raise exception 'FALLITO: 23. un atleta vede i coach del centro (con l''email)';
    end if;
    perform pg_temp.torna();
    end if;

    -- ── 22. un titolare che cancella l'account non blocca la pulizia ────
    perform pg_temp.torna();
    begin
      delete from auth.users where id = t2;
    exception when others then
      raise exception 'FALLITO: 22. cancellare l''account di un titolare fallisce (%): il cron di mezzanotte si fermerebbe', sqlerrm;
    end;

    -- ── 24. fra athlete_workouts e workouts un collegamento solo ────────
    -- (centro_fk_2026-12-05.sql) Con due chiavi esterne PostgREST rifiuta
    -- ogni `workouts(...)` dentro le letture di athlete_workouts (PGRST201):
    -- l'app, anche quella sugli Store, smette di funzionare.
    if (select count(*) from pg_constraint
         where conrelid = 'public.athlete_workouts'::regclass and contype = 'f'
           and confrelid = 'public.workouts'::regclass) <> 1 then
      raise exception 'FALLITO: 24. athlete_workouts ha più di una chiave esterna verso workouts (PGRST201 nell''app)';
    end if;
    perform pg_temp.torna();
    declare
      wl uuid := (select workout_lezione from public.athlete_workouts where workout_lezione is not null limit 1);
    begin
      if wl is null then
        raise exception 'FALLITO: 24. nessuna riga con workout_lezione da provare';
      end if;
      update public.centro_lezioni set workout_id = null where workout_id = wl;
      delete from public.workouts where id = wl;
      if exists (select 1 from public.athlete_workouts where workout_lezione = wl) then
        raise exception 'FALLITO: 24. cancellato il workout, workout_lezione punta ancora a lui';
      end if;
    end;

    -- ── 16. la pulizia notturna è in calendario, l'interruttore è spento ─
    if not exists (select 1 from cron.job where jobname = 'centro-lezioni') then
      raise exception 'FALLITO: 16. manca il cron centro-lezioni';
    end if;
    -- Fino all'11/12/2026 voleva l'interruttore `spenta`: ma acceso per gli
    -- admin (per provare il box) è uno stato voluto, e la verifica si fermava
    -- qui senza arrivare ai casi 25–32. Ora basta che la riga ci sia.
    if (select stato from public.funzioni_app where nome = 'centro') is null then
      raise exception 'FALLITO: 16. manca la riga centro in funzioni_app';
    end if;
    raise notice '16. interruttore centro: %', (select stato from public.funzioni_app where nome = 'centro');

    -- ═══ 25–32: lezioni singole, chiusure, avvio guidato (centro_orario_2026-12-11.sql) ═══
    -- Lo stato a questo punto: A1 non è più nel centro (caso 11), P sì e
    -- attivo; la classe CL ha una lezione al giorno alle 23:59 da oggi a oggi+28
    -- (quella di oggi+4 annullata a mano, caso 13).
    perform pg_temp.torna();
    if to_regprocedure('public.centro_lezione_singola(uuid, date, time, text, smallint, smallint)') is null
       or to_regprocedure('public.centro_avvio_fatto(uuid)') is null
       or to_regclass('public.centro_chiusure') is null then
      raise exception 'FALLITO: 25. centro_orario_2026-12-11.sql non è applicata (mancano centro_lezione_singola, centro_avvio_fatto o centro_chiusure)';
    end if;
    -- Il tempo reale (solo dove la pubblicazione c'è: su Supabase sì, in locale no).
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and (select count(*) from pg_publication_tables
             where pubname = 'supabase_realtime' and schemaname = 'public'
               and tablename in ('centro_lezioni', 'centro_chiusure')) <> 2 then
      raise exception 'FALLITO: 25. centro_lezioni e centro_chiusure non sono nel tempo reale (supabase_realtime)';
    end if;

    declare
      ls uuid;    -- la lezione singola
      ks uuid;    -- la sua classe
      kn uuid;    -- una classe nuova, creata dopo una chiusura
      kal uuid;   -- una classe dell'altro centro
      lo uuid;    -- la lezione di oggi, già cominciata
      l6 uuid;    -- la lezione di oggi+6, annullata a mano
      ch1 uuid; cht uuid; ch uuid; chc uuid; chb uuid;  -- chiusure
      ky uuid;    -- una classe creata con la classe CL chiusa
      lsc uuid;   -- una lezione singola in un giorno chiuso
    begin
      -- ── 25. la lezione singola: una classe senza giorni, che il generatore non tocca ──
      perform pg_temp.come(t, pg_temp.mail(t));
      ls := public.centro_lezione_singola(ce, oggi + 3, '10:00'::time, 'Open', 60::smallint, 10::smallint);
      perform pg_temp.torna();
      select lz.classe_id into ks from public.centro_lezioni lz
       where lz.id = ls and lz.centro_id = ce and lz.data = oggi + 3 and lz.ora = '10:00'
         and lz.durata_min = 60 and lz.posti = 10 and not lz.annullata;
      if ks is null then
        raise exception 'FALLITO: 25. la lezione singola non c''è, o non ha data, ora, durata e posti chiesti';
      end if;
      if not exists (select 1 from public.centro_classi kz
                      where kz.id = ks and kz.centro_id = ce and kz.singola
                        and cardinality(kz.giorni) = 0 and kz.nome = 'Open') then
        raise exception 'FALLITO: 25. la classe della lezione singola non è «singola» e senza giorni';
      end if;
      perform public.centro_genera_lezioni();
      if not exists (select 1 from public.centro_lezioni lz where lz.id = ls)
         or (select count(*) from public.centro_lezioni lz where lz.classe_id = ks) <> 1 then
        raise exception 'FALLITO: 25. dopo centro_genera_lezioni la lezione singola è sparita, o la sua classe ne ha generate altre';
      end if;
      -- Il vincolo sui giorni: una classe fissa ne vuole da 1 a 7, una singola nessuno.
      perform pg_temp.come(c, pg_temp.mail(c));
      perform pg_temp.deve_fallire_con(format('insert into public.centro_classi (centro_id, nome, giorni, ora, durata_min, posti) values (%L, ''Vuota'', ''{}'', ''09:00'', 60, 5)', ce),
        'centro_classi_giorni_check', '25. una classe fissa senza giorni');
      perform pg_temp.deve_fallire_con(format('insert into public.centro_classi (centro_id, nome, giorni, ora, durata_min, posti, singola) values (%L, ''Mista'', ''{1}'', ''09:00'', 60, 5, true)', ce),
        'centro_classi_giorni_check', '25. una classe singola con dei giorni');

      -- ── 26. la lezione singola la crea solo lo staff, e mai nel passato ──
      perform pg_temp.come(a1, pg_temp.mail(a1));
      perform pg_temp.deve_fallire_con(format('select public.centro_lezione_singola(%L, %L, ''10:00'', ''Abusiva'', 60::smallint, 10::smallint)', ce, oggi + 3),
        'non autorizzato', '26. un ex atleta del centro crea una lezione singola');
      perform pg_temp.come(p, pg_temp.mail(p));
      perform pg_temp.deve_fallire_con(format('select public.centro_lezione_singola(%L, %L, ''10:00'', ''Abusiva'', 60::smallint, 10::smallint)', ce, oggi + 3),
        'non autorizzato', '26. un atleta attivo del centro crea una lezione singola');
      perform pg_temp.come(t, pg_temp.mail(t));
      perform pg_temp.deve_fallire_con(format('select public.centro_lezione_singola(%L, %L, ''10:00'', ''Ieri'', 60::smallint, 10::smallint)', ce, oggi - 1),
        'lezione passata', '26. una lezione singola ieri');
      perform pg_temp.deve_fallire_con(format('select public.centro_lezione_singola(%L, %L, ''00:00'', ''Stanotte'', 60::smallint, 10::smallint)', ce, oggi),
        'lezione passata', '26. una lezione singola oggi a un''ora già passata');

      -- ── 27. chiudere un giorno annulla le sue lezioni, non quelle già cominciate ──
      perform pg_temp.come(t, pg_temp.mail(t));
      insert into public.centro_chiusure (centro_id, data, nota) values (ce, oggi + 5, 'Ponte')
      returning id into ch1;
      perform pg_temp.torna();
      if not exists (select 1 from public.centro_lezioni lz where lz.centro_id = ce and lz.data = oggi + 5) then
        raise exception 'FALLITO: 27. preparazione: nessuna lezione a oggi+5';
      end if;
      if exists (select 1 from public.centro_lezioni lz
                  where lz.centro_id = ce and lz.data = oggi + 5
                    and (not lz.annullata or lz.chiusura_id is distinct from ch1)) then
        raise exception 'FALLITO: 27. la chiusura del box non ha annullato (con la sua chiusura_id) tutte le lezioni del giorno';
      end if;
      -- La lezione di oggi, spostata a mezzanotte: è già cominciata.
      select lz.id into lo from public.centro_lezioni lz where lz.classe_id = cl and lz.data = oggi;
      update public.centro_lezioni set ora = '00:00', spostata = true where id = lo;
      perform pg_temp.come(t, pg_temp.mail(t));
      insert into public.centro_chiusure (centro_id, data) values (ce, oggi) returning id into cht;
      perform pg_temp.torna();
      if exists (select 1 from public.centro_lezioni lz where lz.id = lo and (lz.annullata or lz.chiusura_id is not null)) then
        raise exception 'FALLITO: 27. la chiusura di oggi ha annullato una lezione già cominciata';
      end if;
      -- Una classe nuova non genera lezioni nei giorni chiusi.
      perform pg_temp.come(c, pg_temp.mail(c));
      insert into public.centro_classi (centro_id, nome, giorni, ora, durata_min, posti)
      values (ce, 'Nuova', array[1,2,3,4,5,6,7]::smallint[], '18:00', 60, 5)
      returning id into kn;
      perform pg_temp.torna();
      if exists (select 1 from public.centro_lezioni lz where lz.classe_id = kn and lz.data = oggi + 5) then
        raise exception 'FALLITO: 27. una classe creata dopo la chiusura ha una lezione nel giorno chiuso';
      end if;
      if not exists (select 1 from public.centro_lezioni lz where lz.classe_id = kn and lz.data = oggi + 6) then
        raise exception 'FALLITO: 27. preparazione: la classe nuova non ha lezioni nei giorni aperti';
      end if;

      -- ── 28. annullata a mano: chiudere e riaprire il giorno non la riattiva ──
      select lz.id into l6 from public.centro_lezioni lz where lz.classe_id = cl and lz.data = oggi + 6;
      perform pg_temp.come(c, pg_temp.mail(c));
      if pg_temp.righe(format('update public.centro_lezioni set annullata = true where id = %L', l6)) <> 1 then
        raise exception 'FALLITO: 28. preparazione: il coach non annulla la lezione di oggi+6';
      end if;
      perform pg_temp.come(t, pg_temp.mail(t));
      insert into public.centro_chiusure (centro_id, data) values (ce, oggi + 6) returning id into ch;
      perform pg_temp.torna();
      if (select lz.chiusura_id from public.centro_lezioni lz where lz.id = l6) is not null then
        raise exception 'FALLITO: 28. la chiusura si è presa una lezione già annullata a mano';
      end if;
      if not exists (select 1 from public.centro_lezioni lz
                      where lz.classe_id = kn and lz.data = oggi + 6 and lz.annullata and lz.chiusura_id = ch) then
        raise exception 'FALLITO: 28. preparazione: la chiusura di oggi+6 non ha annullato la lezione della classe nuova';
      end if;
      perform pg_temp.come(t, pg_temp.mail(t));
      if pg_temp.righe(format('delete from public.centro_chiusure where id = %L', ch)) <> 1 then
        raise exception 'FALLITO: 28. il titolare non riapre il giorno';
      end if;
      perform pg_temp.torna();
      if not exists (select 1 from public.centro_lezioni lz where lz.id = l6 and lz.annullata and lz.chiusura_id is null) then
        raise exception 'FALLITO: 28. riaperto il giorno, la lezione annullata a mano è tornata attiva';
      end if;
      if not exists (select 1 from public.centro_lezioni lz
                      where lz.classe_id = kn and lz.data = oggi + 6 and not lz.annullata and lz.chiusura_id is null) then
        raise exception 'FALLITO: 28. riaperto il giorno, la lezione annullata dalla chiusura non è tornata attiva';
      end if;
      -- Oggi era chiuso quando è nata la classe nuova: riaperto, la sua lezione
      -- nasce subito (non al cron della notte).
      perform pg_temp.come(t, pg_temp.mail(t));
      perform pg_temp.righe(format('delete from public.centro_chiusure where id = %L', cht));
      perform pg_temp.torna();
      if not exists (select 1 from public.centro_lezioni lz where lz.classe_id = kn and lz.data = oggi and not lz.annullata) then
        raise exception 'FALLITO: 28. riaperto un giorno chiuso prima che la classe nascesse, la sua lezione non c''è';
      end if;

      -- ── 29. due chiusure sullo stesso giorno: riaprirne una passa all'altra ──
      perform pg_temp.come(c, pg_temp.mail(c));   -- anche un coach del centro chiude
      insert into public.centro_chiusure (centro_id, data, classe_id) values (ce, oggi + 7, cl) returning id into chc;
      -- La chiusura di CL non ferma le altre classi: una classe nata ora ha la
      -- sua lezione di oggi+7, attiva.
      perform pg_temp.come(c, pg_temp.mail(c));
      insert into public.centro_classi (centro_id, nome, giorni, ora, durata_min, posti)
      values (ce, 'Altra', array[1,2,3,4,5,6,7]::smallint[], '07:00', 60, 5)
      returning id into ky;
      perform pg_temp.torna();
      if not exists (select 1 from public.centro_lezioni lz
                      where lz.classe_id = ky and lz.data = oggi + 7 and not lz.annullata and lz.chiusura_id is null) then
        raise exception 'FALLITO: 29. la chiusura di una classe ha fermato la lezione di un''altra classe nello stesso giorno';
      end if;
      perform pg_temp.come(t, pg_temp.mail(t));
      insert into public.centro_chiusure (centro_id, data) values (ce, oggi + 7) returning id into chb;
      perform pg_temp.deve_fallire_con(format('insert into public.centro_chiusure (centro_id, data) values (%L, %L)', ce, oggi + 7),
        'unique', '29. due chiusure uguali dello stesso giorno');
      perform pg_temp.torna();
      if not exists (select 1 from public.centro_lezioni lz where lz.classe_id = cl and lz.data = oggi + 7 and lz.annullata and lz.chiusura_id = chc)
         or not exists (select 1 from public.centro_lezioni lz where lz.classe_id = kn and lz.data = oggi + 7 and lz.annullata and lz.chiusura_id = chb) then
        raise exception 'FALLITO: 29. preparazione: le due chiusure non hanno annullato ciascuna le sue lezioni';
      end if;
      perform pg_temp.come(t, pg_temp.mail(t));
      perform pg_temp.righe(format('delete from public.centro_chiusure where id = %L', chc));
      perform pg_temp.torna();
      if not exists (select 1 from public.centro_lezioni lz where lz.classe_id = cl and lz.data = oggi + 7 and lz.annullata and lz.chiusura_id = chb) then
        raise exception 'FALLITO: 29. tolta la chiusura della classe, la lezione non è passata alla chiusura del box (che la copre ancora)';
      end if;
      perform pg_temp.come(t, pg_temp.mail(t));
      perform pg_temp.righe(format('delete from public.centro_chiusure where id = %L', chb));
      perform pg_temp.torna();
      if exists (select 1 from public.centro_lezioni lz
                  where lz.centro_id = ce and lz.data = oggi + 7 and (lz.annullata or lz.chiusura_id is not null)) then
        raise exception 'FALLITO: 29. tolte tutte e due le chiusure, le lezioni del giorno non sono tornate attive';
      end if;
      -- La chiusura di una classe ferma la classe stessa anche quando si rigenera:
      -- KN chiusa a oggi+10, la sua lezione di quel giorno tolta (non ha
      -- prenotati), poi la classe cambia (il trigger rigenera): non rinasce.
      perform pg_temp.come(t, pg_temp.mail(t));
      insert into public.centro_chiusure (centro_id, data, classe_id) values (ce, oggi + 10, kn);
      perform pg_temp.torna();
      delete from public.centro_lezioni lz where lz.classe_id = kn and lz.data = oggi + 10;
      perform pg_temp.come(c, pg_temp.mail(c));
      if pg_temp.righe(format('update public.centro_classi set posti = 6 where id = %L', kn)) <> 1 then
        raise exception 'FALLITO: 29. preparazione: il coach non cambia la classe';
      end if;
      perform pg_temp.torna();
      if exists (select 1 from public.centro_lezioni lz where lz.classe_id = kn and lz.data = oggi + 10) then
        raise exception 'FALLITO: 29. rigenerata la classe, è rinata la lezione del giorno in cui la classe è chiusa';
      end if;
      if not exists (select 1 from public.centro_lezioni lz where lz.classe_id = kn and lz.data = oggi + 11 and lz.posti = 6) then
        raise exception 'FALLITO: 29. preparazione: rigenerata, la classe non segue i posti nuovi negli altri giorni';
      end if;
      if not exists (select 1 from public.centro_lezioni lz where lz.classe_id = cl and lz.data = oggi + 10 and not lz.annullata) then
        raise exception 'FALLITO: 29. la chiusura di KN ha toccato la lezione di CL dello stesso giorno';
      end if;
      -- Una lezione singola in un giorno chiuso nasce attiva: chi la aggiunge a
      -- mano la vuole (scelta del costruttore). Oggi+5 è chiuso per tutto il box.
      perform pg_temp.come(t, pg_temp.mail(t));
      lsc := public.centro_lezione_singola(ce, oggi + 5, '11:00'::time, 'Recupero', 45::smallint, 6::smallint);
      perform pg_temp.torna();
      if not exists (select 1 from public.centro_lezioni lz
                      where lz.id = lsc and lz.data = oggi + 5 and not lz.annullata and lz.chiusura_id is null) then
        raise exception 'FALLITO: 29. una lezione singola aggiunta in un giorno chiuso non è nata attiva';
      end if;

      -- ── 30. le chiusure: solo lo staff, mai nel passato, mai di un altro centro ──
      insert into public.centro_classi (centro_id, nome, giorni, ora, durata_min, posti)
      values (ce2, 'Altrove', array[1]::smallint[], '09:00', 60, 5) returning id into kal;
      perform pg_temp.come(c, pg_temp.mail(c));
      if pg_temp.conta(format('select 1 from public.centro_chiusure where centro_id = %L', ce)) < 1 then
        raise exception 'FALLITO: 30. il coach del centro non legge le chiusure';
      end if;
      perform pg_temp.come(a1, pg_temp.mail(a1));
      if pg_temp.conta(format('select 1 from public.centro_chiusure where centro_id = %L', ce)) <> 0 then
        raise exception 'FALLITO: 30. un ex atleta legge le chiusure del centro';
      end if;
      perform pg_temp.deve_fallire_con(format('insert into public.centro_chiusure (centro_id, data) values (%L, %L)', ce, oggi + 9),
        'row-level security', '30. un ex atleta chiude un giorno');
      perform pg_temp.come(p, pg_temp.mail(p));
      if pg_temp.conta(format('select 1 from public.centro_chiusure where centro_id = %L', ce)) <> 0 then
        raise exception 'FALLITO: 30. un atleta attivo legge le chiusure del centro';
      end if;
      perform pg_temp.deve_fallire_con(format('insert into public.centro_chiusure (centro_id, data) values (%L, %L)', ce, oggi + 9),
        'row-level security', '30. un atleta attivo chiude un giorno');
      if pg_temp.righe(format('delete from public.centro_chiusure where centro_id = %L', ce)) <> 0 then
        raise exception 'FALLITO: 30. un atleta riapre i giorni chiusi';
      end if;
      perform pg_temp.come(t, pg_temp.mail(t));
      perform pg_temp.deve_fallire_con(format('insert into public.centro_chiusure (centro_id, data) values (%L, %L)', ce, oggi - 1),
        'row-level security', '30. una chiusura nel passato');
      perform pg_temp.deve_fallire_con(format('insert into public.centro_chiusure (centro_id, data, classe_id) values (%L, %L, %L)', ce, oggi + 9, kal),
        'row-level security', '30. una chiusura del centro su una classe di un altro centro');
      perform pg_temp.deve_fallire_con(format('insert into public.centro_chiusure (centro_id, data, creato_da) values (%L, %L, %L)', ce, oggi + 9, c),
        'row-level security', '30. una chiusura firmata a nome di un altro');
      perform pg_temp.deve_fallire_con(format('insert into public.centro_chiusure (centro_id, data, nota) values (%L, %L, %L)', ce, oggi + 9, repeat('x', 121)),
        'centro_chiusure_nota_check', '30. una nota di più di 120 caratteri');
      perform pg_temp.deve_fallire_con(format('update public.centro_chiusure set data = %L where id = %L', oggi + 10, ch1),
        'permission denied', '30. una chiusura si modifica (si toglie e si rifà)');
      -- Un centro con chiusure si cancella senza intoppi (cascade + trigger).
      perform pg_temp.torna();
      -- (creato_da esplicito: da qui, fuori da un utente, auth.uid() non c'è)
      insert into public.centro_chiusure (centro_id, data, classe_id, creato_da) values (ce2, oggi + 1, kal, t);
      insert into public.centro_chiusure (centro_id, data, creato_da) values (ce2, oggi + 2, t);
      begin
        delete from public.centri where id = ce2;
      exception when others then
        raise exception 'FALLITO: 30. cancellare un centro con delle chiusure fallisce (%)', sqlerrm;
      end;

      -- ── 31. l'avvio guidato fatto: lo segna solo il titolare ──
      if (select avvio_guidato_fatto from public.centri where id = ce) then
        raise exception 'FALLITO: 31. un centro nuovo ha già l''avvio guidato fatto';
      end if;
      perform pg_temp.come(c, pg_temp.mail(c));
      perform pg_temp.deve_fallire_con(format('select public.centro_avvio_fatto(%L)', ce),
        'non autorizzato', '31. un coach (non titolare) segna l''avvio guidato');
      perform pg_temp.come(p, pg_temp.mail(p));
      perform pg_temp.deve_fallire_con(format('select public.centro_avvio_fatto(%L)', ce),
        'non autorizzato', '31. un atleta segna l''avvio guidato');
      perform pg_temp.come(t, pg_temp.mail(t));
      perform public.centro_avvio_fatto(ce);
      perform pg_temp.torna();
      if not (select avvio_guidato_fatto from public.centri where id = ce) then
        raise exception 'FALLITO: 31. il titolare non segna l''avvio guidato fatto';
      end if;

      -- ── 32. ripristinata a mano, la lezione chiusa perde la sua chiusura ──
      if (select lz.chiusura_id from public.centro_lezioni lz where lz.id = l5) is distinct from ch1 then
        raise exception 'FALLITO: 32. preparazione: la lezione di oggi+5 non porta la chiusura';
      end if;
      perform pg_temp.come(c, pg_temp.mail(c));
      perform pg_temp.deve_fallire_con(format('update public.centro_lezioni set chiusura_id = null where id = %L', l5),
        'permission denied', '32. il client scrive chiusura_id');
      if pg_temp.righe(format('update public.centro_lezioni set annullata = false where id = %L', l5)) <> 1 then
        raise exception 'FALLITO: 32. il coach non ripristina la lezione chiusa';
      end if;
      perform pg_temp.torna();
      if not exists (select 1 from public.centro_lezioni lz where lz.id = l5 and not lz.annullata and lz.chiusura_id is null) then
        raise exception 'FALLITO: 32. ripristinata a mano, la lezione tiene la chiusura_id (l''atleta non la vedrebbe)';
      end if;
    end;

    raise exception 'SENTINELLA';
  exception when others then
    if sqlerrm <> 'SENTINELLA' then raise; end if;
  end;

  raise notice 'TUTTI I CONTROLLI DEL CENTRO SONO PASSATI';
end $$;
