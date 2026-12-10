-- ═══════════════════════════════════════════════════════════════════════════
-- Registrazione aperta: atleta, coach o centro (09/12/2026)
-- Spec:  docs/superpowers/specs/2026-12-09-registrazione-aperta-design.md (§1)
-- Piano: docs/superpowers/plans/2026-12-09-registrazione-aperta.md (Task 1)
--
-- ⛔ NON APPLICATA. Serve il sì ESPLICITO del committente (CLAUDE.md §0, regola
-- 0-bis). Si applica A MANO dal SQL editor, controllando prima che l'URL sia
-- quello di produzione (riyqtcssllupakjtoehj), dopo il backup.
-- Provata in locale con tools/prova-registrazione/prova.sh.
--
-- L'ordine, tutto nella stessa seduta (docs/memoria/accesso.md, «Registrazione aperta»):
--   1. tools/conta-atleti-liberi.sql (sola lettura): quanti atleti di oggi
--      sono «liberi» (lo staff è escluso). Gli admin li vedono come oggi
--      (decisione del 10/12/2026), ma le LORO notifiche (workout completato,
--      nota…) non andranno più agli admin. Se non sono zero, lo si dice al
--      committente prima di applicare. (Con niente_ripiego_admin non avvisano
--      gli admin, senza coach, nemmeno lo staff non admin e i membri dei centri
--      di un titolare non admin: I-a, 10/12/2026);
--   2. le letture della sezione 0, a occhio;
--   3. questa migrazione (una transazione: o passa tutto, o niente);
--   4. tools/verifica-registrazione.sql → «TUTTI I CONTROLLI DELLA
--      REGISTRAZIONE SONO PASSATI»; poi tools/verifica-centro.sql.
--
-- ADDITIVA:
--  · staff.abilitato_il — vuota = coach NON abilitato all'IA. `default now()`
--    apposta: le righe di oggi e quelle che un admin aggiunge (anche dalle app
--    vecchie, coachAtleti.js) nascono abilitate. Solo iscrivimi_staff scrive null.
--  · e_abilitato(), utente_registrato() — per le policy e le Edge Function.
--  · atleta_libero() — solo per send-reminders (service_role): le notifiche di
--    un atleta libero non vanno agli admin. Nessuna policy la usa.
--  · niente_ripiego_admin() — solo per send-reminders (service_role): oltre al
--    libero, niente ripiego sugli admin per lo staff non admin e per i membri
--    dei centri di un titolare non admin (I-a, 10/12/2026). Nessuna policy la usa.
--  · iscrivimi_staff() — chi si iscrive da solo come coach o centro. Lei e
--    collega_coach() rifiutano (42501, «registrazione chiusa») finché
--    funzioni_app.registrazione_aperta non è `tutti`: l'interruttore è un cancello del server.
--  · codice_invito_coach(), collega_coach() — un atleta GIÀ iscritto si collega
--    a un coach col codice. ⚠️ Nomi nuovi, non un parametro in più su
--    riscatta_codice_invito: un secondo overload farebbe rifiutare a PostgREST
--    (PGRST203) la chiamata delle app vecchie. riscatta_codice_invito e
--    codice_invito_valido NON si toccano, e questa migrazione non ne ha
--    bisogno: in produzione (09/12/2026) non ci sono, perché il tempo 1 di
--    codici_invito_2026-11-11.sql non è applicato. collega_coach e
--    codice_invito_coach leggono e scrivono invitation_codes da sé.
--  · abilita_coach() — l'interruttore «IA abilitata» di Impostazioni → Coach.
--  · centro_crea_interno() — il corpo di centro_crea (segnaposto compreso),
--    in comune con iscrivimi_staff. Non si chiama dal client.
--
-- ⚠️ NON ADDITIVA (ridefinisce cose che ci sono) — con l'iscrizione aperta
-- «essere in staff» non vuol più dire «persona di fiducia»:
--  · elenco_staff — drop + create: due colonne in più (abilitato_il,
--    iscritto_il). Le app vecchie ricevono due campi che ignorano.
--  · staff — il client non può più fare UPDATE (nessuna app lo fa: aggiunge e
--    toglie righe soltanto). abilitato_il si cambia SOLO con abilita_coach, che
--    esclude demo@fleofit.it (la policy «staff scrittura admin» non lo esclude).
--  · mio_atleta, vedo_workout, la policy «messaggi_coach lettura» — NON si
--    toccano più (decisione del committente, 10/12/2026: «l'admin può vedere
--    sempre tutto»). Gli admin vedono anche gli atleti liberi, e i liberi
--    leggono i messaggi «tutti» degli admin, come ogni atleta.
--  · athletes — «athletes proprio, del coach, admin»: un coach crea una riga
--    athletes solo con un id che NON è di un account (prima poteva prendersi la
--    scheda di chi non aveva finito l'iscrizione e diventarne il coach).
--  · pdf_coach — «pdf_coach lettura»: non più ogni membro dello staff, solo il
--    coach della riga, i suoi atleti, chi ha un suo workout e gli admin.
--  · scarpe_catalogo — «scarpe_catalogo staff» diventa tre policy: i modelli
--    base (di un admin, o senza autore) li cambiano solo gli admin; i modelli
--    custom chi li ha creati. Aggiungere un modello resta possibile.
--  · storage.objects — vocali (`voice-notes`) e foto del catalogo (`scarpe`):
--    si modificano e cancellano solo i PROPRI file (owner), gli admin tutti.
--    Le due policy globali «consenti update/delete a tutti» (multi_coach §7)
--    si restringono al bucket `athlete-photos`: lì restano com'erano. Caricare
--    non cambia. ⚠️ I bucket restano PUBBLICI (chi ha l'URL esatto ascolta il
--    vocale): renderli privati è un lavoro a parte.
--
-- Per tornare indietro: registrazione_aperta_2026-12-09_indietro.sql (in fondo
-- al file il perché). ⚠️ Prima di applicare, SALVARE la lettura pg_policies
-- della sezione 0: all'indietro serve per le policy globali di storage.objects.
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 0. Controlli (letture). Da guardare a occhio PRIMA di applicare. ───────
-- Le policy che ci sono OGGI sulle tabelle toccate. Attese:
--   athletes:          athletes proprio, del coach, admin
--   pdf_coach:         pdf_coach lettura · pdf_coach scrittura   (se la tabella c'è)
--   scarpe_catalogo:   scarpe_catalogo lettura · scarpe_catalogo staff
--   staff:             staff lettura · staff scrittura admin
--   storage.objects:   Solo i coach possono caricare/aggiornare/eliminare vocali ·
--                      scarpe foto lettura/insert/update/delete ·
--                      ⚠️ PRESUNTE (nome scritto in multi_coach §7, mai letto con pg_policies):
--                      «consenti update a tutti» e «consenti delete a tutti», per `public`, `true`;
--                      e le policy di lettura/caricamento di athlete-photos e dei vocali, quali siano.
-- Le policy permissive si sommano in OR: una policy di UPDATE/DELETE in più
-- su storage.objects che vale per ogni bucket, o che nomina voice-notes o
-- scarpe, RIAPRE quello che questa migrazione chiude. La sezione 8 lo
-- controlla e, se la trova, annulla tutto con un errore che la nomina.
-- ⚠️ SALVARE questo risultato (copia o export) PRIMA di applicare: lo usa
-- registrazione_aperta_2026-12-09_indietro.sql per le policy di storage.objects.
-- select schemaname, tablename, policyname, permissive, cmd, roles, qual, with_check
--   from pg_policies
--  where (schemaname = 'public' and tablename in ('athletes', 'pdf_coach', 'scarpe_catalogo', 'staff'))
--     or (schemaname = 'storage' and tablename = 'objects')
--  order by 1, 2, 3;
--
-- I bucket: attesi athlete-photos, voice-notes, scarpe.
-- select id, public from storage.buckets order by id;
--
-- storage.objects.owner è pieno sui vocali? (l'API di Storage lo scrive con
-- l'id di chi carica; se fosse vuoto, i coach non potrebbero più cancellare i
-- loro). Atteso: senza_owner = 0, o solo file vecchi.
-- select count(*) filter (where owner is null) as senza_owner, count(*) as tutti,
--        max(created_at) filter (where owner is null) as ultimo_senza_owner
--   from storage.objects where bucket_id = 'voice-notes';
--
-- Le funzioni del codice invito (tempo 1 di codici_invito_2026-11-11.sql):
-- oggi NON ci sono, e possono mancare. Questa migrazione non le crea né le
-- cambia: il numero di righe qui deve essere lo stesso prima e dopo.
-- select proname, pg_get_function_identity_arguments(oid), md5(prosrc) from pg_proc
--  where proname in ('riscatta_codice_invito', 'codice_invito_valido');
--
-- La funzione ridefinita qui, com'è oggi (deve essere quella di centro_demo_2026-12-09.sql):
-- select pg_get_functiondef('public.centro_crea(text, text)'::regprocedure);


begin;

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'staff' and column_name = 'abilitato_il') then
    raise exception 'staff.abilitato_il c''è già: la migrazione è già stata applicata';
  end if;
  if to_regclass('public.centri') is null or to_regclass('public.scarpe_catalogo') is null then
    raise exception 'mancano le tabelle del centro o delle scarpe: questa migrazione va dopo centro_2026-12-05.sql e scarpe_2026-11-02.sql';
  end if;
end $$;


-- ── 1. staff.abilitato_il ─────────────────────────────────────────────────
-- Le righe che ci sono prendono now(): tutti i coach e gli admin di oggi
-- restano abilitati. Nessuno di oggi perde l'IA.
alter table public.staff add column abilitato_il timestamptz default now();

-- Il client non cambia più una riga di staff (nessuna app lo fa: coachAtleti.js
-- inserisce e cancella). Così abilitato_il passa solo da abilita_coach, che
-- esclude il demo. Inserire e cancellare restano come oggi.
revoke update on public.staff from anon, authenticated;
grant update (email, ruolo, creato_at) on public.staff to authenticated;


-- ── 2. le funzioni che servono alle policy ───────────────────────────────
-- security definer + search_path vuoto, come multi_coach: leggono senza
-- passare dalla RLS e non si fidano dello schema di chi le chiama.

-- L'id è di un account? (auth.users non si legge da `authenticated`: per
-- questo la policy di athletes passa da qui invece che da una subquery.)
create or replace function public.utente_registrato(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = u)
$$;

