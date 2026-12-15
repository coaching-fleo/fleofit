-- PUSHFIT CHALLENGE: le Lunges tornano coi chili, 20 kg uomini e 10 kg donne
-- (correzione del committente, 15/12/2026: «gli affondi sono coi chili»).
-- Il nome resta «Lunges». Corregge challenge_lunges_2026-12-15.sql, che le
-- aveva messe a corpo libero. Solo DATI: nessuna tabella, colonna, funzione o
-- policy. Da eseguire a mano nel SQL editor del progetto di produzione
-- (riyqtcssllupakjtoehj).
-- Deve coincidere con STAZIONI_CHALLENGE di src/lib/challenge.js: lo controlla
-- challenge.test.js.
update public.challenge set stazioni =
  '{
     "uomo": [
       {"name": "SkiErg",     "meters": "500m"},
       {"name": "Lunges",     "reps": "50", "kg": "20"},
       {"name": "Rowing",     "meters": "500m"},
       {"name": "Wall Balls", "reps": "50", "kg": "6"}
     ],
     "donna": [
       {"name": "SkiErg",     "meters": "500m"},
       {"name": "Lunges",     "reps": "50", "kg": "10"},
       {"name": "Rowing",     "meters": "500m"},
       {"name": "Wall Balls", "reps": "50", "kg": "4"}
     ]
   }'::jsonb
where nome = 'PUSHFIT CHALLENGE';

-- I tentativi creati mentre le Lunges erano a corpo libero (oggi) riprendono
-- i chili del loro sesso. Tocca solo i workout della challenge con «Lunges»
-- senza `kg`. ⚠️ Fa scattare garmin_invii_workout: i tentativi ancora da fare
-- vengono rimandati all'orologio coi chili giusti. Rieseguito, non tocca niente.
update public.workouts w
   set sections = jsonb_set(w.sections, '{blocks,0,exercises}', (
         select jsonb_agg(
                  case when e ->> 'name' = 'Lunges' and coalesce(e ->> 'kg', '') = ''
                       then e || jsonb_build_object('kg', case w.sections ->> 'sesso' when 'donna' then '10' else '20' end)
                       else e end
                  order by n)
           from jsonb_array_elements(w.sections -> 'blocks' -> 0 -> 'exercises') with ordinality as x(e, n)))
 where w.sections ? 'challenge'
   and exists (select 1 from jsonb_array_elements(w.sections -> 'blocks' -> 0 -> 'exercises') e
                where e ->> 'name' = 'Lunges' and coalesce(e ->> 'kg', '') = '');

-- Controllo: deve dare due righe, 20 per uomo e 10 per donna.
-- select s.k as sesso, e ->> 'kg' as kg
--   from public.challenge c, jsonb_each(c.stazioni) s(k, v), jsonb_array_elements(s.v) e
--  where c.nome = 'PUSHFIT CHALLENGE' and e ->> 'name' = 'Lunges';
