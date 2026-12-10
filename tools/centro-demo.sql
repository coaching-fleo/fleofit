-- ═════════════════════════════════════════════════════════════════════════════
-- Il centro demo «PUSHFIT Demo Box»: un centro VERO in produzione, pieno di
-- atleti test, per mostrare il Centro dal vivo da telefono e da computer.
-- Spec: docs/superpowers/specs/2026-12-10-vista-centro-admin-design.md.
--
-- Solo DATI, nessuna modifica di schema. Da eseguire a mano nel SQL editor di
-- PRODUZIONE (URL con riyqtcssllupakjtoehj), tutto in una volta.
--
-- 🔁 RILANCIARLO PRIMA DI OGNI DEMO. Le lezioni nascono da sole (classi →
--    lezioni a 28 giorni, cron delle 00:20 UTC), ma VUOTE: lo script ci mette
--    workout e prenotazioni per oggi e i sei giorni dopo. Si può rilanciare
--    quante volte si vuole: non duplica niente.
--
-- Prima, una volta sola:
--   1. `tools/admin-pushfit.sql` già eseguito (admin@pushfit.it admin in `staff`):
--      se manca, lo script si ferma con un messaggio.
--   2. Supabase → Authentication → Users → «Add user» → «Create new user», otto
--      volte: box1@test.pushfit.it … box8@test.pushfit.it, password a scelta,
--      «Auto Confirm User» acceso. Uno che manca viene saltato (lo dice il
--      controllo finale).
--
-- Cosa sapere:
--   · Gli atleti test hanno `[TEST]` in testa alla nota: l'app li mette nel chip
--     «Test» della lista Atleti e li tiene fuori da Home coach, Analisi e report
--     (src/lib/pausa.js). Le app già sugli Store non lo sanno: lì sono atleti
--     qualsiasi, col marcatore visibile nella nota (lo vedono solo gli admin).
--   · box1–box7 hanno admin@pushfit.it come coach: le loro notifiche «per il
--     coach» arrivano solo a lui. box8 è «solo centro» (per mostrare quella
--     Home): le SUE notifiche ripiegano su TUTTI gli admin. In demo, con box8 non
--     completare workout.
--   · box3 ha l'abbonamento che scade fra 3 giorni, box4 scaduto da 5: lo script
--     li riporta lì a ogni rilancio. Ogni notte il cron toglie le prenotazioni
--     future di chi è scaduto (box4 non ne ha): è voluto.
--   · Agli atleti test non arriva nessuna push (non hanno telefoni collegati).
--     Al titolare può arrivare «Abbonamento in scadenza» il giorno della scadenza.
--   · Ogni riga di `athlete_workouts` nuova passa dal trigger Garmin, che per
--     account senza Garmin non fa niente.
--   · Quante prenotazioni per lezione si decide contando quelle che ci sono
--     già: rilanciando non crescono, e una prenotata a mano in demo resta.
--
-- Per togliere tutto: tools/centro-demo-togli.sql.
-- ═════════════════════════════════════════════════════════════════════════════

begin;

-- ── 0. L'admin titolare ──────────────────────────────────────────────────────
do $$
begin
  if not exists (select 1 from auth.users where lower(email) = 'admin@pushfit.it') then
    raise exception 'Manca l''account admin@pushfit.it: crealo in Authentication e lancia prima tools/admin-pushfit.sql.';
  end if;
  if not exists (select 1 from public.staff where email = 'admin@pushfit.it' and ruolo = 'admin') then
    raise exception 'admin@pushfit.it non è admin in staff: lancia prima tools/admin-pushfit.sql.';
  end if;
end $$;

-- ── 1. Il centro (come centro_crea: centro, segnaposto, titolare) ───────────
do $$
declare
  admin uuid := (select id from auth.users where lower(email) = 'admin@pushfit.it');
  c uuid;
  s uuid;