-- Un atleta «libero»: ha un account e NESSUN legame — nessun coach, nessun
-- codice d'invito usato, nessun centro — e NON è dello staff. È chi si è
-- iscritto da solo come atleta con la 1.2.8. Gli admin lo VEDONO (10/12/2026:
-- «l'admin può vedere sempre tutto»); serve solo a send-reminders, perché le
-- sue notifiche (workout completato, nota…) non vadano agli admin: vedere non
-- è essere avvisati. Nessuna policy la usa.
-- ⚠️ Il criterio NON sta nei metadati dell'utente: quelli l'utente li riscrive.
-- ⚠️ Lo staff è escluso apposta: admin e coach hanno una scheda athletes e
-- nessun coach, e non sono atleti liberi.
create or replace function public.atleta_libero(p_atleta uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = p_atleta)
     and not exists (select 1 from public.coach_atleti where athlete_id = p_atleta)
     and not exists (select 1 from public.invitation_codes where used_by = p_atleta)
     and not exists (select 1 from public.centro_membri where utente_id = p_atleta)
     and not exists (select 1 from auth.users x
                     join public.staff s on s.email = lower(x.email)
                     where x.id = p_atleta)
$$;

-- La notifica «un atleta ha fatto qualcosa» di quest'atleta, se non ha un coach,
-- NON ripiega sugli admin? Decide di CHI è l'atleta, non chi chiama (ri-revisione
-- finale, I-a, 10/12/2026). Vero per:
--  · un atleta libero (sopra);
--  · uno dello staff che non è admin: l'allenamento di un coach (anche quello che
--    completa Garmin o Apple Watch, col token di servizio) non è affare degli admin;
--  · un membro di un centro il cui titolare non è admin: chi apre un centro da sé
--    e ci invita qualcuno farebbe arrivare a tutti gli admin push col testo
--    scelto dall'atleta. Basta UN centro così.
-- Il ripiego resta per gli atleti di prima (nessun legame, o un codice usato) e
-- per i membri dei centri di un admin. Solo send-reminders (service_role), in una
-- sola chiamata. Errore o funzione assente: send-reminders ripiega come prima.
create or replace function public.niente_ripiego_admin(p_atleta uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.atleta_libero(p_atleta)
      or exists (select 1 from auth.users x
                 join public.staff s on s.email = lower(x.email)
                 where x.id = p_atleta and s.ruolo <> 'admin')
      or exists (select 1 from public.centro_membri m
                 join public.centri c on c.id = m.centro_id
                 where m.utente_id = p_atleta
                   and not exists (select 1 from auth.users t
                                   join public.staff s on s.email = lower(t.email)
                                   where t.id = c.titolare_id and s.ruolo = 'admin'))
$$;


-- Chi chiama può usare l'IA? Gli admin sempre; un coach se un admin l'ha
-- abilitato (o se c'era già prima di oggi: default now()).
create or replace function public.e_abilitato() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff
                 where email = public.email_corrente()
                   and (ruolo = 'admin' or abilitato_il is not null))
$$;


-- ── 3. mio_atleta e vedo_workout: NON si toccano ──────────────────────────
-- Fino al 10/12/2026 qui il ramo dell'admin escludeva gli atleti liberi (e i
-- loro workout). Il committente ha deciso il contrario («l'admin può vedere
-- sempre tutto»): le due funzioni restano quelle di oggi (multi_coach_2026-10-15.sql,
-- centro_2026-12-05.sql, workout_tutti_hotmail_2026-10-26.sql). Il numero della
-- sezione resta, perché le altre sono citate per numero.


