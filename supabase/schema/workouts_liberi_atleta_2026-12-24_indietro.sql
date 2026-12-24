-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO da supabase/schema/workouts_liberi_atleta_2026-12-24.sql
-- Toglie la policy: l'atleta torna a non poter cambiare titolo e durata, e
-- l'app glielo dice. I dati già corretti restano. ESEGUIBILE così com'è.
-- ═══════════════════════════════════════════════════════════════════════════

begin;
drop policy if exists "workouts modifica liberi propri" on public.workouts;
commit;
