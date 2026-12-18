-- Rollback di scheletri_2026-12-16.sql (cancella TUTTI gli scheletri dei coach).
--
-- Attenzione: non tocca i workout già assegnati: le copie create da «Assegna» tengono il
-- segno `sections.scheletro` e restano FUORI dall'archivio del coach (e dalla
-- scelta per la TV) anche dopo questo rollback, come con l'interruttore spento:
-- il filtro (`fuoriDallArchivioCoach`, `senzaCopie`) non dipende né dalla
-- tabella né dall'interruttore. L'atleta le vede comunque. Docs:
-- docs/memoria/scheletri.md, «Il segno `sections.scheletro`».
begin;
drop table if exists public.scheletri;
delete from public.funzioni_app where nome = 'scheletri';
commit;
