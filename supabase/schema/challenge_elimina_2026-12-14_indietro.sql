-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO da supabase/schema/challenge_elimina_2026-12-14.sql
-- Toglie le due funzioni (e quella d'appoggio). I tempi già eliminati NON
-- tornano. L'app, senza le funzioni, nasconde di nuovo il tasto «Elimina».
-- ESEGUIBILE così com'è, in una transazione.
-- ═══════════════════════════════════════════════════════════════════════════

begin;
drop function if exists public.challenge_elimina(uuid);
drop function if exists public.challenge_eliminabili();
drop function if exists public.challenge_utente_admin(uuid);
commit;

-- Dopo (deve stampare ZERO righe):
--   select proname from pg_proc
--    where proname in ('challenge_utente_admin', 'challenge_eliminabili', 'challenge_elimina');
