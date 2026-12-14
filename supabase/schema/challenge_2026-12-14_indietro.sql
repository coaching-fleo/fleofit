-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO da supabase/schema/challenge_2026-12-14.sql
-- Toglie tutto quello che la migrazione della PUSHFIT CHALLENGE ha aggiunto.
-- ESEGUIBILE così com'è, in una transazione (o passa tutto, o niente).
--
-- La migrazione è additiva: non c'è niente di com'era prima da rimettere.
-- ⚠️ Cancella i tempi di TUTTI (anche quelli degli ospiti scritti a mano) e le
-- scelte nome/iniziali. Prima, se servono, si esportano:
--   select * from public.challenge_risultati;  select * from public.challenge_persone;
-- I workout «PUSHFIT CHALLENGE» già creati e le loro assegnazioni RESTANO: sono
-- Hyrox normali nel calendario di chi li ha fatti (sections.challenge viene
-- ignorato dalle app che non hanno più la funzione accesa).
--
-- Prima si spegne l'interruttore (riga tolta = spenta): l'app smette di
-- chiamare le funzioni. Poi le funzioni, poi le tabelle (il trigger va via con
-- challenge_risultati), infine la funzione del trigger.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

delete from public.funzioni_app where nome = 'challenge';

drop function if exists public.challenge_classifica(text);
drop function if exists public.challenge_mia_scelta(text, boolean);
drop function if exists public.challenge_salva(uuid, integer, jsonb);
drop function if exists public.challenge_inizia(text);
drop function if exists public.challenge_accesa();

drop table if exists public.challenge_risultati;
drop table if exists public.challenge_persone;
drop table if exists public.challenge;

drop function if exists public.challenge_risultati_regole();

commit;

-- Dopo, per verificare (deve stampare ZERO righe):
--   select tablename from pg_tables where tablename like 'challenge%'
--   union all select proname from pg_proc where proname like 'challenge%';