begin
  select id into c from public.centri where nome = 'PUSHFIT Demo Box' and titolare_id = admin;
  if c is null then
    insert into public.centri (nome, titolare_id) values ('PUSHFIT Demo Box', admin) returning id into c;
    insert into public.workouts (title, date, sections, coach_notes, creato_da)
    values ('Allenamento al PUSHFIT Demo Box', public.oggi_roma(),
            '{"category": "Custom", "isAutonomous": true, "segnapostoCentro": true}'::jsonb,
            'Il workout di questa lezione si vede con l''app aggiornata.', null)
    returning id into s;
    update public.centri set segnaposto_id = s where id = c;
  end if;
  insert into public.centro_membri (centro_id, utente_id, ruolo)
  values (c, admin, 'titolare') on conflict (centro_id, utente_id) do nothing;
end $$;

-- Il centro e i dati di oggi, per i passi che seguono.
create temp table demo on commit drop as
select c.id as centro, c.segnaposto_id as segnaposto, c.titolare_id as admin, public.oggi_roma() as oggi
  from public.centri c
  join auth.users u on u.id = c.titolare_id and lower(u.email) = 'admin@pushfit.it'
 where c.nome = 'PUSHFIT Demo Box'
 limit 1;

-- ── 2. Gli atleti test ───────────────────────────────────────────────────────
create temp table test_atleti on commit drop as
select u.id, n.*
  from (values
    ('box1@test.pushfit.it', 'Marco',  'Rinaldi', true,  null::int),
    ('box2@test.pushfit.it', 'Giulia', 'Ferri',   true,  60),
    ('box3@test.pushfit.it', 'Luca',   'Bassi',   true,  3),
    ('box4@test.pushfit.it', 'Sara',   'Conti',   true,  -5),
    ('box5@test.pushfit.it', 'Davide', 'Greco',   true,  null),
    ('box6@test.pushfit.it', 'Elena',  'Marini',  true,  90),
    ('box7@test.pushfit.it', 'Paolo',  'Riva',    true,  30),
    ('box8@test.pushfit.it', 'Chiara', 'Fontana', false, null)
  ) as n(email, nome, cognome, con_coach, giorni_scadenza)
  join auth.users u on lower(u.email) = n.email;

-- Il profilo, con [TEST] in testa alla nota. Un profilo che c'è già si tiene
-- (nome compreso): gli si rimette solo il marcatore, se l'ha perso.
insert into public.athletes (id, name, surname, notes)
select id, nome, cognome, E'[TEST]\n' from test_atleti
on conflict (id) do update
  -- [TEST] può stare anche dopo una pausa messa dal sito o da un'app vecchia.
  set notes = case when coalesce(public.athletes.notes, '') ~ '^(\[PAUSA[^]]*\]\s*)?\[TEST\]' then public.athletes.notes
                   else E'[TEST]\n' || coalesce(public.athletes.notes, '') end,
      deleted_at = null;

insert into public.coach_atleti (athlete_id, coach_id)
select t.id, d.admin from test_atleti t, demo d where t.con_coach
on conflict do nothing;

-- Iscritti al centro. La scadenza si riporta a ogni rilancio, contata da oggi.
insert into public.centro_membri (centro_id, utente_id, ruolo, scadenza)
select d.centro, t.id, 'atleta', d.oggi + t.giorni_scadenza from test_atleti t, demo d
on conflict (centro_id, utente_id) do update set scadenza = excluded.scadenza
 where public.centro_membri.ruolo = 'atleta';

-- ── 3. Le classi (le lezioni le genera il trigger delle classi) ─────────────
insert into public.centro_classi (centro_id, nome, giorni, ora, durata_min, posti)
select d.centro, k.nome, k.giorni, k.ora, k.durata, k.posti
  from demo d, (values
    ('WOD',   array[1,2,3,4,5]::smallint[], time '07:00', 60::smallint, 12::smallint),
    ('WOD',   array[1,2,3,4,5]::smallint[], time '18:30', 60::smallint, 12::smallint),
    ('Hyrox', array[2,4]::smallint[],       time '19:30', 75::smallint, 8::smallint)
  ) as k(nome, giorni, ora, durata, posti)
 where not exists (select 1 from public.centro_classi x
                   where x.centro_id = d.centro and x.nome = k.nome and x.ora = k.ora);

