-- ═════════════════════════════════════════════════════════════════════════════
-- Toglie il centro demo «PUSHFIT Demo Box» e i profili degli atleti test
-- (account @test.pushfit.it), creati da tools/centro-demo.sql.
--
-- Solo DATI. Da eseguire a mano nel SQL editor di PRODUZIONE (URL con
-- riyqtcssllupakjtoehj). Non è reversibile: per riaverli si rilancia
-- tools/centro-demo.sql (i dati tornano nuovi, non quelli di prima).
--
-- Si FERMA, senza toccare niente, se nel centro c'è un atleta che non è
-- @test.pushfit.it (una persona vera entrata con un invito del Demo Box):
-- prima lo si toglie dal centro dall'app.
--
-- I workout cancellati passano dal cestino (trigger `cestino_copia`): il
-- segnaposto (senza autore) resta 14 giorni nel cestino degli admin, i workout
-- del centro in quello di admin@pushfit.it. Non vanno ripristinati.
-- I workout nati dall'app durante una demo (copie fatte assegnando un workout
-- non del centro) restano come workout di admin@pushfit.it: si tolgono a mano.
--
-- Gli ACCOUNT in Authentication restano: li cancelli a mano da Supabase →
-- Authentication → Users (box1…box8@test.pushfit.it). Finché restano, chi
-- entra con uno di loro trova l'app senza profilo.
-- ═════════════════════════════════════════════════════════════════════════════

begin;

create temp table demo on commit drop as
select c.id as centro, c.segnaposto_id as segnaposto
  from public.centri c
  join auth.users u on u.id = c.titolare_id and lower(u.email) = 'admin@pushfit.it'
 where c.nome = 'PUSHFIT Demo Box';

create temp table test_atleti on commit drop as
select u.id from auth.users u where lower(u.email) like '%@test.pushfit.it';

do $$
begin
  if exists (select 1 from public.centro_membri m join demo d on d.centro = m.centro_id
              where m.ruolo = 'atleta' and m.utente_id not in (select id from test_atleti))
     or exists (select 1 from public.athlete_workouts aw
                  join public.centro_lezioni l on l.id = aw.lezione_id
                  join demo d on d.centro = l.centro_id
                 where aw.athlete_id not in (select id from test_atleti)) then
    raise exception 'Nel PUSHFIT Demo Box c''è un atleta che non è @test.pushfit.it: toglilo dal centro dall''app, poi rilancia. Non ho toccato niente.';
  end if;
end $$;

-- Le righe delle lezioni prima (la chiave verso le lezioni è `restrict`).
delete from public.athlete_workouts aw
 using public.centro_lezioni l, demo d
 where aw.lezione_id = l.id and l.centro_id = d.centro;

-- Il centro porta via membri, classi, lezioni, prenotazioni e inviti (cascade).
-- Il segnaposto è `restrict` dal centro: si stacca, poi si cancella.
update public.centri c set segnaposto_id = null from demo d where c.id = d.centro;
delete from public.centri c using demo d where c.id = d.centro;
delete from public.workouts w using demo d where w.id = d.segnaposto;
-- I workout del centro restano orfani (`centro_id` a null): via anche loro.
delete from public.workouts w
 where w.centro_id is null
   and w.title in ('WOD del box · EM 20′ @7', 'Stazioni Hyrox · FT 30′ @8')
   and w.creato_da = (select id from auth.users where lower(email) = 'admin@pushfit.it')
   and not exists (select 1 from public.athlete_workouts aw where aw.workout_id = w.id or aw.workout_lezione = w.id);

-- I profili test (portano via coach_atleti e le loro righe, in cascade).
delete from public.athletes a using test_atleti t where a.id = t.id;

select 'centri demo rimasti (deve essere 0)' as cosa, count(*)::text as quanti
  from public.centri c join auth.users u on u.id = c.titolare_id
 where c.nome = 'PUSHFIT Demo Box' and lower(u.email) = 'admin@pushfit.it'
union all
select 'profili test rimasti (deve essere 0)', count(*)::text
  from public.athletes a join auth.users u on u.id = a.id where lower(u.email) like '%@test.pushfit.it';

commit;
