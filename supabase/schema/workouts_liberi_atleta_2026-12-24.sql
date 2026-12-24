-- ═══════════════════════════════════════════════════════════════════════════
-- L'ATLETA CORREGGE I SUOI ALLENAMENTI LIBERI (24/12/2026) — da applicare a mano
-- 🔴 Prima: controllare che l'URL sia del progetto riyqtcssllupakjtoehj.
--
-- Oggi l'atleta può CREARE un allenamento libero ma non modificarne la riga in
-- `workouts` (policy «workouts modifica staff»): titolo, durata e giorno del
-- workout non cambiano, e la RLS non dà errore, aggiorna zero righe.
--
-- Cosa fa: UNA policy UPDATE in più. Le policy si sommano (OR): quella dello
-- staff resta com'è. ADDITIVA: nessuna tabella, colonna o funzione, nessun dato.
--
-- Cosa può toccare l'atleta: solo le righe che ha creato LUI, autonome
-- (allenamenti liberi e gare: anche le gare aggiunte da lui sono autonome) e
-- non di un centro. Dopo la modifica devono essere ancora così: non può
-- trasformarle in una programmazione, cambiarne l'autore o darle a un centro.
-- Cosa NON cambia: i workout del coach, gli allenamenti liberi che il coach ha
-- inserito al posto suo, e la cancellazione (resta dello staff).
--
-- `= 'true'` e non `::boolean`: la condizione gira anche sulle righe degli
-- altri, e un valore strano in `sections` farebbe fallire l'intera query.
--
-- Vale subito anche per le app già installate: la chiamata la fanno già.
-- Indietro: workouts_liberi_atleta_2026-12-24_indietro.sql
-- Verifica: tools/verifica-liberi.sql
-- ═══════════════════════════════════════════════════════════════════════════

begin;

create policy "workouts modifica liberi propri" on public.workouts
  for update to authenticated
  using      (creato_da = auth.uid()
              and sections ->> 'isAutonomous' = 'true'
              and centro_id is null)
  with check (creato_da = auth.uid()
              and sections ->> 'isAutonomous' = 'true'
              and centro_id is null);

commit;

-- Dopo (devono uscire DUE righe: questa e «workouts modifica staff»):
--   select policyname from pg_policies
--    where schemaname = 'public' and tablename = 'workouts' and cmd = 'UPDATE';
