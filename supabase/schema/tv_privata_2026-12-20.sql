-- ═══════════════════════════════════════════════════════════════════════════
-- tv_privata — la TV legge solo il SUO workout, e nessuno legge le sessioni
-- senza account. TEMPO 1 di 2.
-- Scritta il 20/12/2026 · sì del committente in sessione (controllo privacy:
-- «Sì, procedi» alla migrazione per token push, sessioni TV e canali in
-- diretta). TRENTACINQUESIMA eccezione alla regola 0-bis di CLAUDE.md §0.
-- 🔴 Parte dallo stato lasciato da tv_sessions_2026-12-19.sql (trentatreesima
-- eccezione, applicata il 20/12/2026): policy divise per comando, `athlete_id`
-- nascosto all'anon. Funziona anche se quella non fosse applicata.
--
-- 🔴 Prima di eseguirla: controllare che l'URL del SQL editor sia del progetto
-- di produzione riyqtcssllupakjtoehj. Si applica A MANO.
-- 🔴 ORDINE, OBBLIGATORIO: prima `git push origin app:main` con la TV nuova
-- (`src/lib/sessioneTV.js`), POI questa migrazione. La TV di adesso legge e
-- scrive `tv_sessions` senza account: applicata prima, la TV del sito resta
-- ferma sul codice finché il sito non si aggiorna. La TV nuova funziona prima
-- e dopo: senza `tv_apri` torna al percorso di sempre.
--
-- Il problema (BACKLOG, sicurezza #8 e #9), dopo il 19/12:
--   · l'anon legge ancora tutti i codici e i `workout_id`, e cancella o
--     rinfresca la riga di chiunque (policy «tv_sessions … anon» con `using (true)`);
--   · «workouts lettura TV» dà a chi non ha account ogni workout che compare in
--     una sessione, e chiunque abbia un account mette in una sessione qualunque
--     `workout_id`. Insieme: chi conosce l'id di un workout (link, QR, notifiche)
--     lo manda sulla sua TV e lo legge intero, note del coach comprese.
--
-- Cosa fa il TEMPO 1:
--   · tabella `tv_segreti`: il segreto che solo la TV che ha aperto la sessione
--     conosce (lo tiene nel suo browser). Nessuna policy: la leggono solo le
--     funzioni qui sotto;
--   · la TV passa da tre funzioni: `tv_apri`, `tv_stato` (il workout in onda,
--     solo titolo, contenuto e note del coach), `tv_chiudi`. Tutte vogliono il
--     segreto. Al posto del tempo reale sulla tabella la TV chiede `tv_stato`
--     ogni pochi secondi;
--   · il telefono nuovo passa da `tv_collega` e `tv_scollega`, che mandano in TV
--     solo un workout che chi chiama può leggere, e non scrivono più l'atleta;
--   · le app già sugli Store aggiornano ancora `tv_sessions` direttamente: per
--     loro restano le quattro policy «staff» del 19/12, ma il trigger
--     `tv_sessions_controllo` rifiuta un workout che chi scrive non può leggere;
--   · senza account: niente più `tv_sessions` né «workouts lettura TV».
--
-- ⚠️ NON solo additiva: toglie le policy dell'anon su `tv_sessions` e
-- «workouts lettura TV», e aggiunge un trigger.
-- TEMPO 2 (tv_privata_tempo2_2026-12-20.sql, da NON applicare ora): toglie
-- anche l'accesso diretto con l'account, quando le app che lo usano (fino
-- alla 1.2.9 compresa) non sono più in giro.
--
-- Indietro: tv_privata_2026-12-20_indietro.sql
-- Verifica: tools/verifica-push-tv.sql (parte «TV»)
-- ═══════════════════════════════════════════════════════════════════════════

-- ── 1. il segreto della TV ──────────────────────────────────────────────────
create table if not exists public.tv_segreti (
  code text primary key references public.tv_sessions (code) on delete cascade,
  segreto text not null check (length(segreto) between 20 and 100),
  creato_at timestamptz not null default now()
);
alter table public.tv_segreti enable row level security;
revoke all on public.tv_segreti from anon, authenticated;

-- ── 2. chi può mandare un workout in TV ─────────────────────────────────────
-- Chi lo può leggere: la stessa regola della policy «workouts lettura».
create or replace function public.tv_posso_mandare(w uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.workouts x
     where x.id = w
       and (x.creato_da = auth.uid() or x.athlete_id = auth.uid() or public.vedo_workout(x.id)))
$$;
revoke all on function public.tv_posso_mandare(uuid) from public, anon;
grant execute on function public.tv_posso_mandare(uuid) to authenticated;

-- ── 3. le funzioni della TV (senza account) ─────────────────────────────────

-- Apre (o riapre, con lo stesso segreto) la sessione del codice. Falso se il
-- codice è di un'altra TV attiva: la TV ne sceglie un altro. Una sessione
-- ferma da più di 6 ore (la TV spenta senza chiudere) si può riprendere.
create or replace function public.tv_apri(p_code text, p_segreto text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  s text;
  u timestamptz;
  c boolean;
begin
  if p_code is null or p_code !~ '^\d{4}$'
     or coalesce(length(p_segreto), 0) not between 20 and 100 then
    return false;
  end if;

  select t.updated_at, true into u, c from public.tv_sessions t where t.code = p_code for update;
  select g.segreto into s from public.tv_segreti g where g.code = p_code;

  if c then
    if s = p_segreto then
      update public.tv_sessions set updated_at = now() where code = p_code;
      return true;
    end if;
    if u is not null and u > now() - interval '6 hours' then
      return false;
    end if;
    update public.tv_sessions set workout_id = null, athlete_id = null, updated_at = now()
     where code = p_code;
    insert into public.tv_segreti (code, segreto) values (p_code, p_segreto)
      on conflict (code) do update set segreto = excluded.segreto, creato_at = now();
    return true;
  end if;

  insert into public.tv_sessions (code, updated_at) values (p_code, now());
  insert into public.tv_segreti (code, segreto) values (p_code, p_segreto);
  return true;
exception when unique_violation then
  -- Un'altra TV ha preso lo stesso codice nello stesso istante.
  return false;
end $$;

-- Il workout in onda sulla TV: `null` se codice e segreto non tornano (la
-- sessione non c'è più o non è di questa TV), se no `{ workout }`, con
-- `workout` nullo quando non c'è niente in onda. Solo i campi che la TV
-- mostra: niente atleta, autore o centro.
create or replace function public.tv_stato(p_code text, p_segreto text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  w uuid;
  j jsonb;
begin
  if not exists (select 1 from public.tv_segreti g
                  where g.code = p_code and g.segreto = p_segreto) then
    return null;
  end if;
  -- La TV accesa resta «attiva»: al massimo una scrittura al minuto.
  update public.tv_sessions set updated_at = now()
   where code = p_code and (updated_at is null or updated_at < now() - interval '1 minute');
  select t.workout_id into w from public.tv_sessions t where t.code = p_code;
  if w is not null then
    select jsonb_build_object('id', x.id, 'title', x.title, 'sections', x.sections,
                              'coach_notes', x.coach_notes)
      into j from public.workouts x where x.id = w;
  end if;
  return jsonb_build_object('workout', j);
end $$;

-- La TV chiusa di proposito: la sessione va via (e il segreto con lei).
create or replace function public.tv_chiudi(p_code text, p_segreto text) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.tv_sessions t
   where t.code = p_code
     and exists (select 1 from public.tv_segreti g where g.code = p_code and g.segreto = p_segreto)
$$;

revoke all on function public.tv_apri(text, text), public.tv_stato(text, text),
  public.tv_chiudi(text, text) from public;
grant execute on function public.tv_apri(text, text), public.tv_stato(text, text),
  public.tv_chiudi(text, text) to anon, authenticated;

-- ── 4. le funzioni del telefono (con l'accesso) ─────────────────────────────

-- Manda in TV un workout che chi chiama può leggere. Falso se il codice non c'è.
create or replace function public.tv_collega(p_code text, p_workout uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_workout is null or not public.tv_posso_mandare(p_workout) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  update public.tv_sessions set workout_id = p_workout, athlete_id = null, updated_at = now()
   where code = p_code;
  return found;
end $$;

-- Toglie il workout dalla TV.
create or replace function public.tv_scollega(p_code text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  update public.tv_sessions set workout_id = null, athlete_id = null, updated_at = now()
   where code = p_code;
  return found;
end $$;

revoke all on function public.tv_collega(text, uuid), public.tv_scollega(text) from public, anon;
grant execute on function public.tv_collega(text, uuid), public.tv_scollega(text) to authenticated;

-- ── 5. le app già sugli Store: solo workout che possono leggere ─────────────
-- Gira con i permessi di chi scrive: dentro le funzioni qui sopra (che girano
-- come proprietario) non controlla niente, perché lì il controllo c'è già.
create or replace function public.tv_sessions_controllo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated')
     and new.workout_id is not null
     and (tg_op = 'INSERT' or new.workout_id is distinct from old.workout_id)
     and not public.tv_posso_mandare(new.workout_id) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists tv_sessions_controllo on public.tv_sessions;
create trigger tv_sessions_controllo
  before insert or update on public.tv_sessions
  for each row execute function public.tv_sessions_controllo();

-- ── 6. le policy ────────────────────────────────────────────────────────────
-- Senza account: niente più accesso diretto (né la policy unica di prima del
-- 19/12, né le quattro «anon» del 19/12), e niente workout.
drop policy if exists "Permetti accesso globale a tv_sessions" on public.tv_sessions;
drop policy if exists "tv_sessions lettura anon" on public.tv_sessions;
drop policy if exists "tv_sessions inserimento anon" on public.tv_sessions;
drop policy if exists "tv_sessions aggiornamento anon" on public.tv_sessions;
drop policy if exists "tv_sessions cancellazione anon" on public.tv_sessions;
drop policy if exists "workouts lettura TV" on public.workouts;
-- Toglie anche il grant per colonna del 19/12 (code, workout_id, updated_at).
revoke all on public.tv_sessions from anon;

-- Con l'accesso: le quattro del 19/12, uguali, per le app già sugli Store (il
-- telefono legge la riga del codice e la aggiorna; le versioni vecchie della TV
-- dentro l'app la scrivevano con l'account). Il trigger del §5 rifiuta un
-- workout che chi scrive non può leggere. Le toglie il tempo 2.
drop policy if exists "tv_sessions lettura staff" on public.tv_sessions;
drop policy if exists "tv_sessions inserimento staff" on public.tv_sessions;
drop policy if exists "tv_sessions aggiornamento staff" on public.tv_sessions;
drop policy if exists "tv_sessions cancellazione staff" on public.tv_sessions;
create policy "tv_sessions lettura staff" on public.tv_sessions
  as permissive for select to authenticated using (true);
create policy "tv_sessions inserimento staff" on public.tv_sessions
  as permissive for insert to authenticated with check (true);
create policy "tv_sessions aggiornamento staff" on public.tv_sessions
  as permissive for update to authenticated using (true) with check (true);
create policy "tv_sessions cancellazione staff" on public.tv_sessions
  as permissive for delete to authenticated using (true);
grant select, insert, update, delete on public.tv_sessions to authenticated;
