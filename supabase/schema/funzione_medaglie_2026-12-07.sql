-- Medaglie (07/12/2026, docs/memoria/medaglie.md): l'interruttore in funzioni_app.
-- ⚠️ Da eseguire A MANO dal SQL editor. Prima controllare che l'URL sia il progetto
--    di produzione `riyqtcssllupakjtoehj`.
-- Non è una migrazione: nessuna tabella, nessuna policy, solo una riga di dati.
-- 'admin' = le vedono solo gli admin (per provarle); 'tutti' quando si decide di accenderle.
insert into public.funzioni_app (nome, stato)
values ('medaglie', 'admin')
on conflict (nome) do nothing;

-- Verifica
select nome, stato from public.funzioni_app where nome = 'medaglie';
