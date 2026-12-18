-- ═══════════════════════════════════════════════════════════════════════════
-- regole_coach — le regole del report decise dal coach
-- Scritta il 16/12/2026 · sì del committente in sessione (le regole «nel
-- database», disegno approvato: «Sì, approvo»). TRENTUNESIMA eccezione alla
-- regola 0-bis di CLAUDE.md §0. Spec:
-- docs/superpowers/specs/2026-12-16-regole-report-e-recap-design.md
--
-- 🔴 Prima di eseguirla: controllare che l'URL del SQL editor sia del progetto
-- di produzione riyqtcssllupakjtoehj. Si applica A MANO.
--
-- Migrazione ADDITIVA: una tabella nuova che `main` non conosce. Nessuna
-- tabella o policy esistente cambia. Senza la tabella l'app usa i valori
-- iniziali (gli stessi di prima).
--
-- Una riga per coach. Chi legge e scrive: solo il coach proprietario, se è
-- staff. Una policy sola, uguale in USING e WITH CHECK (come modelli_blocco):
-- anche un admin vede solo la sua.
-- ═══════════════════════════════════════════════════════════════════════════

create table public.regole_coach (
  coach uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  acwr_alto numeric(3,2) not null default 1.5 check (acwr_alto between 1.1 and 2.5),
  acwr_basso numeric(3,2) not null default 0.8 check (acwr_basso between 0.5 and 0.95),
  aumento_massimo smallint not null default 15 check (aumento_massimo between 5 and 30),
  aderenza_alta smallint not null default 80 check (aderenza_alta between 50 and 100),
  aderenza_bassa smallint not null default 50 check (aderenza_bassa between 20 and 80),
  scarto_rpe numeric(2,1) not null default 1.5 check (scarto_rpe between 0.5 and 3),
  giorni_trascurato smallint not null default 21 check (giorni_trascurato between 7 and 56),
  spente text[] not null default '{}'
    check (spente <@ array['scarica', 'carica', 'piuLeggero', 'piuDuro', 'meno', 'trascurati', 'rpe']::text[]),
  aggiornato_at timestamptz not null default now(),
  check (acwr_basso < acwr_alto),
  check (aderenza_bassa < aderenza_alta)
);

alter table public.regole_coach enable row level security;

create policy "regole_coach del coach" on public.regole_coach
  as permissive for all to authenticated
  using      (coach = auth.uid() and public.e_staff())
  with check (coach = auth.uid() and public.e_staff());

-- Dopo, per verificare (deve stampare UNA riga: «regole_coach del coach | ALL»):
-- select policyname, cmd from pg_policies where tablename = 'regole_coach';
