-- ═══════════════════════════════════════════════════════════════════════════
-- PUSHFIT CHALLENGE: il nome in classifica scelto dall'admin (15/12/2026)
-- ✅ APPLICATA A MANO DAL COMMITTENTE IL 15/12/2026 (verifica passata fino al caso 37). Sì esplicito del committente in sessione
-- («Sì, preparala»): è la TRENTESIMA eccezione (CLAUDE.md §0, regola 0-bis:
-- lo schema è congelato). Si applica dal SQL editor di Supabase controllando
-- PRIMA che l'URL sia quello di produzione (`riyqtcssllupakjtoehj`). Subito
-- dopo: tools/verifica-challenge.sql (casi 26 e 28 riscritti e caso 37). Per
-- tornare indietro: challenge_nome_2026-12-15_indietro.sql.
--
-- Perché (committente): «per alcuni ospiti voglio poter mettere anche un nome
-- tipo username fittizio, anche se poi li associerò al loro account con nome e
-- cognome, però in classifica si deve vedere quello che scrivo io». Oggi
-- challenge_collega CANCELLA il nome scritto al volo (`nome_libero = null`) e
-- in classifica compare il nome del profilo.
--
-- NON SOLO ADDITIVA:
--  · challenge_persone.nome_classifica (colonna nuova, null di base) — il nome
--    che la classifica mostra per quella persona al posto di nome e cognome o
--    delle iniziali, per TUTTI i suoi tempi (anche le prove fatte dopo col suo
--    account). Lo scrive challenge_collega e, come il resto della riga, un
--    admin meno il revisore Apple (le policy di challenge_persone non cambiano).
--    La persona non lo cambia: challenge_mia_scelta tocca solo `mostra` e
--    `fuori_classifica`.
--  · challenge_collega ridefinita: NON cancella più `nome_libero` dalla riga
--    del tempo, e copia quel nome in `nome_classifica` se la persona non ne ha
--    già uno. Il resto è identico (challenge_ospiti_2026-12-14.sql §5).
--  · challenge_classifica ridefinita: `nome_classifica`, se c'è, vince su nome
--    e cognome e sulle iniziali. Il resto è identico (challenge_2026-12-14.sql).
--
-- ⚠️ Gli ospiti collegati PRIMA di questa migrazione hanno già perso il nome
-- scritto al volo: il database non lo ha più. Si rimette a mano, per esempio:
--   update public.challenge_persone set nome_classifica = 'IlFulmine'
--    where utente_id = '<id dell''atleta>';
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ── 1. la colonna ─────────────────────────────────────────────────────────
-- Stesso limite di `nome_libero` (1–80 caratteri, senza spazi ai bordi contati).
alter table public.challenge_persone
  add column if not exists nome_classifica text
    check (nome_classifica is null or char_length(btrim(nome_classifica)) between 1 and 80);

-- ── 2. challenge_collega ──────────────────────────────────────────────────
-- Lega un tempo SENZA account (condotto con un nome nuovo, o scritto a mano) a
-- un profilo. Solo gli admin meno il revisore Apple. Il nome scritto al volo
-- RESTA sulla riga e diventa il nome in classifica della persona, se non ne ha
-- già uno (15/12/2026). Un tempo condotto porta l'allenamento nel calendario
-- della persona, nel giorno della prova (uno scritto a mano no: non ha un
-- workout). Se era «ospite», lo diventa la persona. La sua scelta (nome o
-- iniziali, fuori classifica) non cambia; la riga di challenge_persone, se
-- manca, nasce con i valori di sempre.
create or replace function public.challenge_collega(p_risultato uuid, p_utente uuid)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  rr  public.challenge_risultati%rowtype;
  ass uuid;
