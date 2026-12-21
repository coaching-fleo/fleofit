-- Torna indietro da soglie_atleta_2026-12-21.sql: cancella la tabella (con le
-- sue policy e il trigger) e le soglie scritte dai coach. L'analisi della corsa
-- torna da sola alle stime. La voce `soglie_atleta:athlete_id` del backup può
-- restare: il job salta le tabelle che non esistono.
drop table if exists public.soglie_atleta;
drop function if exists public.soglie_atleta_firma();
