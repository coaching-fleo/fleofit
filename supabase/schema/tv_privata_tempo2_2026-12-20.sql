-- ═══════════════════════════════════════════════════════════════════════════
-- tv_privata — TEMPO 2 di 2. ⛔ DA NON APPLICARE ORA.
--
-- Si applica quando le app che aggiornano `tv_sessions` direttamente (fino
-- alla 1.2.9 compresa) non sono più in uso: cioè quando la versione minima
-- (aggiornamento obbligatorio) è almeno quella che porta `tv_collega`.
-- Serve un nuovo sì esplicito del committente (regola 0-bis).
-- 🔴 Prima: controllare che l'URL del SQL editor sia del progetto
-- riyqtcssllupakjtoehj, e che il tempo 1 sia già applicato.
--
-- Toglie a chi ha l'accesso lettura, scrittura e cancellazione dirette di
-- `tv_sessions`: dopo il tempo 1 chiunque abbia un account vede ancora tutte le
-- sessioni aperte e può cambiare o togliere il workout sulla TV di un altro
-- (solo con un workout che può leggere, grazie al trigger). Dopo, si passa solo
-- dalle funzioni.
--
-- Indietro: si rimettono le quattro policy «staff» del tempo 1 (§6) e il grant.
-- ═══════════════════════════════════════════════════════════════════════════

drop policy if exists "tv_sessions lettura staff" on public.tv_sessions;
drop policy if exists "tv_sessions inserimento staff" on public.tv_sessions;
drop policy if exists "tv_sessions aggiornamento staff" on public.tv_sessions;
drop policy if exists "tv_sessions cancellazione staff" on public.tv_sessions;
revoke all on public.tv_sessions from authenticated;
