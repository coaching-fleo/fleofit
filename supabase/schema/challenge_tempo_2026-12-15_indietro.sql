-- Torna indietro da challenge_tempo_2026-12-15.sql: toglie il trigger, la
-- funzione e `fatto_ms` dai workout della challenge (che tornano a contare 30
-- minuti, il time cap). Da eseguire a mano nel SQL editor del progetto di
-- produzione (riyqtcssllupakjtoehj).
-- ⚠️ L'update fa scattare garmin_invii_workout, come all'andata.

begin;

drop trigger if exists challenge_tempo_sul_workout on public.challenge_risultati;
drop function if exists public.challenge_tempo_sul_workout();

update public.workouts w
   set sections = w.sections #- '{blocks,0,fatto_ms}'
 where w.sections ? 'challenge'
   and w.sections -> 'blocks' -> 0 ? 'fatto_ms';

commit;