-- ── 4. I workout del centro ──────────────────────────────────────────────────
insert into public.workouts (title, date, sections, coach_notes, creato_da, centro_id)
select w.titolo, d.oggi, w.sezioni::jsonb, w.note, d.admin, d.centro
  from demo d, (values
    ('WOD del box · EM 20′ @7',
     '{"intensity": "7", "category": "Hyrox", "blocks": [
        {"id": 0.11, "type": "WarmUp", "params": {"duration": "8:00"}, "notes": "Mobilità e corsa leggera",
         "exercises": [{"id": 0.111, "name": "Run", "meters": "800m", "reps": "-", "kg": "", "intensity": "4"}]},
        {"id": 0.12, "type": "EMOM", "params": {"interval": "1:00", "rounds": "20"}, "notes": "",
         "exercises": [{"id": 0.121, "name": "Wall Balls", "reps": "15", "meters": "-", "kg": "6", "intensity": "7"},
                       {"id": 0.122, "name": "Burpee Broad Jump", "reps": "8", "meters": "-", "kg": "", "intensity": "7"}]},
        {"id": 0.13, "type": "Cash Out", "params": {"rounds": "1"}, "notes": "",
         "exercises": [{"id": 0.131, "name": "Rowing", "meters": "500m", "reps": "-", "kg": "", "intensity": "8"}]}]}',
     'Wall ball 6 kg per le donne, 9 kg per gli uomini.'),
    ('Stazioni Hyrox · FT 30′ @8',
     '{"intensity": "8", "category": "Hyrox", "blocks": [
        {"id": 0.21, "type": "WarmUp", "params": {"duration": "10:00"}, "notes": "",
         "exercises": [{"id": 0.211, "name": "SkiErg", "meters": "500m", "reps": "-", "kg": "", "intensity": "4"}]},
        {"id": 0.22, "type": "For Time", "params": {"timecap": "30:00"}, "notes": "Più giri possibili, tempo per giro",
         "exercises": [{"id": 0.221, "name": "Run", "meters": "1000m", "reps": "-", "kg": "", "intensity": "8"},
                       {"id": 0.222, "name": "Sled Push", "meters": "50m", "reps": "-", "kg": "100", "intensity": "8"},
                       {"id": 0.223, "name": "Farmers Carry", "meters": "100m", "reps": "-", "kg": "24", "intensity": "7"}]}]}',
     'Sled leggera per chi la prova la prima volta.')
  ) as w(titolo, sezioni, note)
 where not exists (select 1 from public.workouts x where x.centro_id = d.centro and x.title = w.titolo);

-- ── 5. Rinfresca: workout e prenotazioni da oggi a oggi + 6 ─────────────────
-- Il workout sulle lezioni che non ne hanno (il trigger delle lezioni crea le
-- righe di chi è già prenotato).
update public.centro_lezioni l
   set workout_id = (select x.id from public.workouts x
                      where x.centro_id = d.centro
                        and x.title = case when k.nome = 'Hyrox' then 'Stazioni Hyrox · FT 30′ @8'
                                           else 'WOD del box · EM 20′ @7' end)
  from demo d, public.centro_classi k
 where l.centro_id = d.centro and k.id = l.classe_id
   and l.data between d.oggi and d.oggi + 6
   and l.workout_id is null and not l.annullata;

