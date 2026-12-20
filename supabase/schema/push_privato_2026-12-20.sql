-- ═══════════════════════════════════════════════════════════════════════════
-- push_privato — i token delle notifiche li legge solo chi li possiede
-- Scritta il 20/12/2026 · sì del committente in sessione (controllo privacy:
-- «Sì, procedi» alla migrazione per token push, sessioni TV e canali in
-- diretta). TRENTAQUATTRESIMA eccezione alla regola 0-bis di CLAUDE.md §0.
--
-- 🔴 Prima di eseguirla: controllare che l'URL del SQL editor sia del progetto
-- di produzione riyqtcssllupakjtoehj. Si applica A MANO.
-- 🔴 Ordine: PRIMA si pubblica l'app che usa `push_registra` (sito con
-- `app:main`, e la versione per gli Store), POI questa migrazione. L'app nuova
-- funziona anche prima: senza la funzione torna all'upsert di sempre.
--
-- Il problema (BACKLOG, sicurezza #7): la policy «Enable all operations for
-- authenticated users» è `USING (true) WITH CHECK (true)`. Le policy si sommano
-- in OR, quindi annulla quella giusta accanto. Chiunque abbia un account — e con
-- la registrazione aperta chiunque può farselo — legge endpoint e chiavi push di
-- tutti, e può mettere il proprio `user_id` su un token altrui o il token di un
-- altro sul proprio: le notifiche di una persona (nomi, titoli, messaggi del
-- coach) arriverebbero al telefono di un'altra.
--
-- ⚠️ NON solo additiva: toglie due policy. Cosa cambia:
--   · resta «Users can manage their own subscriptions» (solo le proprie righe);
--   · se ne vanno la policy aperta e «Admins can view all subscriptions» (che
--     scriveva quattro email personali nel database, e che l'app non usa:
--     `send-reminders` legge con la service role, che le policy non toccano);
--   · `push_registra` registra il token di QUESTO dispositivo per chi chiama,
--     anche quando prima era di un altro account (stesso telefono, utente
--     diverso). Senza la funzione quell'upsert fallirebbe, e il telefono
--     continuerebbe a ricevere le notifiche dell'account di prima.
--
-- ⚠️ App già sugli Store (fino alla 1.2.9): fanno l'upsert diretto. Funziona
-- per il proprio token; cambiando account sullo stesso telefono fallisce in
-- silenzio, e le notifiche restano all'account di prima finché l'app non si
-- aggiorna o la persona non esce e rientra con le notifiche riattivate. È il
-- costo accettato del passaggio, più piccolo del difetto di oggi.
--
-- Indietro: push_privato_2026-12-20_indietro.sql
-- Verifica: tools/verifica-push-tv.sql (parte «push»)
-- ═══════════════════════════════════════════════════════════════════════════

drop policy if exists "Enable all operations for authenticated users" on public.push_subscriptions;
drop policy if exists "Admins can view all subscriptions" on public.push_subscriptions;

-- Chi non ha fatto l'accesso non tocca la tabella (le policy erano già solo per
-- `authenticated`; qui si toglie anche il permesso di tabella).
revoke all on public.push_subscriptions from anon;

-- Registra il token di questo dispositivo per chi chiama. Se il token era di un
-- altro account (lo stesso telefono, un utente diverso) passa a chi chiama, e il
-- badge riparte da zero: il numero dell'altro non è il suo.
create or replace function public.push_registra(p_endpoint text, p_auth text, p_p256dh text)
returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if coalesce(length(p_endpoint), 0) not between 10 and 2000
     or coalesce(length(p_auth), 0) not between 1 and 500
     or coalesce(length(p_p256dh), 0) not between 1 and 500 then
    raise exception 'token non valido' using errcode = '22023';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, auth, p256dh)
  values (uid, p_endpoint, p_auth, p_p256dh)
  on conflict (endpoint) do update
    set user_id     = uid,
        auth        = excluded.auth,
        p256dh      = excluded.p256dh,
        badge_count = case when public.push_subscriptions.user_id = uid
                           then public.push_subscriptions.badge_count else 0 end;
  return true;
end $$;

revoke all on function public.push_registra(text, text, text) from public, anon;
grant execute on function public.push_registra(text, text, text) to authenticated;
