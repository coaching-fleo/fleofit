-- ═══════════════════════════════════════════════════════════════════════════
-- scheletri — le settimane tipo del coach, da riproporre su più settimane
-- Scritta il 16/12/2026 · sì ESPLICITO del committente in sessione, lo stesso
-- giorno («A, tabella nuova»), trentunesima eccezione alla regola 0-bis di
-- CLAUDE.md §0. Va applicata A MANO dal SQL editor di Supabase.
--
-- Migrazione ADDITIVA: una tabella nuova e una riga di `funzioni_app`, che
-- `main` (la web app di oggi) non conosce. Nessuna tabella o policy esistente cambia.
--
-- `giorni` è un array di SETTE voci (indice 0 = lunedì), ognuna
-- `{ "sedute": [ { "nome", "sections", "coachNotes" } ] }`, dove `sections` è
-- quella di un workout (CLAUDE.md §5) senza `id` interni. Il limite di 3
-- sedute al giorno e 15 a settimana lo impone il client; qui solo la forma e
-- la dimensione.
--
-- Chi legge e scrive: solo il coach proprietario, e solo se è staff. Una policy
-- sola, uguale in USING e WITH CHECK: anche un admin vede solo i suoi.
-- `demo@fleofit.it` NON è escluso: l'account del revisore Apple deve poterli
-- provare. Un coach rimosso porta via i suoi scheletri (on delete cascade).
--
-- L'interruttore `scheletri` di `funzioni_app` parte in stato `admin`.
-- Come verificare: tools/verifica-scheletri.sql. Come tornare indietro:
-- scheletri_2026-12-16_indietro.sql.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

create table public.scheletri (
  id uuid primary key default gen_random_uuid(),
  coach uuid not null references auth.users (id) on delete cascade default auth.uid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 60),
  giorni jsonb not null check (jsonb_typeof(giorni) = 'array' and jsonb_array_length(giorni) = 7),
  creato_at timestamptz not null default now(),
  modificato_at timestamptz not null default now(),
  check (pg_column_size(giorni) < 200000)
);

create index scheletri_coach on public.scheletri (coach);

alter table public.scheletri enable row level security;

create policy "scheletri del coach" on public.scheletri
  as permissive for all to authenticated
  using      (coach = auth.uid() and public.e_staff())
  with check (coach = auth.uid() and public.e_staff());

insert into public.funzioni_app (nome, stato) values ('scheletri', 'admin')
  on conflict (nome) do nothing;

commit;

-- Dopo, per verificare (deve stampare UNA riga: «scheletri del coach | ALL»):
-- select policyname, cmd from pg_policies where tablename = 'scheletri';
-- e la riga dell'interruttore: select * from public.funzioni_app where nome = 'scheletri';
