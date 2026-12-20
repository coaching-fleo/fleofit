-- Ritorno indietro di tv_sessions_2026-12-19.sql: ripristina la policy unica
-- «Permetti accesso globale a tv_sessions» (lo stato precedente al 19/12/2026).
-- ⚠️ Riapre il buco (lettura/scrittura globale anche da anonimo): usare solo se
--    la nuova policy rompesse la proiezione da una TV.

drop policy if exists "tv_sessions lettura anon"        on public.tv_sessions;
drop policy if exists "tv_sessions lettura staff"       on public.tv_sessions;
drop policy if exists "tv_sessions inserimento anon"    on public.tv_sessions;
drop policy if exists "tv_sessions inserimento staff"   on public.tv_sessions;
drop policy if exists "tv_sessions aggiornamento anon"  on public.tv_sessions;
drop policy if exists "tv_sessions aggiornamento staff" on public.tv_sessions;
drop policy if exists "tv_sessions cancellazione anon"  on public.tv_sessions;
drop policy if exists "tv_sessions cancellazione staff" on public.tv_sessions;

-- Ridà all'anon la lettura di tutte le colonne.
grant select on public.tv_sessions to anon;

create policy "Permetti accesso globale a tv_sessions" on public.tv_sessions
  as permissive for all to public
  using (true) with check (true);
