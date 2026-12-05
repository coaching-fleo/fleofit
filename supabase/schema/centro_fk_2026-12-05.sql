-- ═══════════════════════════════════════════════════════════════════════════
-- 🔴 CORREZIONE URGENTE del Centro (05/12/2026). Si applica a mano dal SQL
-- editor, dopo un sì esplicito del committente, controllando che l'URL sia
-- quello di produzione (riyqtcssllupakjtoehj). Va DOPO centro_2026-12-05.sql.
--
-- Il guasto: centro_2026-12-05.sql ha aggiunto `athlete_workouts.workout_lezione`
-- con una CHIAVE ESTERNA verso `workouts`. Da quel momento fra le due tabelle
-- ci sono DUE collegamenti (workout_id e workout_lezione), e PostgREST rifiuta
-- ogni lettura che scrive solo `workouts(...)` dentro una select su
-- `athlete_workouts` (e viceversa): errore PGRST201, «more than one
-- relationship was found». Quella forma è usata ovunque — Home, calendario,
-- storico, schede del coach — anche dalle app già sugli Store, che non si
-- possono correggere dal codice: la correzione deve stare nel database.
--
-- Cosa fa: toglie la chiave esterna (la colonna e il suo indice restano), così
-- il collegamento torna uno solo. La chiave serviva solo a `on delete set
-- null`: lo stesso lo fa ora un trigger su `workouts`. Nessuna tabella e
-- nessuna policy cambia.
-- Dopo: tools/verifica-centro.sql (caso 24).
-- Indietro (NON farlo: riporta il guasto):
--   drop trigger workouts_stacca_lezioni on public.workouts;
--   drop function public.workouts_stacca_lezioni();
--   alter table public.athlete_workouts add constraint athlete_workouts_workout_lezione_fkey
--     foreign key (workout_lezione) references public.workouts (id) on delete set null;
-- ═══════════════════════════════════════════════════════════════════════════

begin;

alter table public.athlete_workouts
  drop constraint if exists athlete_workouts_workout_lezione_fkey;

-- Come faceva `on delete set null`. Gira come proprietario: il controllo
-- `athlete_workouts_lezione_valida` (che vale solo per authenticated/anon)
-- vieta al client di cambiare `workout_lezione`, non a questa pulizia.
create or replace function public.workouts_stacca_lezioni() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.athlete_workouts set workout_lezione = null where workout_lezione = old.id;
  return old;
end $$;
revoke execute on function public.workouts_stacca_lezioni() from public, anon, authenticated;

drop trigger if exists workouts_stacca_lezioni on public.workouts;
create trigger workouts_stacca_lezioni
  after delete on public.workouts
  for each row execute function public.workouts_stacca_lezioni();

-- PostgREST rilegge lo schema: senza, continuerebbe a vedere due collegamenti.
notify pgrst, 'reload schema';

commit;
