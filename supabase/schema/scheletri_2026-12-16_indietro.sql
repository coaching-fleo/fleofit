-- Rollback di scheletri_2026-12-16.sql (cancella TUTTI gli scheletri dei coach).
begin;
drop table if exists public.scheletri;
delete from public.funzioni_app where nome = 'scheletri';
commit;
