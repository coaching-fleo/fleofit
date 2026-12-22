-- INDIETRO di pdf_coach_campi_2026-12-22.sql. Solo se serve davvero, a mano dal SQL editor.
-- Si perdono i contatti e la scelta sul glossario di tutti i coach; nome e nota restano.
-- L'app nasconde da sola i due campi e i PDF tornano col glossario.
begin;
alter table public.pdf_coach drop column if exists contatti;
alter table public.pdf_coach drop column if exists glossario;
commit;
notify pgrst, 'reload schema';
