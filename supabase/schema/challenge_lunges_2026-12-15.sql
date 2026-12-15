-- PUSHFIT CHALLENGE: la seconda stazione diventa «Lunges» a corpo libero
-- (prima «Sandbag Lunges» con 20 kg uomini, 10 kg donne). Solo DATI: nessuna
-- tabella, colonna, funzione o policy. Da eseguire a mano nel SQL editor del
-- progetto di produzione (riyqtcssllupakjtoehj).
-- I workout della challenge GIÀ creati restano come sono (sono storia); i
-- nuovi li scrive `challenge_inizia` leggendo questa riga.
-- Deve coincidere con STAZIONI_CHALLENGE di src/lib/challenge.js: lo controlla
-- challenge.test.js.
update public.challenge set stazioni =
  '{
     "uomo": [
       {"name": "SkiErg",     "meters": "500m"},
       {"name": "Lunges",     "reps": "50"},
       {"name": "Rowing",     "meters": "500m"},
       {"name": "Wall Balls", "reps": "50", "kg": "6"}
     ],
     "donna": [
       {"name": "SkiErg",     "meters": "500m"},
       {"name": "Lunges",     "reps": "50"},
       {"name": "Rowing",     "meters": "500m"},
       {"name": "Wall Balls", "reps": "50", "kg": "4"}
     ]
   }'::jsonb
where nome = 'PUSHFIT CHALLENGE';

-- Verifica: deve tornare due righe con «Lunges».
select sesso, s ->> 'name' as nome, s ->> 'reps' as reps, s ->> 'kg' as kg
  from public.challenge, jsonb_each(stazioni) as x(sesso, lista), jsonb_array_elements(lista) as s
 where nome = 'PUSHFIT CHALLENGE' and s ->> 'name' ilike '%lunge%';