-- ── 4. il centro: un corpo solo per admin e iscrizione ────────────────────
-- Il corpo di centro_crea di oggi (centro_demo_2026-12-09.sql): centro,
-- segnaposto con la data (obbligatoria in produzione: trappola del
-- 05/12/2026), titolare. La riga staff la scrive chi chiama: l'admin la
-- vuole abilitata, l'iscrizione da soli no.
create or replace function public.centro_crea_interno(p_nome text, p_titolare uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  c uuid; s uuid;
begin
  insert into public.centri (nome, titolare_id) values (btrim(p_nome), p_titolare) returning id into c;
  -- Il segnaposto: senza autore e senza centro, così lo cambia solo un admin.
  insert into public.workouts (title, date, sections, coach_notes, creato_da)
  values ('Allenamento al ' || btrim(p_nome), public.oggi_roma(),
          '{"category": "Custom", "isAutonomous": true, "segnapostoCentro": true}'::jsonb,
          'Il workout di questa lezione si vede con l''app aggiornata.',
          null)
  returning id into s;
  update public.centri set segnaposto_id = s where id = c;
  insert into public.centro_membri (centro_id, utente_id, ruolo) values (c, p_titolare, 'titolare');
  return c;
end $$;

-- Un admin crea il centro e ne nomina il titolare (account già esistente).
-- Stesso controllo di oggi (anche il demo: centro_demo_2026-12-09.sql).
create or replace function public.centro_crea(p_nome text, p_email_titolare text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  u uuid; c uuid; e text := lower(btrim(coalesce(p_email_titolare, '')));
begin
  if not public.e_admin() then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select id into u from auth.users where lower(email) = e;
  if u is null then
    raise exception 'account non trovato' using errcode = 'P0002';
  end if;
  c := public.centro_crea_interno(p_nome, u);
  insert into public.staff (email, ruolo) values (e, 'coach') on conflict (email) do nothing;
  return c;
end $$;


-- ── 5. le funzioni che l'app chiama ───────────────────────────────────────

-- Iscrizione da soli come coach o centro. Idempotente: il doppio tocco
-- risponde `gia_staff` (con il centro di cui è titolare, se ce n'è uno).
-- Mai il demo; mai senza login.
create or replace function public.iscrivimi_staff(p_tipo text, p_nome_centro text default null)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  io uuid := auth.uid();
  e text := public.email_corrente();
  nome text := btrim(coalesce(p_nome_centro, ''));
  c uuid;
begin
  if io is null or e = '' or e = 'demo@fleofit.it' then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if p_tipo is null or p_tipo not in ('coach', 'centro') then
    raise exception 'tipo non valido' using errcode = '22023';
  end if;
  if p_tipo = 'centro' and char_length(nome) not between 1 and 60 then
    raise exception 'nome del centro non valido' using errcode = '22023';
  end if;
  -- Già dello staff: `gia_staff` PRIMA del cancello. Chi si è iscritto con
  -- l'interruttore acceso e ha perso la risposta riprova anche a interruttore
  -- spento, e deve sentirsi dire che è già coach, non «registrazione chiusa»
  -- (ri-revisione finale, M-c). Il cancello ferma solo le righe NUOVE.
  if exists (select 1 from public.staff s where s.email = e) then
    select m.centro_id into c from public.centro_membri m
     where m.utente_id = io and m.ruolo = 'titolare'
     order by m.creato_il desc limit 1;
    return jsonb_build_object('stato', 'gia_staff', 'centro_id', c);
  end if;
  -- L'interruttore vale ANCHE qui, non solo nell'app: spento, solo admin o riga
  -- assente, nessuno diventa staff da solo, nemmeno chiamando la funzione a mano
  -- (revisione finale, I1). È anche il freno d'emergenza. Il client riconosce il
  -- messaggio «registrazione chiusa» (src/lib/iscrizione.js).
  if coalesce((select f.stato from public.funzioni_app f where f.nome = 'registrazione_aperta'), 'spenta') <> 'tutti' then
    raise exception 'registrazione chiusa' using errcode = '42501';
  end if;

  insert into public.staff (email, ruolo, abilitato_il) values (e, 'coach', null)
  on conflict (email) do nothing;
  if not found then  -- due chiamate insieme: l'altra ha scritto per prima
    select m.centro_id into c from public.centro_membri m
     where m.utente_id = io and m.ruolo = 'titolare'
     order by m.creato_il desc limit 1;
    return jsonb_build_object('stato', 'gia_staff', 'centro_id', c);
  end if;

  if p_tipo = 'centro' then
    c := public.centro_crea_interno(nome, io);
  end if;
  return jsonb_build_object('stato', 'fatto', 'centro_id', c);
end $$;

-- Per la domanda «Vuoi farti seguire da …?». Valido = di uno dello staff, e
-- libero; oppure già usato da chi chiama, ma solo se quel coach lo segue
-- ancora (o se il profilo non c'è ancora). Un codice vecchio di un coach da cui
-- un admin l'ha spostato NON vale più: la stessa regola di collega_coach. Solo NOMI (dalla scheda athletes),
-- mai email: `coach` è null se il coach non ha un nome; fra gli `attuali` un
-- coach senza nome è «un coach». `gia_mio` = il coach del codice segue già chi chiama.
create or replace function public.codice_invito_coach(p_codice text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  io uuid := auth.uid();
  coach uuid;
  nome text;
  attuali text[];
begin
  if io is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select c.created_by into coach
    from public.invitation_codes c
    join auth.users u on u.id = c.created_by
    join public.staff s on s.email = lower(u.email)
   where c.code = p_codice
     and ((c.is_active = true and c.used_by is null)
          or (c.used_by = io
              and (exists (select 1 from public.coach_atleti ca
                           where ca.athlete_id = io and ca.coach_id = c.created_by)
                   or not exists (select 1 from public.athletes a where a.id = io))))
   limit 1;
  if coach is not null then
    select nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), '') into nome
      from public.athletes a where a.id = coach;
  end if;
  select coalesce(array_agg(coalesce(nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), ''),
                                     'un coach') order by ca.creato_at), '{}')
    into attuali
    from public.coach_atleti ca
    left join public.athletes a on a.id = ca.coach_id
   where ca.athlete_id = io;
  return jsonb_build_object(
    'valido', coach is not null,
    'coach', nome,
    'coach_id', coach,
    'attuali', to_jsonb(attuali),
    'gia_mio', coach is not null
               and exists (select 1 from public.coach_atleti where athlete_id = io and coach_id = coach),
    'sono_staff', public.e_staff());
end $$;

-- Un atleta GIÀ iscritto si collega al coach del codice. Segna il codice come
-- riscatta_codice_invito e crea la coppia in coach_atleti; con
-- p_sostituisci toglie prima gli altri coach («Passa a …»).
--   staff          — chi chiama è dello staff: niente, il codice resta libero;
--   non_valido     — codice inesistente, disattivato, usato da altri, o di chi
--                    non è staff: niente, il codice resta com'è;
--   gia_seguito    — un ALTRO codice di un coach che lo segue già: niente, il
--                    codice resta libero per qualcun altro;
--   senza_profilo  — manca la riga athletes: il codice resta segnato, e al
--                    profilo creato ci pensa il trigger athletes_assegna_coach;
--   collegato      — fatto. Anche la seconda volta con lo stesso codice, se
--                    quel coach lo segue ancora: allora non cambia niente
--                    (nemmeno con p_sostituisci).
-- Un codice GIÀ USATO da chi chiama, di un coach che non lo segue più (un
-- admin l'ha spostato da un altro, o l'atleta è passato a un altro), è
-- `non_valido`: un codice vecchio non riporta indietro un coach, né ne toglie
-- uno. Per tornare serve un codice nuovo.
create or replace function public.collega_coach(p_codice text, p_sostituisci boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  io uuid := auth.uid();
  coach uuid;
  mio boolean;
begin
  if io is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  -- Come in iscrivimi_staff: con l'interruttore non a `tutti` nessuno si collega
  -- a un coach da qui (revisione finale, I1). «registrazione chiusa», 42501.
  if coalesce((select f.stato from public.funzioni_app f where f.nome = 'registrazione_aperta'), 'spenta') <> 'tutti' then
    raise exception 'registrazione chiusa' using errcode = '42501';
  end if;
  if public.e_staff() then
    return jsonb_build_object('esito', 'staff', 'coach_id', null);
  end if;

  select c.created_by, c.used_by is not distinct from io into coach, mio
    from public.invitation_codes c
    join auth.users u on u.id = c.created_by
    join public.staff s on s.email = lower(u.email)
   where c.code = p_codice
     and ((c.is_active = true and c.used_by is null) or c.used_by = io)
   limit 1;
  if coach is null then
    return jsonb_build_object('esito', 'non_valido', 'coach_id', null);
  end if;

  if mio then
    if not exists (select 1 from public.athletes where id = io) then
      return jsonb_build_object('esito', 'senza_profilo', 'coach_id', coach);
    end if;
    if exists (select 1 from public.coach_atleti where athlete_id = io and coach_id = coach) then
      return jsonb_build_object('esito', 'collegato', 'coach_id', coach);
    end if;
    return jsonb_build_object('esito', 'non_valido', 'coach_id', null);
  end if;

  if exists (select 1 from public.coach_atleti where athlete_id = io and coach_id = coach) then
    return jsonb_build_object('esito', 'gia_seguito', 'coach_id', coach);
  end if;
  update public.invitation_codes
     set used_by = io,
         used_at = now(),
         is_active = false,
         used_by_email = auth.jwt() ->> 'email'
   where code = p_codice and used_by is null and is_active = true;
  if not found then   -- preso da un altro un attimo prima
    return jsonb_build_object('esito', 'non_valido', 'coach_id', null);
  end if;

  if not exists (select 1 from public.athletes where id = io) then
    return jsonb_build_object('esito', 'senza_profilo', 'coach_id', coach);
  end if;
  if coalesce(p_sostituisci, false) then
    delete from public.coach_atleti where athlete_id = io and coach_id <> coach;
  end if;
  insert into public.coach_atleti (athlete_id, coach_id) values (io, coach)
  on conflict (athlete_id, coach_id) do nothing;
  return jsonb_build_object('esito', 'collegato', 'coach_id', coach);
end $$;

-- L'interruttore «IA abilitata» di Impostazioni → Coach. Solo gli admin,
-- MENO il revisore Apple. Riabilitare non sposta la data della prima volta.
create or replace function public.abilita_coach(p_email text, p_abilitato boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.e_admin() or public.email_corrente() = 'demo@fleofit.it' then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if p_abilitato is null then
    raise exception 'p_abilitato nullo' using errcode = '22023';
  end if;
  update public.staff
     set abilitato_il = case when p_abilitato then coalesce(abilitato_il, now()) end
   where email = lower(btrim(coalesce(p_email, '')));
  if not found then
    raise exception 'non è nello staff' using errcode = 'P0002';
  end if;
end $$;

-- elenco_staff: due colonne in più. Cambia il tipo di ritorno, quindi drop +
-- create (create or replace lo rifiuterebbe). Le app vecchie leggono le
-- colonne di prima, che restano, nello stesso ordine.
drop function public.elenco_staff();
create function public.elenco_staff()
returns table(email text, ruolo text, user_id uuid, nome text,
              abilitato_il timestamptz, iscritto_il timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.email, s.ruolo, u.id,
         nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), ''),
         s.abilitato_il, s.creato_at
  from public.staff s
  left join auth.users u on lower(u.email) = s.email
  left join public.athletes a on a.id = u.id
  where public.e_admin()
  order by s.ruolo, s.email
$$;


-- ── 6. le policy ──────────────────────────────────────────────────────────

-- athletes: come oggi, ma un coach crea una riga solo con un id che non è di
-- un account (l'atleta creato a mano da Atleti, Athletes.jsx: nessun id passato).
drop policy "athletes proprio, del coach, admin" on public.athletes;
create policy "athletes proprio, del coach, admin" on public.athletes
  for all to authenticated
  using      (auth.uid() = id or public.mio_atleta(id))
  with check (auth.uid() = id or public.mio_atleta(id)
              or (public.e_staff() and not public.utente_registrato(id)));

-- messaggi_coach: la policy di lettura NON si tocca (10/12/2026): i messaggi
-- «tutti» degli admin arrivano anche agli atleti liberi, come a ogni atleta.

-- pdf_coach (se c'è: al 03/12/2026 era ancora «da applicare»). Senza
-- `e_staff()`: un coach qualunque non legge più il template di un altro.
-- pdf_coach_2026-11-11.sql ha la stessa policy dal 10/12/2026: applicarlo
-- DOPO questa migrazione non rimette più e_staff().
do $$
begin
  if to_regclass('public.pdf_coach') is not null then
    drop policy if exists "pdf_coach lettura" on public.pdf_coach;
    create policy "pdf_coach lettura" on public.pdf_coach
      as permissive for select to authenticated
      using (
        coach_id = auth.uid()
        or public.e_admin()
        or public.e_mio_coach(coach_id)
        or exists (select 1 from public.athlete_workouts aw
                   join public.workouts w on w.id = aw.workout_id
                   where aw.athlete_id = auth.uid() and w.creato_da = pdf_coach.coach_id)
      );
  end if;
end $$;

-- scarpe_catalogo: lo staff MENO il demo, come oggi; in più i modelli base
-- (di un admin, o senza autore: il seed) li toccano solo gli admin, i custom
-- chi li ha creati. Un coach aggiunge modelli solo a nome proprio.
drop policy "scarpe_catalogo staff" on public.scarpe_catalogo;
create policy "scarpe_catalogo creazione" on public.scarpe_catalogo
  as permissive for insert to authenticated
  with check (public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
              and (public.e_admin() or creato_da = auth.uid()));
create policy "scarpe_catalogo modifica" on public.scarpe_catalogo
  as permissive for update to authenticated
  using      (public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
              and (public.e_admin() or (creato_da = auth.uid() and not public.utente_admin(creato_da))))
  with check (public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
              and (public.e_admin() or (creato_da = auth.uid() and not public.utente_admin(creato_da))));
create policy "scarpe_catalogo cancellazione" on public.scarpe_catalogo
  as permissive for delete to authenticated
  using (public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
         and (public.e_admin() or (creato_da = auth.uid() and not public.utente_admin(creato_da))));

-- storage: le foto del catalogo, come oggi più «solo le proprie, o un admin».
drop policy if exists "scarpe foto update" on storage.objects;
drop policy if exists "scarpe foto delete" on storage.objects;
create policy "scarpe foto update" on storage.objects
  for update to authenticated
  using      (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
              and (owner = auth.uid() or public.e_admin()))
  with check (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
              and (owner = auth.uid() or public.e_admin()));
create policy "scarpe foto delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it'
         and (owner = auth.uid() or public.e_admin()));

-- storage: i vocali. Ognuno modifica e cancella i suoi, gli admin tutti.
-- (L'app li «cancella» col marcatore #deleted= sulla riga, non dal file; l'unico
-- remove() è il walkie-talkie di Home.jsx, sul file che il coach ha appena caricato.)
drop policy if exists "Solo i coach possono aggiornare i vocali" on storage.objects;
drop policy if exists "Solo i coach possono eliminare i vocali" on storage.objects;
create policy "vocali modifica: proprietario o admin" on storage.objects
  for update to authenticated
  using      (bucket_id = 'voice-notes' and (owner = auth.uid() or public.e_admin()))
  with check (bucket_id = 'voice-notes' and (owner = auth.uid() or public.e_admin()));
create policy "vocali cancellazione: proprietario o admin" on storage.objects
  for delete to authenticated
  using (bucket_id = 'voice-notes' and (owner = auth.uid() or public.e_admin()));

-- storage: le due policy globali (multi_coach §7) restano, con la loro
-- condizione e i loro ruoli, ma solo su athlete-photos: lì nulla cambia, e
-- smettono di riaprire vocali e foto del catalogo. Se non ci sono (o hanno
-- un altro nome), qui non si crea niente: la sezione 8 trova le altre.
do $$
declare
  p record;
  ruoli text;
begin
  for p in select policyname, cmd, roles, qual, with_check
             from pg_policies
            where schemaname = 'storage' and tablename = 'objects' and permissive = 'PERMISSIVE'
              and policyname in ('consenti update a tutti', 'consenti delete a tutti')
  loop
    select string_agg(case when r = 'public' then 'public' else quote_ident(r) end, ', ')
      into ruoli from unnest(p.roles) r;
    execute format('drop policy %I on storage.objects', p.policyname);
    execute format('create policy %I on storage.objects as permissive for %s to %s using ((%s) and bucket_id = %L)%s',
                   p.policyname, p.cmd, ruoli, coalesce(p.qual, 'true'), 'athlete-photos',
                   case when p.with_check is not null
                        then format(' with check ((%s) and bucket_id = %L)', p.with_check, 'athlete-photos')
                        else '' end);
  end loop;
end $$;


-- ── 7. i permessi sulle funzioni ──────────────────────────────────────────
-- Il grant di default è a PUBLIC e, su Supabase, anche diretto ad anon e
-- authenticated: si toglie e si dà solo a chi serve.
revoke execute on function
  public.utente_registrato(uuid), public.atleta_libero(uuid), public.niente_ripiego_admin(uuid),
  public.e_abilitato(), public.centro_crea_interno(text, uuid),
  public.iscrivimi_staff(text, text), public.codice_invito_coach(text),
  public.collega_coach(text, boolean), public.abilita_coach(text, boolean),
  public.elenco_staff()
  from public, anon;
-- Solo per uso interno (centro_crea_interno la chiamano le funzioni qui sopra,
-- come proprietario; atleta_libero e niente_ripiego_admin solo le Edge Function, qui sotto).
revoke execute on function public.centro_crea_interno(text, uuid), public.atleta_libero(uuid),
  public.niente_ripiego_admin(uuid)
  from authenticated;
grant execute on function
  public.utente_registrato(uuid), public.e_abilitato(),
  public.iscrivimi_staff(text, text), public.codice_invito_coach(text),
  public.collega_coach(text, boolean), public.abilita_coach(text, boolean),
  public.elenco_staff()
  to authenticated;
-- Le Edge Function (send-reminders: quando le notifiche non ripiegano sugli admin).
grant execute on function public.atleta_libero(uuid), public.niente_ripiego_admin(uuid) to service_role;


-- ── 8. controlli finali: se qualcosa riapre ciò che è stato chiuso, si annulla tutto ──
do $$
declare
  extra text;
begin
  -- Una policy di modifica/cancellazione su storage.objects che vale per ogni bucket.
  select string_agg(policyname, ', ') into extra
    from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and permissive = 'PERMISSIVE'
     and cmd in ('UPDATE', 'DELETE', 'ALL')
     and coalesce(qual, '') not like '%bucket_id%';
  if extra is not null then
    raise exception 'storage.objects: policy di modifica/cancellazione su OGNI bucket (%): riaprono vocali e foto. Decidere prima.', extra;
  end if;
  -- Un'altra policy di modifica/cancellazione su vocali o foto del catalogo.
  select string_agg(policyname, ', ') into extra
    from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and permissive = 'PERMISSIVE'
     and cmd in ('UPDATE', 'DELETE', 'ALL')
     and (coalesce(qual, '') like '%voice-notes%' or coalesce(qual, '') like '%scarpe%')
     and policyname not in ('vocali modifica: proprietario o admin', 'vocali cancellazione: proprietario o admin',
                            'scarpe foto update', 'scarpe foto delete');
  if extra is not null then
    raise exception 'storage.objects: altre policy di modifica/cancellazione su vocali o scarpe (%). Decidere prima.', extra;
  end if;
  -- Le tabelle: nessuna policy oltre a quelle attese.
  select string_agg(tablename || '.' || policyname, ', ') into extra
    from pg_policies
   where schemaname = 'public'
     and ((tablename = 'athletes' and policyname <> 'athletes proprio, del coach, admin')
       or (tablename = 'scarpe_catalogo' and policyname not in
             ('scarpe_catalogo lettura', 'scarpe_catalogo creazione', 'scarpe_catalogo modifica', 'scarpe_catalogo cancellazione'))
       or (tablename = 'pdf_coach' and policyname not in ('pdf_coach lettura', 'pdf_coach scrittura')));
  if extra is not null then
    raise exception 'policy non previste (%): si sommano in OR a quelle nuove. Decidere prima.', extra;
  end if;
end $$;

-- ── 9. l'interruttore `registrazione_aperta` si legge anche senza accesso ──
-- Il Login non ha una sessione: `funzioni_app` è per `authenticated`, quindi
-- l'interruttore sarebbe sempre spento proprio dove serve. Solo questa riga, solo
-- lettura, solo per `anon`: le altre funzioni (scarpe, centro…) restano riservate.
create policy "funzioni_app lettura anonima registrazione" on public.funzioni_app
  as permissive for select to anon
  using (nome = 'registrazione_aperta');

-- PostgREST rilegge lo schema: funzioni nuove, elenco_staff col tipo nuovo.
notify pgrst, 'reload schema';

commit;


-- ── Dopo, per verificare ──────────────────────────────────────────────────
-- Nessuno di oggi è rimasto senza IA (atteso 0):
--   select count(*) from public.staff where abilitato_il is null;
-- Poi tools/verifica-registrazione.sql e tools/verifica-centro.sql.


-- ── Per tornare indietro ──────────────────────────────────────────────────
-- supabase/schema/registrazione_aperta_2026-12-09_indietro.sql: eseguibile così
-- com'è, rimette funzioni, policy e permessi di prima (provato in locale:
-- stessa impronta di prima, e tools/verifica-centro.sql passa).
-- ⚠️ Serve la lettura pg_policies della sezione 0 SALVATA prima di applicare:
-- con quella si rimettono le due policy globali di storage.objects come erano.
