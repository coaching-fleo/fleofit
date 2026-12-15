-- PUSHFIT CHALLENGE: il tempo vero sul workout (richiesta del committente,
-- 15/12/2026: «il tempo deve essere salvato sul workout, mentre ora mostra
-- 30 minuti per via del For Time»). Cambia la decisione del 14/12/2026 di
-- contare la challenge 30 minuti (il time cap) anche dopo averla fatta.
--
-- Il tempo del timer, quando entra in challenge_risultati, si scrive anche nel
-- blocco della challenge: `workouts.sections.blocks[0].fatto_ms`. Il time cap
-- resta 30:00. L'app (`durataBlocco` di src/lib/stimaWorkout.js) usa
-- `fatto_ms` quando c'è, quindi scheda, calendario, archivio, minuti della
-- settimana, medaglie e carico del coach mostrano il tempo vero. Le app vecchie
-- lo ignorano e restano a 30 minuti.
--
-- Un TRIGGER su challenge_risultati, non le due funzioni di salvataggio
-- riscritte: vale per challenge_salva (atleta), challenge_salva_per (prova
-- condotta) e per un tempo corretto dal SQL editor. Una riga scritta a mano
-- (nessun workout) non tocca niente.
--
-- Additiva: una funzione, un trigger e un aggiornamento dei dati delle prove
-- già fatte. Nessuna tabella, colonna o policy. Ventinovesima eccezione allo
-- schema congelato (CLAUDE.md §0-bis), sì esplicito in sessione il 15/12/2026
-- («Sì, preparala»).
--
-- Da eseguire a mano nel SQL editor del progetto di PRODUZIONE
-- (riyqtcssllupakjtoehj). Rieseguito, non cambia niente.
-- ⚠️ Gli update dei workout fanno scattare garmin_invii_workout: tocca solo
-- workout di prove già fatte (assegnazione `completed`), e l'orologio non
-- riceve niente di nuovo.

begin;

-- ── 1. la funzione del trigger ─────────────────────────────────────────────
-- `security definer`: chi salva è l'atleta, che non può modificare un
-- workout (la policy di update è dello staff). Passa da owner, quindi
-- workouts_centro_valido lo lascia passare.
create or replace function public.challenge_tempo_sul_workout() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  wid uuid := new.workout_id;
begin
  if wid is null and new.athlete_workout_id is not null then
    select aw.workout_id into wid
      from public.athlete_workouts aw where aw.id = new.athlete_workout_id;
  end if;
  if wid is null or new.tempo_ms is null or new.tempo_ms <= 0 then
    return null;
  end if;
  update public.workouts w
     set sections = jsonb_set(w.sections, '{blocks,0,fatto_ms}', to_jsonb(new.tempo_ms))
   where w.id = wid
     and w.sections ? 'challenge'
     and jsonb_typeof(w.sections -> 'blocks' -> 0) = 'object'
     and (w.sections -> 'blocks' -> 0 -> 'fatto_ms') is distinct from to_jsonb(new.tempo_ms);
  return null;
end $$;

revoke execute on function public.challenge_tempo_sul_workout() from public, anon, authenticated;

-- ── 2. il trigger ──────────────────────────────────────────────────────────
-- Anche sull'update: un tempo corretto dal SQL editor, o challenge_collega che
-- lega a un profilo una prova condotta (il workout resta lo stesso).
drop trigger if exists challenge_tempo_sul_workout on public.challenge_risultati;
create trigger challenge_tempo_sul_workout
  after insert or update of tempo_ms, athlete_workout_id, workout_id on public.challenge_risultati
  for each row execute function public.challenge_tempo_sul_workout();

-- ── 3. le prove già fatte ──────────────────────────────────────────────────
-- Ogni workout prende il tempo del suo risultato (uno solo per workout: il
-- primo salvato, se mai ce ne fossero due).
update public.workouts w
   set sections = jsonb_set(w.sections, '{blocks,0,fatto_ms}', to_jsonb(x.tempo_ms))
  from (
    select distinct on (t.wid) t.wid, t.tempo_ms
      from (select coalesce(r.workout_id, aw.workout_id) as wid, r.tempo_ms, r.creato_il, r.id
              from public.challenge_risultati r
              left join public.athlete_workouts aw on aw.id = r.athlete_workout_id
             where r.tempo_ms > 0) t
     where t.wid is not null
     order by t.wid, t.creato_il, t.id
  ) x
 where w.id = x.wid
   and w.sections ? 'challenge'
   and jsonb_typeof(w.sections -> 'blocks' -> 0) = 'object'
   and (w.sections -> 'blocks' -> 0 -> 'fatto_ms') is distinct from to_jsonb(x.tempo_ms);

commit;

-- ── Dopo, per verificare ───────────────────────────────────────────────────
-- Il trigger c'è ed è attivo (una riga, tgenabled = 'O'):
--   select tgname, tgenabled from pg_trigger where tgname = 'challenge_tempo_sul_workout';
-- Nessuna prova fatta senza il tempo sul workout (deve stampare 0):
--   select count(*)
--     from public.challenge_risultati r
--     left join public.athlete_workouts aw on aw.id = r.athlete_workout_id
--     join public.workouts w on w.id = coalesce(r.workout_id, aw.workout_id)
--    where w.sections ? 'challenge' and w.sections -> 'blocks' -> 0 -> 'fatto_ms' is null;
-- Poi tools/verifica-challenge.sql, caso 36.
