-- Dati INVENTATI per lo staging del Piano IA (pushfit-staging, wzjbdkbgjarajtgvomvs).
-- 🔴 MAI sul database vero: lo applica solo tools/staging/dati-inventati.sh, che
--    controlla la stringa di connessione prima di partire.
--
-- Chi c'è (tutte le email finiscono in @pushfit.test, dominio riservato: nessuna
-- mail parte davvero):
--   sistema@pushfit.test          admin  — il «coach di sistema» PUSHFIT
--   coach1/2/3@pushfit.test       coach  — tre coach del team, finti
--   atleta01…10@pushfit.test      atleti — 4 a coach1, 3 a coach2, 3 a coach3
-- La password è la stessa per tutti e arriva da fuori (:'password'): lo script la
-- genera e la salva in tools/staging/out/, esclusa da git.
--
-- Ogni atleta è un CASO per il riassunto del Piano IA (src/lib/pianoIA/riassunto.js):
--   01 Giulia  costante, RPE nella norma            06 Davide  nessuna seduta fatta
--   02 Marco   RPE 9–10 su sedute da @7 (rpe_alto)  07 Chiara  costante, solo corsa
--   03 Sara    «Come stai» basso (come_stai_basso)  08 Paolo   note senza RPE
--   04 Luca    ultime due saltate (due_saltate)     09 Anna    avanzata, carichi alti
--   05 Elena   dolore nell'ultima nota (dolore)     10 Matteo  principiante, poche sedute
--
-- Si può rilanciare: prima cancella tutto ciò che è @pushfit.test.
-- Gli id sono fissi (md5 dell'email), così i rilanci danno sempre gli stessi.

begin;

-- ── 0. Pulizia dei dati inventati precedenti ────────────────────────────────
create temporary table finti on commit drop as
  select id from auth.users where email like '%@pushfit.test';

delete from public.athlete_workouts where athlete_id in (select id from finti);
delete from public.workouts         where creato_da in (select id from finti)
                                       or athlete_id in (select id from finti);
delete from public.cestino_workout  where true;   -- lo riempie il trigger sul delete qui sopra
delete from public.come_stai        where athlete_id in (select id from finti);
delete from public.coach_atleti     where athlete_id in (select id from finti)
                                       or coach_id  in (select id from finti);
delete from public.invitation_codes where used_by in (select id from finti)
                                       or created_by in (select id from finti);
delete from public.athletes         where id in (select id from finti);
delete from public.staff            where email like '%@pushfit.test';
delete from auth.identities         where user_id in (select id from finti);
delete from auth.users              where id in (select id from finti);

-- ── 1. Persone ───────────────────────────────────────────────────────────────
create temporary table persone (
  n int, email text, nome text, cognome text, ruolo text, coach text,
  nascita date, peso numeric, altezza numeric
) on commit drop;

insert into persone values
  ( 0, 'sistema@pushfit.test',   'PUSHFIT', 'Sistema',  'admin',  null,  null,         null, null),
  ( 0, 'coach1@pushfit.test',    'Coach',   'Uno',      'coach',  null,  null,         null, null),
  ( 0, 'coach2@pushfit.test',    'Coach',   'Due',      'coach',  null,  null,         null, null),
  ( 0, 'coach3@pushfit.test',    'Coach',   'Tre',      'coach',  null,  null,         null, null),
  ( 1, 'atleta01@pushfit.test',  'Giulia',  'Ferri',    'athlete','coach1@pushfit.test', '1994-03-12', 61, 168),
  ( 2, 'atleta02@pushfit.test',  'Marco',   'Bassi',    'athlete','coach1@pushfit.test', '1989-07-02', 82, 181),
  ( 3, 'atleta03@pushfit.test',  'Sara',    'Conti',    'athlete','coach1@pushfit.test', '1998-11-25', 57, 163),
  ( 4, 'atleta04@pushfit.test',  'Luca',    'Riva',     'athlete','coach1@pushfit.test', '1991-01-30', 76, 177),
  ( 5, 'atleta05@pushfit.test',  'Elena',   'Marini',   'athlete','coach2@pushfit.test', '1986-05-18', 64, 170),
  ( 6, 'atleta06@pushfit.test',  'Davide',  'Greco',    'athlete','coach2@pushfit.test', '2001-09-09', 70, 175),
  ( 7, 'atleta07@pushfit.test',  'Chiara',  'Fontana',  'athlete','coach2@pushfit.test', '1993-02-14', 55, 160),
  ( 8, 'atleta08@pushfit.test',  'Paolo',   'Neri',     'athlete','coach3@pushfit.test', '1979-12-03', 85, 183),
  ( 9, 'atleta09@pushfit.test',  'Anna',    'Galli',    'athlete','coach3@pushfit.test', '1990-06-21', 63, 172),
  (10, 'atleta10@pushfit.test',  'Matteo',  'Villa',    'athlete','coach3@pushfit.test', '2004-04-04', 68, 174);

create temporary table uid on commit drop as
  select email, md5('pushfit-staging:' || email)::uuid as id from persone;

-- Utenti di accesso (email + password, già confermati).
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
       p.email, extensions.crypt(:'password', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb,
       jsonb_build_object('full_name', p.nome || ' ' || p.cognome),
       now(), now(), '', '', '', ''
from persone p join uid u using (email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data,
                             last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', p.email, 'email_verified', true),
       now(), now(), now()
from persone p join uid u using (email);

-- Staff.
insert into public.staff (email, ruolo)
select email, ruolo from persone where ruolo in ('admin', 'coach');

-- Atleti, con il codice invito «usato» (senza, l'app li butta fuori) e il loro coach.
insert into public.athletes (id, name, surname, birth_date, weight, height, created_at)
select u.id, p.nome, p.cognome, p.nascita, p.peso, p.altezza, now() - interval '35 days'
from persone p join uid u using (email) where p.ruolo = 'athlete';

insert into public.invitation_codes (id, code, created_by, used_at, used_by, used_by_email, is_active)
select 900000 + p.n, 'STAGING' || lpad(p.n::text, 2, '0'), c.id,
       now() - interval '35 days', u.id, p.email, false
from persone p join uid u using (email) join uid c on c.email = p.coach
where p.ruolo = 'athlete';

insert into public.coach_atleti (athlete_id, coach_id)
select u.id, c.id
from persone p join uid u using (email) join uid c on c.email = p.coach
where p.ruolo = 'athlete';

-- ── 2. Le ultime 4 settimane: lunedì, mercoledì, venerdì ────────────────────
-- Il mercoledì è corsa, lunedì e venerdì Hyrox; Chiara (07) solo corsa.
-- Le sedute da oggi in poi restano «pending».
create temporary table sedute on commit drop as
select p.n, u.id as atleta, c.id as coach, s.settimana, s.giorno,
       (date_trunc('week', current_date)::date - 7 * s.settimana + (s.giorno - 1)) as data,
       case when p.n = 7 or s.giorno = 3 then 'Running' else 'Hyrox' end as categoria,
       -- settimana 0 = questa, 3 = tre settimane fa: l'intensità sale verso oggi (6 → 7)
       (6 + (3 - s.settimana) / 2)::int as intensita
from persone p
join uid u using (email)
join uid c on c.email = p.coach
cross join (select w as settimana, g as giorno
            from generate_series(0, 3) w, unnest(array[1, 3, 5]) g) s
where p.ruolo = 'athlete'
  and not (p.n = 10 and s.giorno = 3);           -- Matteo: due sedute a settimana

alter table sedute add column workout uuid default gen_random_uuid();

insert into public.workouts (id, title, date, athlete_id, sections, coach_notes, creato_da)
select s.workout,
       case s.categoria
         when 'Hyrox' then 'Motore Hyrox · EM+FT 50′ @' || s.intensita
         else 'Ripetute medie · RIP 45′ @' || s.intensita
       end,
       s.data, s.atleta,
       case s.categoria
         when 'Hyrox' then jsonb_build_object(
           'category', 'Hyrox', 'intensity', s.intensita::text,
           'blocks', jsonb_build_array(
             jsonb_build_object('id', 0.11, 'type', 'WarmUp', 'params', jsonb_build_object('duration', '10:00'),
               'exercises', jsonb_build_array(jsonb_build_object('id', 0.12, 'name', 'Run', 'meters', '1000m', 'reps', '-', 'kg', '', 'intensity', '4'))),
             jsonb_build_object('id', 0.21, 'type', 'EMOM', 'params', jsonb_build_object('interval', '1:00', 'rounds', '16'),
               'exercises', jsonb_build_array(
                 jsonb_build_object('id', 0.22, 'name', 'Wall Balls', 'reps', '15', 'meters', '-', 'kg', case when s.n = 9 then '9' else '6' end, 'intensity', s.intensita::text),
                 jsonb_build_object('id', 0.23, 'name', 'SkiErg', 'meters', '200m', 'reps', '-', 'kg', '', 'intensity', s.intensita::text))),
             jsonb_build_object('id', 0.31, 'type', 'For Time', 'params', jsonb_build_object('timecap', '20:00'),
               'exercises', jsonb_build_array(
                 jsonb_build_object('id', 0.32, 'name', 'Sled Push', 'meters', '50m', 'reps', '-', 'kg', case when s.n = 9 then '152' else '102' end, 'intensity', s.intensita::text),
                 jsonb_build_object('id', 0.33, 'name', 'Run', 'meters', '1000m', 'reps', '-', 'kg', '', 'intensity', s.intensita::text))),
             jsonb_build_object('id', 0.41, 'type', 'Cash Out', 'params', jsonb_build_object('rounds', '1'),
               'exercises', jsonb_build_array(jsonb_build_object('id', 0.42, 'name', 'Burpee Broad Jumps', 'meters', '40m', 'reps', '-', 'kg', '', 'intensity', '6')))))
         else jsonb_build_object(
           'category', 'Running', 'intensity', s.intensita::text,
           'steps', jsonb_build_array(
             jsonb_build_object('id', 0.51, 'type', 'warmup', 'duration', '15 min', 'pace', 'Z2', 'paceMin', 'Z2', 'paceMax', '-', 'intensity', '4'),
             jsonb_build_object('id', 0.52, 'type', 'repeat', 'rounds', '6',
               'runDuration', '1 km', 'runPace', 'Z4', 'runPaceMin', 'Z4', 'runPaceMax', '-', 'runIntensity', s.intensita::text,
               'recDuration', '2 min', 'recPace', 'Camminata', 'recPaceMin', 'Camminata', 'recPaceMax', '-', 'recIntensity', '2'),
             jsonb_build_object('id', 0.53, 'type', 'cooldown', 'duration', '10 min', 'pace', 'Z1', 'paceMin', 'Z1', 'paceMax', '-', 'intensity', '2')))
       end,
       null, s.coach
from sedute s;

-- Lo stato di ogni seduta, secondo il caso dell'atleta.
insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date, notes)
select s.atleta, s.workout,
       case
         when s.data >= current_date                         then 'pending'
         when s.n = 6                                        then 'pending'      -- Davide: mai fatta
         when s.n = 4 and s.data >= current_date - 6         then 'pending'      -- Luca: ultime saltate
         when s.n = 10 and s.settimana in (1, 2)             then 'pending'      -- Matteo: due settimane vuote
         else 'completed'
       end,
       case
         when s.data >= current_date or s.n = 6
           or (s.n = 4 and s.data >= current_date - 6)
           or (s.n = 10 and s.settimana in (1, 2))           then null
         else s.data
       end,
       case
         when s.data >= current_date or s.n = 6
           or (s.n = 4 and s.data >= current_date - 6)
           or (s.n = 10 and s.settimana in (1, 2))           then null
         when s.n = 8 then 'Fatto tutto, buone sensazioni.'                       -- Paolo: senza RPE
         when s.n = 2 then '[RPE: ' || (9 + (s.giorno = 5)::int) || '/10]' || chr(10) || 'Durissima, ho finito a fatica.'
         when s.n = 5 and s.data = (                       -- Elena: l'ultima fatta
                select max(x.data) from sedute x
                where x.n = 5 and x.data < current_date)
              then '[RPE: 7/10]' || chr(10) || 'Ho sentito una fitta al ginocchio destro sugli affondi.'
         else '[RPE: ' || least(10, s.intensita + (s.n % 2)) || '/10]' || chr(10) || 'Ok.'
       end
from sedute s;

-- ── 3. «Come stai oggi» negli ultimi 10 giorni (5 = la cosa buona) ──────────
insert into public.come_stai (athlete_id, giorno, sonno, energia, dolori, stress)
select u.id, current_date - d,
       case when p.n = 3 then 2 else 4 end,
       case when p.n = 3 then 1 else 3 + (d % 2) end,
       case when p.n = 5 and d < 3 then 2 else 5 end,
       case when p.n = 3 then 2 else 4 end
from persone p join uid u using (email)
cross join generate_series(0, 9) d
where p.ruolo = 'athlete'
  and p.n <> 6;                                    -- Davide non l'ha mai compilato

commit;

-- Riepilogo.
select (select count(*) from auth.users where email like '%@pushfit.test') as utenti,
       (select count(*) from public.staff where email like '%@pushfit.test') as staff,
       (select count(*) from public.athletes) as atleti,
       (select count(*) from public.workouts) as workout,
       (select count(*) from public.athlete_workouts where status = 'completed') as fatte,
       (select count(*) from public.come_stai) as come_stai;
