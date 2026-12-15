-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO da supabase/schema/challenge_primo_2026-12-15.sql
-- Toglie la funzione. L'app, senza, non colora più niente di fucsia (il
-- cronometro funziona come prima). ESEGUIBILE così com'è, in una transazione.
-- ═══════════════════════════════════════════════════════════════════════════

begin;
drop function if exists public.challenge_parziali_primo(text);
commit;

-- Dopo (deve stampare ZERO righe):
--   select proname from pg_proc where proname = 'challenge_parziali_primo';
