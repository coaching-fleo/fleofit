  -- La durata vera sugli allenamenti liberi nati dall'orologio (27/12/2026).
  --
  -- Fino al 27/12/2026 il server li creava senza `sections.durataMin`, e l'app
  -- mostrava «Durata stimata ≈45′ · Correggi» pur avendo il tempo dell'orologio.
  -- Quelli nuovi la portano già (`creaLibero` di `_shared/completaAttivita.ts`);
  -- questo sistema quelli già salvati. Si esegue UNA volta, a mano, dal SQL
  -- editor di produzione (riyqtcssllupakjtoehj). Solo dati: nessuna tabella,
  -- colonna o policy. Rieseguirlo non fa danni: tocca solo chi non ha una durata,
  -- quindi quelle corrette a mano restano come sono.
  
  with tempi as (
    select athlete_workout_id, durata_s from public.garmin_attivita
    union all
    select athlete_workout_id, durata_s from public.apple_attivita
  ), minuti as (
    select aw.workout_id, round(max(t.durata_s) / 60.0)::int as min
    from tempi t
    join public.athlete_workouts aw on aw.id = t.athlete_workout_id
    where t.durata_s > 0
    group by aw.workout_id
  )
  update public.workouts w
  set sections = w.sections || jsonb_build_object('durataMin', m.min)
  from minuti m
  where m.workout_id = w.id
    and m.min between 1 and 779 -- il massimo delle ruote (MINUTI_MASSIMI)
    and (w.sections->>'daGarmin' = 'true' or w.sections->>'daApple' = 'true')
    and w.sections->>'durataMin' is null
  returning w.date, w.title, w.sections->>'durataMin' as minuti;
