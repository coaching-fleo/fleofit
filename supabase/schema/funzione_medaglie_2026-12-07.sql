-- Medaglie (07/12/2026, docs/memoria/medaglie.md): l'interruttore in funzioni_app.
-- ⚠️ Da eseguire A MANO dal SQL editor. Prima controllare che l'URL sia il progetto
--    di produzione `riyqtcssllupakjtoehj`.
-- Non è una migrazione: nessuna tabella, nessuna policy, solo una riga di dati.
-- 'tutti' (deciso dal committente il 07/12/2026): con 'admin' il lato atleta non lo vedrebbe nessuno,
-- perché un admin in «Simula atleta» ha il ruolo 'athlete' (docs/memoria/medaglie.md).
-- Se la riga esiste già (per esempio 'admin'), la porta a 'tutti'.
insert into public.funzioni_app (nome, stato)
values ('medaglie', 'tutti')
on conflict (nome) do update set stato = excluded.stato;

-- Verifica
select nome, stato from public.funzioni_app where nome = 'medaglie';
