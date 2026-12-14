-- ═══════════════════════════════════════════════════════════════════════════
-- PUSHFIT CHALLENGE: la prova condotta per un ospite (14/12/2026)
-- ⏳ SCRITTA, DA APPLICARE A MANO. Serve il sì ESPLICITO del committente: sarebbe
-- la VENTICINQUESIMA eccezione (CLAUDE.md §0, regola 0-bis: lo schema è
-- congelato). Si applica dal SQL editor di Supabase DOPO challenge_2026-12-14.sql,
-- controllando PRIMA che l'URL sia quello di produzione (`riyqtcssllupakjtoehj`).
-- Subito dopo: tools/verifica-challenge.sql (casi 1–30).
--
-- Spec: docs/superpowers/specs/2026-12-14-challenge-ospiti-design.md
-- Piano: docs/superpowers/plans/2026-12-14-challenge-ospiti.md
--
-- Chi conduce (un admin meno `demo@fleofit.it`, o chi un admin ha abilitato con
-- `challenge_persone.conduce`) fa partire la challenge per un ospite: un nome
-- scritto al volo o un atleta. La prova è un workout della challenge come
-- quello di challenge_inizia, creato da chi conduce, con dentro
-- `sections.per = { nome, utente, ospite, fatta }` e SENZA assegnazione: la
-- scheda, la TV e il cronometro sono quelli di sempre. Il tempo va all'ospite.
--
-- ADDITIVA:
--  · challenge_persone.conduce      — abilitato a condurre le prove. Lo scrive
--                                     solo un admin (la policy di modifica di
--                                     oggi la copre già); challenge_mia_scelta
--                                     non la tocca.
--  · challenge_risultati.workout_id — il workout della prova condotta: unico
--                                     quando c'è, ed è quello che rende
--                                     idempotente challenge_salva_per anche
--                                     senza un'assegnazione. 🔴 SENZA chiave
--                                     esterna, apposta (CLAUDE.md §9, PGRST201).
--  · challenge_risultati.condotto_da — chi ha condotto la prova (serve alla push
--                                     del tempo sospetto). Senza chiave esterna:
--                                     utente_id punta già ad auth.users.
--  · challenge_conduce()            — chi chiama conduce?
--  · challenge_inizia_per(…)        — crea (o riusa) la prova condotta.
--  · challenge_salva_per(…)         — salva il tempo all'ospite. Idempotente.
--  · challenge_collega(…)           — un admin lega un tempo senza account a un
--                                     profilo (anche mesi dopo).
--
-- ⚠️ NON ADDITIVA (ridefinisce cose che ci sono):
--  · il vincolo su `fonte`: ammette anche 'condotta'.
--  · challenge_risultati_regole: le regole dei tempi dell'app valgono anche per
--    'condotta'; account, nome e assegnazione di una riga senza account si
--    cambiano SOLO da challenge_collega (che lo dice con il segnale locale
--    `challenge.collega`). Una riga manuale collegata resta 'manuale'.
--  · Il blocco della challenge diventa un FOR TIME a time cap di 30:00 (era un
--    Cash In a un giro; decisione del committente, 14/12/2026). For Time qui è
--    SOLO a time cap, mai a giri (CLAUDE.md §5). L'app conta 30 minuti (gli
--    stimatori leggono il time cap; deciso dal committente il 14/12/2026, anche
--    per le prove già fatte); `durataStimata` 15 serve solo al server, per
--    abbinare l'attività dell'orologio. E il titolo diventa solo «PUSHFIT CHALLENGE», senza
--    il codice «· 15′ @9» (decisione del committente, stesso giorno). Si
--    ridefinisce challenge_inizia (identica, salvo blocco e titolo), e si
--    convertono i workout della challenge già creati (vedi §4 e il caso noto
--    Garmin qui sotto).
--
-- ⚠️ CASO NOTO, Garmin (Review Focus 5). Il trigger `garmin_invii_assegnazioni`
-- (garmin_2026-10-27.sql, acceso da garmin_fase3_2026-10-28.sql) chiama la Edge
-- Function garmin-training a OGNI insert/update di athlete_workouts, senza
-- guardare lo status: anche l'assegnazione che challenge_salva_per e
-- challenge_collega creano già `completed` fa partire la chiamata (e così il
-- jsonb_set di `per.fatta` su workouts, col trigger garmin_invii_workout). A
-- decidere è la Edge Function: `decidiInvio` (_shared/garminTraining.ts) non
-- considera «idonea» un'assegnazione completata e, senza un invio precedente
-- (qui non può essercene uno: l'assegnazione è appena nata), risponde
-- 'niente'. Quindi all'orologio NON arriva niente; resta solo una chiamata a
-- vuoto per salvataggio. Il trigger non si tocca (serve un sì).
--
-- ⚠️ CASO NOTO, Garmin, la conversione a For Time (§4). L'update dei workout
-- della challenge già creati fa scattare `garmin_invii_workout` (after update
-- on workouts) UNA volta per workout convertito: una chiamata pg_net alla Edge
-- Function, partita a transazione confermata. La Edge Function rivede solo le
-- assegnazioni di quel workout da OGGI in avanti (`completed_date` >= oggi in
-- Italia) di atleti con Garmin collegato o con un invio (assegnazioniDaRivedere);
-- per ciascuna decide decidiInvio:
--  · fatte, o di giorni passati: 'niente' (restano nello storico dell'orologio);
--  · da fare oggi, atleta con Garmin attivo, «invia workout» acceso e l'Hyrox
--    all'orologio acceso per lui (riga `garmin_hyrox` o lista di prova): la
--    firma del workout cambia (il passo «Cash In» diventa «For Time» con 30:00,
--    e il titolo perde «· 15′ @9»),
--    quindi 'rifai' = il workout sull'orologio viene RIMANDATO nella forma nuova
--    (o 'crea', se non era mai arrivato). È l'effetto voluto, e tocca al più i
--    tentativi di oggi ancora da fare.
-- Nessun altro: i Cash In dei workout normali non sono toccati (`? 'challenge'`).
--
-- Per tornare indietro: challenge_ospiti_2026-12-14_indietro.sql.
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 0. Controllo (lettura). Da guardare a occhio PRIMA di applicare. ──────
-- Il vincolo su `fonte` di oggi. Atteso: challenge_risultati_fonte_check, con
-- `fonte = ANY (ARRAY['app'::text, 'manuale'::text])`. Se il nome è un altro
-- va bene lo stesso: il passo 2 lo toglie per nome E, per sicurezza, toglie
-- ogni vincolo `check` della tabella che nomina la colonna `fonte`.
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--    where conrelid = 'public.challenge_risultati'::regclass and contype = 'c';

begin;

-- ── 1. le colonne ─────────────────────────────────────────────────────────
alter table public.challenge_persone
  add column conduce boolean not null default false;

alter table public.challenge_risultati
  add column workout_id  uuid,
  add column condotto_da uuid;

-- Unico quando c'è: un workout condotto = un risultato. Senza chiave esterna.
create unique index challenge_risultati_workout
  on public.challenge_risultati (workout_id) where workout_id is not null;

-- ── 2. `fonte` ammette 'condotta' ─────────────────────────────────────────
alter table public.challenge_risultati drop constraint if exists challenge_risultati_fonte_check;
-- Se il vincolo inline avesse avuto un altro nome: si toglie ogni `check` della
-- tabella che nomina la colonna `fonte` (la parola intera: non `fonte_orologio`,
-- che un check non ce l'ha, né il check «account o nome»).
do $blocco$
declare
  v record;
begin
  for v in
    select c.conname from pg_constraint c
     where c.conrelid = 'public.challenge_risultati'::regclass and c.contype = 'c'
       and pg_get_constraintdef(c.oid) ~ '\mfonte\M'
  loop
    execute format('alter table public.challenge_risultati drop constraint %I', v.conname);
  end loop;
end $blocco$;
alter table public.challenge_risultati
  add constraint challenge_risultati_fonte_check check (fonte in ('app', 'manuale', 'condotta'));

-- ── 3. le regole dei risultati, ridefinite ────────────────────────────────
-- 🔴 Come prima: il tempo ufficiale di un risultato dell'app non cambia MAI dal
-- client, un admin può solo nasconderlo e rimetterlo. Ora vale uguale per le
-- prove condotte ('condotta'). In più:
--  · CHI è (account, assegnazione, workout, chi ha condotto) non cambia mai dal
--    client, con UNA eccezione: challenge_collega, che lega una riga SENZA
--    account a un profilo. Lo dice impostando `challenge.collega = 'si'` (locale
--    alla transazione) prima dell'update, e lo spegne subito dopo.
--  · Una riga manuale resta manuale anche collegata (ha l'account, mai
--    un'assegnazione né un workout); l'admin continua a nasconderla, rimetterla
--    e correggerla.
-- SQL editor ed Edge Function (service role, nessun utente) passano: è da lì
-- che arriva il tempo dell'orologio.
create or replace function public.challenge_risultati_regole() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  collega boolean := coalesce(current_setting('challenge.collega', true), '') = 'si';
  chi     text[]  := array['nascosto', 'utente_id', 'nome_libero', 'athlete_workout_id'];
begin
  if tg_op = 'INSERT' then
    if new.challenge_id is null then
      new.challenge_id := (select c.id from public.challenge c where c.nome = 'PUSHFIT CHALLENGE');
    end if;
    -- La riga manuale dell'admin non porta un workout né chi ha condotto: sono
    -- cose delle sole prove condotte (e su un workout challenge_collega crea
    -- un'assegnazione: una riga manuale non deve poterlo far fare).
    if auth.uid() is not null and new.fonte = 'manuale'
       and (new.workout_id is not null or new.condotto_da is not null) then
      raise exception 'challenge_risultati: una riga manuale non ha account né workout';
    end if;
    new.creato_il := now();
    return new;
  end if;

  if auth.uid() is null then return new; end if;
  if new.id <> old.id or new.fonte <> old.fonte then
    raise exception 'challenge_risultati: non si cambia il tipo di una riga';
  end if;
  if new.utente_id is distinct from old.utente_id
     or new.athlete_workout_id is distinct from old.athlete_workout_id
     or new.workout_id is distinct from old.workout_id
     or new.condotto_da is distinct from old.condotto_da then
    if not collega or old.utente_id is not null or new.utente_id is null
       or new.workout_id is distinct from old.workout_id
       or new.condotto_da is distinct from old.condotto_da then
      raise exception 'challenge_risultati: un tempo senza account si lega a un profilo solo con challenge_collega';
    end if;
  end if;
  if old.fonte in ('app', 'condotta') then
    if (to_jsonb(new) - chi) <> (to_jsonb(old) - chi)
       or (not collega and new.nome_libero is distinct from old.nome_libero) then
      raise exception 'challenge_risultati: di un tempo dell''app si cambia solo «nascosto»';
    end if;
  end if;
  if new.fonte = 'manuale' and (new.athlete_workout_id is not null or new.workout_id is not null) then
    raise exception 'challenge_risultati: una riga manuale non ha account né workout';
  end if;
  return new;
end $$;
-- (Il trigger challenge_risultati_regole c'è già e chiama questa funzione.)

-- ── 4. il blocco della challenge: For Time a time cap di 30:00 ───────────
-- challenge_inizia identica a challenge_2026-12-14.sql, salvo due cose (decise
-- dal committente):
--  · il blocco: era `{ type: 'Cash In', params: { rounds: '1' } }`, ora
--    `{ type: 'For Time', params: { timecap: '30:00' } }`;
--  · il titolo: era «PUSHFIT CHALLENGE · 15′ @9», ora solo «PUSHFIT CHALLENGE».
-- L'app conta 30 minuti (il time cap); `durataStimata` 15 resta solo per
-- abbinare l'attività dell'orologio. Il riuso del
-- tentativo di oggi non guarda il titolo (solo `sections`), quindi i tentativi
-- già aperti col titolo vecchio si riusano come prima.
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
  values ('PUSHFIT CHALLENGE', oggi,
          jsonb_build_object(
            'category', 'Hyrox',
            'intensity', '9',
            'challenge', ch.id,
            'sesso', p_sesso,
            'durataStimata', 15,
            'blocks', jsonb_build_array(jsonb_build_object(
              'id', random(),
              'type', 'For Time',
              'params', jsonb_build_object('timecap', '30:00'),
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

-- I workout della challenge già creati (`sections ? 'challenge'`, fatti o da
-- fare): il titolo diventa «PUSHFIT CHALLENGE» e il blocco ancora Cash In
-- diventa lo stesso For Time. Del blocco si cambiano SOLO `type` e `params`;
-- `id`, `notes` ed `exercises` restano. ⚠️ Anche le copie della challenge fatte
-- da un coach («Duplica», `sections.challenge` dentro) prendono il titolo.
-- Rieseguito, non tocca niente. ⚠️ Fa scattare garmin_invii_workout: vedi il
-- caso noto in testa al file (al più, i tentativi di oggi ancora da fare
-- vengono rimandati all'orologio nella forma nuova, titolo compreso).
-- Gira come proprietario (SQL editor): workouts_centro_valido lo lascia passare.
update public.workouts w
   set title = 'PUSHFIT CHALLENGE',
       sections = case
         when w.sections -> 'blocks' -> 0 ->> 'type' = 'Cash In' then
           jsonb_set(w.sections, '{blocks,0}',
             (w.sections -> 'blocks' -> 0) || '{"type": "For Time", "params": {"timecap": "30:00"}}'::jsonb)
         else w.sections
       end
 where w.sections ? 'challenge'
   and (w.title is distinct from 'PUSHFIT CHALLENGE'
        or w.sections -> 'blocks' -> 0 ->> 'type' = 'Cash In');

-- ── 5. le funzioni che l'app chiama ───────────────────────────────────────
-- security definer + search_path vuoto, come challenge_2026-12-14.sql. Il
-- `#variable_conflict use_column` per lo stesso motivo: le colonne di RETURNS
-- TABLE hanno i nomi di colonne vere (workout_id, sospetto…).

-- Chi chiama conduce le prove? Un admin, o chi un admin ha abilitato
-- (`challenge_persone.conduce`). 🔴 Mai il revisore Apple, nemmeno se fosse
-- admin o abilitato: una prova condotta scrive nella classifica pubblica.
create or replace function public.challenge_conduce() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.email_corrente() <> 'demo@fleofit.it'
     and (public.e_admin()
          or exists (select 1 from public.challenge_persone p
                      where p.utente_id = auth.uid() and p.conduce))
$$;

-- Crea la prova condotta e restituisce il workout. Chi corre è UNO fra:
--  · `p_nome`, un nome nuovo scritto al volo (1–80 caratteri, senza spazi ai
--    bordi). `per.ospite` = p_ospite (acceso di base);
--  · `p_utente`, un atleta: solo se chi conduce è staff e l'atleta è «suo»
--    (l'admin tutti, un coach i suoi: mio_atleta), come la lista che l'app gli
--    mostra. Un abilitato che è solo atleta scrive solo nomi nuovi. `per.ospite`
--    lo può accendere solo un admin; per gli altri resta spento.
-- NESSUNA assegnazione: chi conduce non la vede nel proprio calendario, e una
-- prova abbandonata non lascia niente in quello di nessuno (né all'orologio).
-- Una prova di oggi per lo stesso ospite (stesso sesso, stesso atleta o stesso
-- nome), non fatta e senza risultato, si riusa, come in challenge_inizia; se
-- intanto chi conduce ha cambiato «Ospite ufficiale», si aggiorna.
create or replace function public.challenge_inizia_per(p_sesso text, p_utente uuid, p_nome text, p_ospite boolean)
returns table (workout_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid        uuid := auth.uid();
  oggi       date := (now() at time zone 'Europe/Rome')::date;
  admin_vero boolean := public.e_admin() and public.email_corrente() <> 'demo@fleofit.it';
  ch         public.challenge%rowtype;
  nome_per   text := nullif(btrim(coalesce(p_nome, '')), '');
  ospite_per boolean;
  esercizi   jsonb;
  w          uuid;
  vecchio    boolean;
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if not public.challenge_accesa() then
    raise exception 'challenge_spenta' using errcode = '42501';
  end if;
  if not public.challenge_conduce() then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if p_sesso is null or p_sesso not in ('uomo', 'donna') then
    raise exception 'sesso non valido' using errcode = '22023';
  end if;
  -- Esattamente uno fra l'atleta e il nome (un nome di soli spazi non c'è).
  if (p_utente is null) = (nome_per is null) then
    raise exception 'nome non valido' using errcode = '22023';
  end if;

  if p_utente is not null then
    if not public.e_staff() or not public.mio_atleta(p_utente) then
      raise exception 'non autorizzato' using errcode = '42501';
    end if;
    select btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')) into nome_per
      from public.athletes a where a.id = p_utente and a.deleted_at is null;
    if not found then
      raise exception 'senza_profilo_atleta' using errcode = 'P0002';
    end if;
    nome_per := coalesce(nullif(nome_per, ''), '—');
    ospite_per := admin_vero and coalesce(p_ospite, false);
  else
    if char_length(nome_per) > 80 then
      raise exception 'nome non valido' using errcode = '22023';
    end if;
    ospite_per := coalesce(p_ospite, true);
  end if;

  select * into ch from public.challenge c where c.nome = 'PUSHFIT CHALLENGE' and c.attiva;
  if not found then
    raise exception 'challenge_non_attiva' using errcode = 'P0002';
  end if;

  -- Una prova di oggi ancora aperta per lo stesso ospite: si riusa (chi tocca
  -- «Fai partire», chiude e ci riprova non lascia workout in più).
  select w0.id, coalesce((w0.sections -> 'per' ->> 'ospite')::boolean, false) into w, vecchio
    from public.workouts w0
   where w0.creato_da = uid and w0.date = oggi
     and w0.sections ->> 'challenge' = ch.id::text and w0.sections ->> 'sesso' = p_sesso
     and jsonb_typeof(w0.sections -> 'per') = 'object'
     and coalesce(w0.sections -> 'per' ->> 'utente', '') = coalesce(p_utente::text, '')
     and (p_utente is not null or w0.sections -> 'per' ->> 'nome' = nome_per)
     and coalesce(w0.sections -> 'per' ->> 'fatta', 'false') <> 'true'
     and not exists (select 1 from public.challenge_risultati x where x.workout_id = w0.id)
   order by w0.id
   limit 1;
  if found then
    if vecchio is distinct from ospite_per then
      update public.workouts wk set sections = jsonb_set(wk.sections, '{per,ospite}', to_jsonb(ospite_per))
       where wk.id = w;
    end if;
    return query select w;
    return;
  end if;

  -- Gli esercizi del sesso scelto e il blocco For Time, come in challenge_inizia.
  select jsonb_agg(s.e || jsonb_build_object('id', random()) order by s.n)
    into esercizi
    from jsonb_array_elements(ch.stazioni -> p_sesso) with ordinality as s(e, n);

  insert into public.workouts (title, date, sections, creato_da)
  values ('PUSHFIT CHALLENGE', oggi,
          jsonb_build_object(
            'category', 'Hyrox',
            'intensity', '9',
            'challenge', ch.id,
            'sesso', p_sesso,
            'durataStimata', 15,
            'blocks', jsonb_build_array(jsonb_build_object(
              'id', random(),
              'type', 'For Time',
              'params', jsonb_build_object('timecap', '30:00'),
              'notes', '',
              'exercises', esercizi)),
            'per', jsonb_build_object(
              'nome', nome_per,
              'utente', p_utente,
              'ospite', ospite_per,
              'fatta', false)),
          uid)
  returning id into w;

  return query select w;
end $$;

-- Salva il tempo della prova condotta, all'ospite. Solo chi l'ha creata (e
-- conduce ancora). Idempotente su `workout_id`: doppio STOP o coda che riprova
-- danno lo stesso risultato (nuovo = false), senza toccarlo. `chiave` è quella
-- di challenge_classifica, per evidenziare la riga sulla TV.
--  · Nome nuovo: una riga senza account (`nome_libero`, `ospite_manuale` =
--    per.ospite). Nessun allenamento nel calendario di nessuno.
--  · Atleta: il tempo è suo, come se l'avesse fatto lui. L'assegnazione nasce
--    QUI, già fatta, per oggi (⚠️ caso noto Garmin in testa al file); la sua
--    riga di challenge_persone, se manca, nasce con le iniziali (non ha mai
--    scelto); `per.ospite` acceso lo segna ospite (solo se chi salva è un
--    admin non demo: `per` lo scrive il client), spento non toglie niente.
-- Poi `per.fatta = true`: chi conduce non legge i risultati degli altri, e la
-- scheda riaperta deve dire «Fatta».
create or replace function public.challenge_salva_per(p_workout uuid, p_tempo_ms integer, p_parziali jsonb)
returns table (risultato_id uuid, sospetto boolean, nuovo boolean, chiave text)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid        uuid := auth.uid();
  oggi       date := (now() at time zone 'Europe/Rome')::date;
  autore     uuid;
  sez        jsonb;
  per        jsonb;
  atleta     uuid;
  ospite_per boolean;
  nome_per   text;
  ass        uuid;
  ch         public.challenge%rowtype;
  r          public.challenge_risultati%rowtype;
  storti     integer;
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if not public.challenge_accesa() then
    raise exception 'challenge_spenta' using errcode = '42501';
  end if;
  -- `for update`: due salvataggi in parallelo della stessa prova si mettono in
  -- fila, e il secondo trova il risultato del primo.
  select w.sections, w.creato_da into sez, autore
    from public.workouts w where w.id = p_workout
   for update;
  if not found or autore is distinct from uid or not public.challenge_conduce() then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  per := sez -> 'per';
  if coalesce(sez ->> 'challenge', '') = '' or jsonb_typeof(per) is distinct from 'object' then
    raise exception 'non è una challenge' using errcode = '22023';
  end if;

  -- Già salvato: lo stesso risultato (con la chiave di adesso: dopo
  -- challenge_collega è quella del profilo).
  select * into r from public.challenge_risultati x where x.workout_id = p_workout;
  if found then
    return query select r.id, r.sospetto, false, coalesce(md5(r.utente_id::text), 'm:' || r.id::text);
    return;
  end if;

  if p_tempo_ms is null or p_tempo_ms <= 0 then
    raise exception 'tempo non valido' using errcode = '22023';
  end if;
  -- I parziali come in challenge_salva. ⚠️ Il conteggio PRIMA dell'if (la
  -- condizione di un `if` plpgsql finisce al primo `then`).
  if p_parziali is not null then
    if jsonb_typeof(p_parziali) <> 'array' then
      raise exception 'parziali non validi' using errcode = '22023';
    end if;
    select count(*) into storti
      from jsonb_array_elements(p_parziali) e
     where case when jsonb_typeof(e) = 'number' then (e #>> '{}')::numeric < 0 else true end;
    if jsonb_array_length(p_parziali) > 4 or storti > 0 then
      raise exception 'parziali non validi' using errcode = '22023';
    end if;
  end if;
  select * into ch from public.challenge c where c.id = (sez ->> 'challenge')::uuid;
  if not found then
    raise exception 'challenge inesistente' using errcode = 'P0002';
  end if;

  -- 🔴 `sections.per` NON è una prova: il client lo può scrivere. Un abilitato
  -- che è solo atleta inserisce un proprio workout «autonomo» con dentro `per`
  -- (policy «workouts creazione»), un coach abilitato cambia `per` sul suo
  -- workout condotto («workouts modifica staff»). Quindi qui si RIFANNO i
  -- controlli di challenge_inizia_per su quello che c'è scritto:
  --  · il sesso è uno dei due;
  --  · un atleta lo sceglie solo lo staff, e solo uno «suo» (mio_atleta);
  --  · «ospite» su un atleta lo mette solo un admin non demo;
  --  · un nome nuovo è lungo da 1 a 80 caratteri, senza spazi ai bordi.
  if coalesce(sez ->> 'sesso', '') not in ('uomo', 'donna') then
    raise exception 'sesso non valido' using errcode = '22023';
  end if;
  atleta := nullif(per ->> 'utente', '')::uuid;
  ospite_per := coalesce((per ->> 'ospite')::boolean, false);
  if atleta is not null then
    if not public.e_staff() or not public.mio_atleta(atleta) then
      raise exception 'non autorizzato' using errcode = '42501';
    end if;
    if not exists (select 1 from public.athletes a where a.id = atleta and a.deleted_at is null) then
      raise exception 'senza_profilo_atleta' using errcode = 'P0002';
    end if;
    ospite_per := ospite_per and public.e_admin() and public.email_corrente() <> 'demo@fleofit.it';
    -- L'id dell'assegnazione si decide prima: la riga del risultato la nomina
    -- già all'inserimento (il trigger non lascia cambiare l'assegnazione dopo).
    ass := gen_random_uuid();
  else
    nome_per := btrim(coalesce(per ->> 'nome', ''));
    if char_length(nome_per) not between 1 and 80 then
      raise exception 'nome non valido' using errcode = '22023';
    end if;
  end if;

  insert into public.challenge_risultati
    (challenge_id, utente_id, nome_libero, sesso, tempo_ms, parziali, fonte,
     athlete_workout_id, workout_id, condotto_da, giorno, sospetto, ospite_manuale)
  values
    (ch.id, atleta, nome_per, sez ->> 'sesso', p_tempo_ms,
     coalesce(p_parziali, '[]'::jsonb), 'condotta',
     ass, p_workout, uid, oggi, p_tempo_ms < ch.soglia_sospetto_s * 1000,
     atleta is null and ospite_per)
  on conflict (workout_id) where workout_id is not null do nothing
  returning * into r;

  if not found then
    select * into r from public.challenge_risultati x where x.workout_id = p_workout;
    return query select r.id, r.sospetto, false, coalesce(md5(r.utente_id::text), 'm:' || r.id::text);
    return;
  end if;

  if atleta is not null then
    insert into public.athlete_workouts (id, athlete_id, workout_id, status, completed_date)
    values (ass, atleta, p_workout, 'completed', oggi);
    insert into public.challenge_persone (utente_id, mostra) values (atleta, 'iniziali')
    on conflict (utente_id) do nothing;
    if ospite_per then
      update public.challenge_persone p set ospite = true, aggiornato_il = now()
       where p.utente_id = atleta and not p.ospite;
    end if;
  end if;

  update public.workouts wk set sections = jsonb_set(wk.sections, '{per,fatta}', 'true'::jsonb)
   where wk.id = p_workout;

  return query select r.id, r.sospetto, true, coalesce(md5(r.utente_id::text), 'm:' || r.id::text);
end $$;

-- Lega un tempo SENZA account (condotto con un nome nuovo, o scritto a mano) a
-- un profilo. Solo gli admin meno il revisore Apple: è la scelta che decide di
-- chi è un tempo. Il nome scritto al volo sparisce; un tempo condotto porta
-- l'allenamento nel calendario della persona, nel giorno della prova (uno
-- scritto a mano no: non ha un workout). Se era «ospite», lo diventa la
-- persona. La sua scelta (nome o iniziali, fuori classifica) non cambia; la
-- riga di challenge_persone, se manca, nasce con i valori di sempre.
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

-- ── 6. i permessi delle funzioni ──────────────────────────────────────────
-- Come il §5 di challenge_2026-12-14.sql: niente a PUBLIC e ad anon, solo a
-- chi ha un account.
revoke execute on function public.challenge_conduce(), public.challenge_inizia_per(text, uuid, text, boolean),
  public.challenge_salva_per(uuid, integer, jsonb), public.challenge_collega(uuid, uuid) from public, anon;
grant execute on function public.challenge_conduce() to authenticated;
grant execute on function public.challenge_inizia_per(text, uuid, text, boolean) to authenticated;
grant execute on function public.challenge_salva_per(uuid, integer, jsonb) to authenticated;
grant execute on function public.challenge_collega(uuid, uuid) to authenticated;
-- challenge_inizia ridefinita: i permessi li tiene (create or replace non li
-- cambia), ma si ripetono per chiarezza, come quelli del trigger.
revoke execute on function public.challenge_inizia(text) from public, anon;
grant execute on function public.challenge_inizia(text) to authenticated;
-- Solo il trigger la esegue.
revoke execute on function public.challenge_risultati_regole() from public, anon, authenticated;

commit;

-- Dopo, per verificare:
--   il vincolo su `fonte`: uno solo, challenge_risultati_fonte_check, con 'condotta':
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--    where conrelid = 'public.challenge_risultati'::regclass and contype = 'c';
--   le colonne: select column_name from information_schema.columns
--    where table_schema = 'public' and table_name in ('challenge_persone', 'challenge_risultati')
--      and column_name in ('conduce', 'workout_id', 'condotto_da');   -- tre righe
--   nessun workout della challenge ancora Cash In o col titolo vecchio (deve stampare 0):
--   select count(*) from public.workouts
--    where sections ? 'challenge'
--      and (sections -> 'blocks' -> 0 ->> 'type' = 'Cash In' or title <> 'PUSHFIT CHALLENGE');
-- Poi eseguire tools/verifica-challenge.sql.
