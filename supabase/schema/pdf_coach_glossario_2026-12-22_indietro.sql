-- INDIETRO di pdf_coach_glossario_2026-12-22.sql. Solo se serve davvero, a mano dal SQL editor.
-- Si perdono i glossari scritti dai coach: i PDF tornano alle spiegazioni di sempre.
begin;
alter table public.pdf_coach drop column if exists glossario_testo;
commit;
notify pgrst, 'reload schema';
