-- L'analisi della corsa nel Report: i due interruttori (21/12/2026).
-- Da incollare nel SQL editor di Supabase, progetto riyqtcssllupakjtoehj (produzione).
-- ⚠️ Prima di eseguirlo controllare l'URL del progetto: ce ne sono due.
-- Solo due righe di `funzioni_app`, nessuna tabella né policy: non è una migrazione.
-- (spec docs/superpowers/specs/2026-12-21-analisi-corsa-design.md, «Interruttore»)
--
-- Cosa cambia:
--   · `analisi_corsa` su `admin`: nel Report di un atleta, sul periodo lungo con la categoria
--     Corsa, gli admin vedono la sezione corsa (caselle, Forma, km per zona, intensità, record,
--     corse) al posto dei riquadri di oggi. Nel Report di squadra, stesso periodo e stessa
--     categoria, vedono la lista di chi corre («Prima chi è più carico») con «Confronta».
--     È un interruttore solo per tutte e due. Coach e atleti non vedono niente di nuovo.
--     L'app legge l'interruttore una volta per avvio: vale dalla prossima apertura.
--   · `analisi_corsa_atleta` resta `spenta`: è l'aggancio della futura pagina dell'atleta
--     (dietro un paywall). Nessuna schermata la legge oggi.
-- Riga assente = spenta: per questo un insert, non un update.
-- ⚠️ Rieseguire questo file dopo aver messo `tutti` riporta `analisi_corsa` su `admin`: i coach
--    non vedono più l'analisi. Per ripassare a `tutti` serve di nuovo la riga più sotto.

-- ── ACCENDERE PER GLI ADMIN ─────────────────────────────────────────────────
insert into public.funzioni_app (nome, stato, aggiornato_at)
values ('analisi_corsa', 'admin', now())
on conflict (nome) do update set stato = 'admin', aggiornato_at = now();

insert into public.funzioni_app (nome, stato, aggiornato_at)
values ('analisi_corsa_atleta', 'spenta', now())
on conflict (nome) do update set stato = 'spenta', aggiornato_at = now();

-- ── PER TUTTI I COACH (più avanti, dopo la prova): togliere il commento ─────
-- update public.funzioni_app set stato = 'tutti', aggiornato_at = now() where nome = 'analisi_corsa';

-- ── SPEGNERE (se serve tornare indietro): togliere il commento ─────────────
-- update public.funzioni_app set stato = 'spenta', aggiornato_at = now() where nome = 'analisi_corsa';

-- ── CONTROLLO ───────────────────────────────────────────────────────────────
select nome, stato, aggiornato_at from public.funzioni_app
where nome in ('analisi_corsa', 'analisi_corsa_atleta')
order by nome;
