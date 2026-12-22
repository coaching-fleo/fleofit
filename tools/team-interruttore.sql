-- I Team: accenderli per tutti, o spegnerli (22/12/2026).
-- Da incollare nel SQL editor di Supabase, progetto riyqtcssllupakjtoehj (produzione).
-- ⚠️ Prima di eseguirlo controllare l'URL del progetto: ce ne sono due.
-- Una sola riga di `funzioni_app`, nessuna tabella né policy: non è una migrazione.
--
-- Con `tutti`: i coach creano team, invitano e fanno sfide; gli atleti ricevono la push
-- dell'invito (send-reminders la manda SOLO con `tutti`) e vedono i team.
-- ⚠️ L'interruttore non sa quale versione dell'app c'è sul telefono: chi ha una versione
--    senza le pagine nuove (docs/memoria/team.md, «9-gruppi-e-team») vede i Team di prima.
-- L'app lo legge una volta per avvio: vale dalla prossima apertura. I Gruppi non dipendono da qui.

-- ── ACCENDERE PER TUTTI ─────────────────────────────────────────────────────
-- Riga assente = spenta: per questo un insert, non un update.
insert into public.funzioni_app (nome, stato, aggiornato_at)
values ('team', 'tutti', now())
on conflict (nome) do update set stato = 'tutti', aggiornato_at = now();

-- ── SPEGNERE (se serve tornare indietro; i dati restano): togliere il commento
-- update public.funzioni_app set stato = 'spenta', aggiornato_at = now() where nome = 'team';

-- ── CONTROLLO: deve dire `tutti` ────────────────────────────────────────────
select nome, stato, aggiornato_at from public.funzioni_app where nome = 'team';