begin
  if uid is null then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if not public.challenge_accesa() then
    raise exception 'challenge_spenta' using errcode = '42501';
  end if;
  if not public.e_admin() or public.email_corrente() = 'demo@fleofit.it' then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select * into rr from public.challenge_risultati x where x.id = p_risultato for update;
  if not found then
    raise exception 'risultato inesistente' using errcode = 'P0002';
  end if;
  if rr.utente_id is not null then
    raise exception 'già collegato' using errcode = '22023';
  end if;
  if p_utente is null
     or not exists (select 1 from public.athletes a where a.id = p_utente and a.deleted_at is null) then
    raise exception 'senza_profilo_atleta' using errcode = 'P0002';
  end if;

  if rr.fonte = 'condotta' and rr.workout_id is not null
     and exists (select 1 from public.workouts w where w.id = rr.workout_id) then
    insert into public.athlete_workouts (athlete_id, workout_id, status, completed_date)
    values (p_utente, rr.workout_id, 'completed', rr.giorno)
    returning id into ass;
  end if;

  -- Il segnale per il trigger delle regole, solo per questo update.
  -- ⚠️ `nome_libero` non si tocca più: resta il nome che l'admin ha scritto.
  perform set_config('challenge.collega', 'si', true);
  update public.challenge_risultati x
     set utente_id = p_utente,
         athlete_workout_id = coalesce(ass, x.athlete_workout_id)
   where x.id = p_risultato;
  perform set_config('challenge.collega', '', true);

  insert into public.challenge_persone (utente_id) values (p_utente)
  on conflict (utente_id) do nothing;
  if rr.ospite_manuale then
    update public.challenge_persone p set ospite = true, aggiornato_il = now()
     where p.utente_id = p_utente and not p.ospite;
  end if;
  -- Il nome scritto al volo diventa il nome in classifica, se non ce n'è già
  -- uno: un secondo collegamento non cambia quello scelto la prima volta.
  if nullif(btrim(coalesce(rr.nome_libero, '')), '') is not null then
    update public.challenge_persone p
       set nome_classifica = btrim(rr.nome_libero), aggiornato_il = now()
     where p.utente_id = p_utente and p.nome_classifica is null;
  end if;
end $$;

-- ── 3. challenge_classifica ───────────────────────────────────────────────
-- Identica a challenge_2026-12-14.sql, salvo il nome: `nome_classifica`, se
-- c'è, vince su nome e cognome e sulle iniziali.
create or replace function public.challenge_classifica(p_sesso text)
returns table (posizione integer, chiave text, nome text, tempo_ms integer, ospite boolean, mio boolean)
language sql stable security definer set search_path = '' as $$
  with righe as (
    select r.id, r.utente_id, r.nome_libero, r.tempo_ms, r.creato_il, r.ospite_manuale,
           coalesce(md5(r.utente_id::text), 'm:' || r.id::text) as chiave
      from public.challenge_risultati r
      join public.challenge c on c.id = r.challenge_id and c.nome = 'PUSHFIT CHALLENGE'
      left join public.athletes a on a.id = r.utente_id
      left join public.challenge_persone p on p.utente_id = r.utente_id
     where r.sesso = p_sesso
       and not r.nascosto
       and (r.utente_id is null or (a.id is not null and a.deleted_at is null))
       and not coalesce(p.fuori_classifica, false)
  ), migliori as (
    select distinct on (x.chiave) x.*
      from righe x
     order by x.chiave, x.tempo_ms, x.creato_il, x.id
  )
  select (row_number() over (order by m.tempo_ms, m.creato_il, m.id))::integer,
         m.chiave,
         case
           when m.utente_id is null then m.nome_libero
           when nullif(btrim(coalesce(p.nome_classifica, '')), '') is not null then btrim(p.nome_classifica)
           when p.mostra = 'iniziali' then
             coalesce(nullif(concat_ws(' ',
               upper(left(nullif(btrim(a.name), ''), 1)) || '.',
               upper(left(nullif(btrim(a.surname), ''), 1)) || '.'), ''), '—')
           else coalesce(nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), ''), '—')
         end,
         m.tempo_ms,
         case when m.utente_id is null then m.ospite_manuale else coalesce(p.ospite, false) end,
         coalesce(m.utente_id = auth.uid(), false)
    from migliori m
    left join public.athletes a on a.id = m.utente_id
    left join public.challenge_persone p on p.utente_id = m.utente_id
   order by 1
$$;

-- ── 4. i permessi ─────────────────────────────────────────────────────────
-- create or replace li tiene; si ripetono per chiarezza.
revoke execute on function public.challenge_collega(uuid, uuid), public.challenge_classifica(text) from public, anon;
grant execute on function public.challenge_collega(uuid, uuid), public.challenge_classifica(text) to authenticated;

commit;

-- Dopo (deve stampare UNA riga, `nome_classifica`):
--   select column_name from information_schema.columns
--    where table_schema = 'public' and table_name = 'challenge_persone' and column_name = 'nome_classifica';