-- Prenotazioni: gli atleti attivi (non box4, scaduto) a rotazione, da 3 a 6 per
-- lezione CONTANDO quelli già prenotati (così rilanciando non crescono), mai
-- oltre i posti. Il trigger delle prenotazioni crea la riga in athlete_workouts
-- con il workout della lezione.
insert into public.centro_prenotazioni (lezione_id, atleta_id)
select x.lezione, x.atleta
  from (
    select l.id as lezione, t.id as atleta,
           row_number() over (partition by l.id order by md5(l.id::text || t.id::text)) as n,
           least(3 + (abs(hashtext(l.id::text)) % 4), l.posti)
             - (select count(*) from public.centro_prenotazioni p where p.lezione_id = l.id) as quota
      from demo d
      join public.centro_lezioni l on l.centro_id = d.centro
      join public.centro_membri m on m.centro_id = d.centro and m.ruolo = 'atleta'
      join test_atleti t on t.id = m.utente_id
     where l.data between d.oggi and d.oggi + 6 and not l.annullata
       and (m.scadenza is null or m.scadenza >= l.data)
       and not exists (select 1 from public.centro_prenotazioni p where p.lezione_id = l.id and p.atleta_id = t.id)
  ) x
 where x.n <= x.quota
on conflict do nothing;

-- Due lezioni «fatte» nei sette giorni passati (lo Storico non è vuoto): il WOD
-- delle 18:30 degli ultimi due giorni feriali, con box1 e box2.
insert into public.centro_lezioni (classe_id, centro_id, data, ora, durata_min, posti, workout_id)
select k.id, d.centro, g.giorno, k.ora, k.durata_min, k.posti,
       (select x.id from public.workouts x where x.centro_id = d.centro and x.title = 'WOD del box · EM 20′ @7')
  from demo d
  join public.centro_classi k on k.centro_id = d.centro and k.nome = 'WOD' and k.ora = time '18:30'
  cross join lateral (
    select gs::date as giorno from generate_series(d.oggi - 7, d.oggi - 1, interval '1 day') gs
     where extract(isodow from gs) between 1 and 5
     order by gs desc limit 2
  ) g
on conflict (classe_id, data) do nothing;

insert into public.centro_prenotazioni (lezione_id, atleta_id)
select l.id, t.id
  from demo d
  join public.centro_lezioni l on l.centro_id = d.centro and l.data between d.oggi - 7 and d.oggi - 1
  join public.centro_classi k on k.id = l.classe_id and k.nome = 'WOD' and k.ora = time '18:30'
  join test_atleti t on t.email in ('box1@test.pushfit.it', 'box2@test.pushfit.it')
 where l.workout_id is not null
on conflict do nothing;

update public.athlete_workouts aw
   set status = 'completed'
  from demo d, public.centro_lezioni l, test_atleti t
 where aw.lezione_id = l.id and l.centro_id = d.centro and l.data < d.oggi
   and aw.athlete_id = t.id and aw.status is distinct from 'completed';

-- ── 6. Il controllo ──────────────────────────────────────────────────────────
select 'atleti test trovati (devono essere 8)' as cosa, count(*)::text as quanti from test_atleti
union all
select 'iscritti al centro', count(*)::text from public.centro_membri m, demo d
 where m.centro_id = d.centro and m.ruolo = 'atleta'
union all
select 'lezioni dei prossimi 7 giorni', count(*)::text from public.centro_lezioni l, demo d
 where l.centro_id = d.centro and l.data between d.oggi and d.oggi + 6
union all
select '… con il workout', count(*)::text from public.centro_lezioni l, demo d
 where l.centro_id = d.centro and l.data between d.oggi and d.oggi + 6 and l.workout_id is not null
union all
select 'prenotazioni dei prossimi 7 giorni', count(*)::text
  from public.centro_prenotazioni p join public.centro_lezioni l on l.id = p.lezione_id, demo d
 where l.centro_id = d.centro and l.data between d.oggi and d.oggi + 6
union all
select 'lezioni oltre i posti (deve essere 0)', count(*)::text
  from (select l.id from public.centro_lezioni l join public.centro_prenotazioni p on p.lezione_id = l.id, demo d
         where l.centro_id = d.centro group by l.id, l.posti having count(*) > l.posti) z
union all
select 'allenamenti delle lezioni (athlete_workouts)', count(*)::text
  from public.athlete_workouts aw join public.centro_lezioni l on l.id = aw.lezione_id, demo d
 where l.centro_id = d.centro;

commit;
