-- Hyrox all'orologio Garmin: accenderlo per tutti (16/12/2026).
-- Da incollare nel SQL editor di Supabase, progetto riyqtcssllupakjtoehj (produzione).
-- Solo un dato in `funzioni_app`, nessuna tabella né policy: non è una migrazione.
--
-- Cosa cambia (docs/memoria/garmin.md, «Fase 3-bis»):
--   · `garmin-training` manda all'orologio anche gli Hyrox, non solo le Corse, a ogni atleta
--     con Garmin collegato e «Manda i workout all'orologio» acceso;
--   · il foglio Garmin dice «Gli allenamenti che ti assegna il coach…» invece di «Le corse…»
--     (l'app legge l'interruttore una volta per avvio: alla prossima apertura).
-- Gli Hyrox GIÀ assegnati partono al primo cambiamento del workout o dell'assegnazione, oppure
-- quando l'atleta spegne e riaccende l'interruttore «Manda i workout all'orologio».
-- Riga assente prima di oggi = spenta: per questo un insert, non un update.
--
-- ⚠️ Vale solo `tutti`: con `admin` il server NON manda l'Hyrox a nessuno (resta il secret
-- GARMIN_HYROX_PROVA per gli atleti di prova).

-- ── ACCENDERE PER TUTTI ─────────────────────────────────────────────────────
insert into public.funzioni_app (nome, stato, aggiornato_at)
values ('garmin_hyrox', 'tutti', now())
on conflict (nome) do update set stato = 'tutti', aggiornato_at = now();

-- ── SPEGNERE (se serve tornare indietro): togliere il commento ─────────────
-- Gli Hyrox futuri già sull'orologio restano lì fino al loro primo cambiamento, che li cancella.
-- update public.funzioni_app set stato = 'spenta', aggiornato_at = now() where nome = 'garmin_hyrox';

-- ── CONTROLLO ───────────────────────────────────────────────────────────────
select nome, stato, aggiornato_at from public.funzioni_app where nome = 'garmin_hyrox';
