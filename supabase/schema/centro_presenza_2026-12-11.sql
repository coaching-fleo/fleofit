-- ═══════════════════════════════════════════════════════════════════════════
-- ⏳ SCRITTA, DA APPLICARE A MANO. SÌ ESPLICITO del committente l'11/12/2026
-- («Sì, preparali», ventiduesima eccezione, CLAUDE.md §0, 0-bis). Si applica dal
-- SQL editor controllando PRIMA che l'URL sia quello di produzione
-- (riyqtcssllupakjtoehj). Va applicata dopo centro_2026-12-05.sql.
--
-- La presenza a una lezione del box (docs/memoria/centro.md, «Presenza»).
-- Da mezz'ora prima dell'inizio il titolare o un coach del box segna chi c'è: la riga
-- `athlete_workouts` di quella lezione diventa `completed` (il workout fatto),
-- con la data della lezione. Se il coach non lo fa, l'iscritto la segna da solo
-- come prima. Toccando di nuovo si toglie (torna `pending`).
--
-- Perché una funzione: oggi lo staff del box LEGGE le righe delle lezioni
-- (policy "athlete_workouts del centro") ma non le modifica — la policy di
-- modifica è dell'atleta, del suo coach personal e degli admin. Una funzione
-- tocca solo `status` e `completed_date`: fatica e note dell'atleta restano.
--
-- ADDITIVA: una funzione nuova; nessuna tabella, colonna, policy o trigger cambia.
-- Indietro: drop function public.centro_presenza(uuid, uuid, boolean);
--
-- Risposte: 'ok' · 'senza_workout' (la lezione non ha un workout, quindi
-- l'iscritto non ha la riga: niente da segnare). Errori: non staff del box,
-- lezione annullata, presenze non ancora aperte (più di 30 minuti
-- all'inizio), iscritto non prenotato.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

create or replace function public.centro_presenza(p_lezione uuid, p_atleta uuid, p_presente boolean)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  l public.centro_lezioni;
begin
  select * into l from public.centro_lezioni where id = p_lezione;
  if not found or not public.staff_centro(l.centro_id) then
    raise exception 'non sei staff di questo centro' using errcode = '42501';
  end if;
  if l.annullata then
    raise exception 'lezione annullata' using errcode = 'P0001';
  end if;
  -- Da 30 minuti prima dell'inizio (ANTICIPO_PRESENZE_MIN di src/lib/centro.js).
  if ((l.data + l.ora) at time zone 'Europe/Rome') - interval '30 minutes' > now() then
    raise exception 'presenze non ancora aperte' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.centro_prenotazioni p
                  where p.lezione_id = p_lezione and p.atleta_id = p_atleta)
     and not exists (select 1 from public.athlete_workouts aw
                      where aw.lezione_id = p_lezione and aw.athlete_id = p_atleta) then
    raise exception 'non prenotato a questa lezione' using errcode = 'P0001';
  end if;

  update public.athlete_workouts
     set status = case when p_presente then 'completed' else 'pending' end,
         completed_date = l.data
   where lezione_id = p_lezione and athlete_id = p_atleta;
  if not found then
    return 'senza_workout';
  end if;
  return 'ok';
end $$;

revoke execute on function public.centro_presenza(uuid, uuid, boolean) from public, anon;
grant execute on function public.centro_presenza(uuid, uuid, boolean) to authenticated;

commit;

-- ── Dopo: controllo (lettura) ───────────────────────────────────────────────
-- Deve dare una riga, security_definer = true:
--   select proname, prosecdef as security_definer from pg_proc
--    where proname = 'centro_presenza';
