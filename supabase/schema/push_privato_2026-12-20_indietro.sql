-- ═══════════════════════════════════════════════════════════════════════════
-- Indietro di push_privato_2026-12-20.sql: rimette le policy di prima.
-- 🔴 Riapre la lettura di tutti i token push a chiunque abbia un account: solo
-- se la migrazione ha rotto le notifiche e serve tempo per capire perché.
-- 🔴 Controllare che l'URL del SQL editor sia del progetto riyqtcssllupakjtoehj.
-- L'app nuova funziona lo stesso: senza la funzione torna all'upsert diretto.
-- ═══════════════════════════════════════════════════════════════════════════

drop function if exists public.push_registra(text, text, text);

grant all on public.push_subscriptions to anon;

create policy "Enable all operations for authenticated users" on public.push_subscriptions
  to authenticated using (true) with check (true);

create policy "Admins can view all subscriptions" on public.push_subscriptions
  for select to authenticated
  using ((auth.jwt() ->> 'email') = any (array['coaching@federicoleo.it', 'alessandro.patrone@hotmail.it', 'federico_leo@hotmail.it', 'federico.leo88@gmail.com']));
