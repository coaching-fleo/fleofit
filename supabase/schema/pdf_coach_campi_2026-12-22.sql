-- ═══════════════════════════════════════════════════════════════════════════
-- pdf_coach — due campi in più: i contatti e il glossario
-- Scritta il 22/12/2026 · sì ESPLICITO del committente in sessione, lo stesso
-- giorno («Sì, procedi»). Trentottesima eccezione allo schema congelato
-- (CLAUDE.md §0, regola 0-bis). Da applicare A MANO dal SQL editor, controllando
-- che l'URL sia quello di produzione (riyqtcssllupakjtoehj).
--
-- ADDITIVA: due colonne su una tabella che c'è già. Le policy restano quelle
-- (valgono per riga). Le app già sugli Store leggono e scrivono solo le colonne
-- vecchie: non se ne accorgono, e un loro salvataggio non cancella i campi nuovi.
--
-- Si può eseguire più volte senza danno.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

alter table public.pdf_coach
  add column if not exists contatti text
    check (contatti is null or char_length(btrim(contatti)) between 1 and 100);

-- true = il glossario c'è, come in tutti i PDF fino a oggi.
alter table public.pdf_coach
  add column if not exists glossario boolean not null default true;

commit;

-- La REST vede subito le colonne nuove.
notify pgrst, 'reload schema';

-- Per verificare (una riga per colonna: contatti YES, glossario NO / true):
select column_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'pdf_coach'
  and column_name in ('contatti', 'glossario')
order by column_name;
