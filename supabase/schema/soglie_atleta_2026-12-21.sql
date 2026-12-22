-- ═══════════════════════════════════════════════════════════════════════════
-- soglie_atleta — le soglie di un atleta scritte dal suo coach
-- Scritta e APPROVATA dal committente il 21/12/2026 («Sì, approvo»): eccezione
-- alla regola 0-bis di CLAUDE.md §0. DA APPLICARE A MANO, coi passi qui sotto.
-- Spec: docs/superpowers/specs/2026-12-21-analisi-corsa-design.md
--
-- Cos'è: per ogni atleta, FC massima, FC di soglia e passo di soglia decisi dal
-- coach. Nell'analisi della corsa (Report) sostituiscono le stime fatte
-- dall'app; una colonna vuota (null) = vale la stima. `da` è l'id (uuid di
-- auth.users) di chi ha scritto, non il nome né l'email: l'atleta legge la sua
-- riga, e il nome lo cerca l'app. `aggiornato_il` è quando.
--
-- Migrazione ADDITIVA: una tabella nuova che `main` e le app vecchie non
-- conoscono. Nessuna tabella o policy esistente cambia. Senza la tabella l'app
-- usa le stime.
--
-- Chi legge: l'atleta la sua riga e chi ha l'atleta (`mio_atleta`: il suo coach,
-- un admin). Chi scrive (insert e update): solo chi ha l'atleta, MENO
-- `demo@fleofit.it` (il revisore non deve scrivere sugli atleti). L'atleta non
-- scrive. Nessun delete dal client: per togliere un valore si scrive null.
--
-- PASSI PER IL COMMITTENTE
--   1. Aprire l'SQL editor di Supabase e controllare che l'URL sia del progetto
--      di produzione riyqtcssllupakjtoehj (c'è un solo progetto, senza staging).
--   2. Incollare questo file ed eseguirlo.
--   3. Eseguire tools/verifica-soglie.sql: deve finire con
--      «TUTTI I CONTROLLI DELLE SOGLIE SONO PASSATI».
--   4. Backup notturno: la tabella è già nell'elenco TABLES di
--      .github/workflows/db-backup.yml (`soglie_atleta:athlete_id`); il job la
--      salta con un avviso finché non esiste e diventa attivo col prossimo
--      app:main.
-- Per tornare indietro: soglie_atleta_2026-12-21_indietro.sql.
-- ═══════════════════════════════════════════════════════════════════════════

create table public.soglie_atleta (
  athlete_id uuid primary key references public.athletes (id) on delete cascade,
  fc_max smallint check (fc_max between 120 and 230),
  fc_soglia smallint check (fc_soglia between 100 and 220),
  passo_soglia_s smallint check (passo_soglia_s between 150 and 600),
  da uuid,
  aggiornato_il timestamptz not null default now(),
  check (fc_soglia is null or fc_max is null or fc_soglia < fc_max)
);

alter table public.soglie_atleta enable row level security;

-- Legge l'atleta (la sua riga) e chi ha l'atleta.
create policy "soglie_atleta lettura" on public.soglie_atleta
  as permissive for select to authenticated
  using (athlete_id = auth.uid() or public.mio_atleta(athlete_id));

-- Scrive solo chi ha l'atleta, meno l'account demo.
create policy "soglie_atleta inserimento" on public.soglie_atleta
  as permissive for insert to authenticated
  with check (public.mio_atleta(athlete_id)
              and public.e_staff()
              and public.email_corrente() <> 'demo@fleofit.it');

create policy "soglie_atleta modifica" on public.soglie_atleta
  as permissive for update to authenticated
  using      (public.mio_atleta(athlete_id)
              and public.e_staff()
              and public.email_corrente() <> 'demo@fleofit.it')
  with check (public.mio_atleta(athlete_id)
              and public.e_staff()
              and public.email_corrente() <> 'demo@fleofit.it');

-- Chi ha scritto e quando lo decide il server, non il client: `da` è l'id (auth.uid()) di
-- chi scrive (null se scrive il ruolo di servizio) e `aggiornato_il` è l'ora
-- del salvataggio, a ogni insert e a ogni update (anche un upsert). Quello che
-- il client manda in queste due colonne viene ignorato.
create or replace function public.soglie_atleta_firma() returns trigger
language plpgsql set search_path = public as $$
begin
  new.aggiornato_il := now();
  new.da := auth.uid();
  return new;
end $$;

create trigger soglie_atleta_firma before insert or update on public.soglie_atleta
  for each row execute function public.soglie_atleta_firma();

-- Dopo, per verificare (deve stampare tre righe: lettura SELECT, inserimento INSERT, modifica UPDATE):
-- select policyname, cmd from pg_policies where tablename = 'soglie_atleta';
