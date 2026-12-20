-- ═══════════════════════════════════════════════════════════════════════════
-- Indietro di tv_privata_2026-12-20.sql (tempo 1): torna allo stato lasciato
-- da tv_sessions_2026-12-19.sql (le policy divise per comando, `athlete_id`
-- nascosto all'anon) e rimette «workouts lettura TV».
-- 🔴 Riapre sessioni TV e workout in onda a chi non ha account: solo se la TV
-- non funziona più e serve tempo per capire perché.
-- 🔴 Controllare che l'URL del SQL editor sia del progetto riyqtcssllupakjtoehj.
-- La TV nuova funziona lo stesso: senza `tv_apri` torna al percorso di prima.
-- Per tornare ancora più indietro (prima del 19/12): tv_sessions_2026-12-19_indietro.sql.
-- ═══════════════════════════════════════════════════════════════════════════

drop trigger if exists tv_sessions_controllo on public.tv_sessions;
drop function if exists public.tv_sessions_controllo();
drop function if exists public.tv_collega(text, uuid);
drop function if exists public.tv_scollega(text);
drop function if exists public.tv_apri(text, text);
drop function if exists public.tv_stato(text, text);
drop function if exists public.tv_chiudi(text, text);
drop function if exists public.tv_posso_mandare(uuid);
drop table if exists public.tv_segreti;

-- Le quattro policy «staff» restano come sono (sono quelle del 19/12).
-- Le quattro «anon» del 19/12:
grant select (code, workout_id, updated_at) on public.tv_sessions to anon;
grant insert, update, delete on public.tv_sessions to anon;

create policy "tv_sessions lettura anon" on public.tv_sessions
  as permissive for select to anon using (true);
create policy "tv_sessions inserimento anon" on public.tv_sessions
  as permissive for insert to anon with check (workout_id is null and athlete_id is null);
create policy "tv_sessions aggiornamento anon" on public.tv_sessions
  as permissive for update to anon using (true) with check (workout_id is null and athlete_id is null);
create policy "tv_sessions cancellazione anon" on public.tv_sessions
  as permissive for delete to anon using (true);

create policy "workouts lettura TV" on public.workouts
  for select to anon
  using (exists (select 1 from public.tv_sessions t where t.workout_id = workouts.id));
