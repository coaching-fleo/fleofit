-- ═══════════════════════════════════════════════════════════════════════════
-- pdf_coach — il testo del glossario scritto dal coach
-- Scritta il 22/12/2026 · sì ESPLICITO del committente in sessione, lo stesso
-- giorno («Anche il testo»). Trentanovesima eccezione allo schema congelato
-- (CLAUDE.md §0, regola 0-bis). Da applicare A MANO dal SQL editor, controllando
-- che l'URL sia quello di produzione (riyqtcssllupakjtoehj).
--
-- ADDITIVA: una colonna, nessuna policy. null = le spiegazioni di sempre.
-- Quello che si cambia per il singolo workout NON sta qui: è in
-- `workouts.sections.pdf`, che non chiede migrazioni.
-- Si può eseguire più volte senza danno.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

alter table public.pdf_coach
  add column if not exists glossario_testo text
    check (glossario_testo is null or char_length(btrim(glossario_testo)) between 1 and 1500);

commit;

notify pgrst, 'reload schema';

-- Per verificare (una riga: glossario_testo, YES, null):
select column_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'pdf_coach' and column_name = 'glossario_testo';
