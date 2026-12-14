-- ═══════════════════════════════════════════════════════════════════════════
-- PUSHFIT CHALLENGE: eliminare i tempi di prova fatti con un account admin
-- (14/12/2026)
-- ⏳ SCRITTA, DA APPLICARE A MANO. Sì esplicito del committente in sessione
-- («Sì, preparala»): è la VENTISEIESIMA eccezione (CLAUDE.md §0, regola 0-bis:
-- lo schema è congelato). Si applica dal SQL editor di Supabase DOPO
-- challenge_ospiti_2026-12-14.sql, controllando PRIMA che l'URL sia quello di
-- produzione (`riyqtcssllupakjtoehj`). Subito dopo: tools/verifica-challenge.sql
-- (casi 1–33). Per tornare indietro: challenge_elimina_2026-12-14_indietro.sql.
--
-- Perché: il committente prova la challenge col suo account admin, e i tempi
-- di prova finiscono in «Da controllare» e in classifica. Oggi la RLS lascia
-- cancellare solo le righe MANUALI; le altre si possono solo nascondere.
--
-- ADDITIVA: due funzioni nuove, nessuna tabella, colonna, policy o trigger
-- cambia.
--  · challenge_eliminabili()      — gli id dei tempi che l'admin chiamante può
--                                   eliminare: quelli scritti a mano, quelli di
--                                   un account admin e quelli condotti da un
--                                   admin. I tempi degli atleti (fatti da loro
--                                   o condotti da un coach) NON ci sono: quelli
--                                   si nascondono soltanto.
--  · challenge_elimina(risultato) — elimina il tempo e la prova a cui
--                                   appartiene: il workout della challenge
--                                   (`sections ? 'challenge'`) di quel tentativo
--                                   o di quella prova condotta, e con lui
--                                   l'assegnazione (on delete cascade).
--
-- Chi: un admin meno `demo@fleofit.it`, come challenge_collega. Funziona anche
-- con l'interruttore spento (è pulizia, non gioco).
--
-- Effetti collaterali, voluti:
--  · il workout eliminato passa dal trigger del cestino (cestino_copia) come
--    ogni workout eliminato: se il trigger lo copia, si vede nel cestino;
--  · l'eliminazione fa scattare i trigger Garmin (garmin_invii_*), che tolgono
--    la prova dall'orologio se c'era;
--  · le attività dell'orologio abbinate restano, staccate (on delete set null).
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ── 1. l'utente è un admin? (solo per le due funzioni qui sotto) ──────────
-- `staff` ha l'email come chiave: si passa da auth.users.
create or replace function public.challenge_utente_admin(p_utente uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_utente is not null and exists (
    select 1 from public.staff s join auth.users u on lower(u.email) = s.email
     where u.id = p_utente and s.ruolo = 'admin')
$$;

-- ── 2. quali tempi si possono eliminare ───────────────────────────────────
create or replace function public.challenge_eliminabili()
returns table (risultato_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.e_admin() or public.email_corrente() = 'demo@fleofit.it' then
    return;  -- niente: chi non può eliminare non vede tasti
  end if;
  return query
    select r.id from public.challenge_risultati r
     where r.fonte = 'manuale'
        or public.challenge_utente_admin(r.utente_id)
        or public.challenge_utente_admin(r.condotto_da);
end $$;

-- ── 3. eliminare un tempo e la sua prova ──────────────────────────────────
create or replace function public.challenge_elimina(p_risultato uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  rr public.challenge_risultati%rowtype;
  wid uuid;
begin
  if auth.uid() is null or not public.e_admin() or public.email_corrente() = 'demo@fleofit.it' then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select * into rr from public.challenge_risultati x where x.id = p_risultato for update;
  if not found then
    raise exception 'risultato inesistente' using errcode = 'P0002';
  end if;
  if not (rr.fonte = 'manuale'
          or public.challenge_utente_admin(rr.utente_id)
          or public.challenge_utente_admin(rr.condotto_da)) then
    raise exception 'non_eliminabile' using errcode = '42501';
  end if;

  -- Il workout della prova: quello condotto, o quello del tentativo dall'app.
  wid := coalesce(rr.workout_id,
                  (select aw.workout_id from public.athlete_workouts aw where aw.id = rr.athlete_workout_id));

  delete from public.challenge_risultati x where x.id = p_risultato;

  -- Solo se è davvero un workout della challenge: mai un allenamento normale.
  if wid is not null then
    delete from public.workouts w where w.id = wid and w.sections ? 'challenge';
  end if;
end $$;

-- ── 4. i permessi ─────────────────────────────────────────────────────────
revoke execute on function public.challenge_utente_admin(uuid) from public, anon, authenticated;
revoke execute on function public.challenge_eliminabili(), public.challenge_elimina(uuid) from public, anon;
grant execute on function public.challenge_eliminabili() to authenticated;
grant execute on function public.challenge_elimina(uuid) to authenticated;

commit;

-- Dopo, per verificare (deve stampare TRE righe):
--   select proname from pg_proc
--    where proname in ('challenge_utente_admin', 'challenge_eliminabili', 'challenge_elimina');
-- Poi eseguire tools/verifica-challenge.sql.
