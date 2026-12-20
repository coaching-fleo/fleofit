-- ═══════════════════════════════════════════════════════════════════════════
-- privacy_funzioni — tre funzioni mandano al telefono meno di quanto mandavano
-- Scritta il 20/12/2026 · sì del committente in sessione (controllo privacy:
-- «Sì, preparala»). TRENTASEIESIMA eccezione alla regola 0-bis di CLAUDE.md §0.
--
-- 🔴 Prima di eseguirla: controllare che l'URL del SQL editor sia del progetto
-- di produzione riyqtcssllupakjtoehj. Si applica A MANO.
-- Nessun ordine con l'app: le tre funzioni restituiscono gli stessi campi di
-- prima, alcuni vuoti o diversi. L'app di oggi e quelle già sugli Store le
-- leggono come prima.
--
-- Cosa cambia (controllo privacy del 19–20/12/2026):
--
-- 1. `team_scheda`: all'atleta arrivavano, per ogni compagno, le date d'invito
--    e di risposta (`invitato_il`, `risposto_il`), che servono solo al coach
--    (il reinvito dopo 3 giorni, `membriTeam.js`). Ora le riceve solo il coach;
--    all'atleta arrivano vuote. In più le funzioni dei team non si possono
--    chiamare senza account (il dump del 01/12 le dava anche ad `anon`).
--
-- 2. `challenge_classifica`:
--    · la si chiamava anche a challenge spenta, quindi chiunque si iscrivesse
--      leggeva nomi e tempi. Ora a challenge spenta risponde vuota (gli admin la
--      leggono sempre, come oggi);
--    · `chiave` era `md5(id dell'account)`, uguale per tutti: chi conosceva l'id
--      di una persona (per esempio dai compagni di team) la riconosceva in
--      classifica anche se aveva scelto le iniziali. Per chi non è admin ora è
--      l'md5 con un sale segreto (tabella `challenge_sale`, che nessuno legge):
--      stabile, ma non si collega all'id. Agli admin resta `md5(id)`, che serve
--      a «nascondi» (`challengeDb.js`) e a `challenge_salva_per`. L'atleta trova
--      la sua riga dal campo `mio`, non dalla chiave: l'app non cambia.
--
-- 3. `cestino_voci`: per ogni assegnazione mandava tutto il testo delle note
--    dell'atleta, ma il foglio di ripristino ne mostra solo l'RPE
--    (`rpeDichiarato` di `cestino.js`). Ora `notes` porta solo il segno
--    `[RPE: n/10]`, nella stessa forma: le app lo leggono come prima.
--
-- ⚠️ NON additiva: ridefinisce tre funzioni e toglie dei permessi ad `anon`.
-- Una tabella nuova (`challenge_sale`), additiva.
-- Indietro: privacy_funzioni_2026-12-20_indietro.sql
-- Verifica: tools/verifica-privacy-funzioni.sql
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ── 1. team_scheda ────────────────────────────────────────────────────────
-- Identica a team_2026-11-06.sql §4, salvo le due date, solo al coach.
create or replace function public.team_scheda(t uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  coach boolean := public.team_mio(t);
begin
  if not coach and not public.membro_team(t, array['invitato', 'dentro']) then
    return null;
  end if;
  return (
    select jsonb_build_object(
      'team', jsonb_build_object(
        'id', x.id, 'nome', x.nome, 'coach_id', x.coach_id, 'evento_id', x.evento_id,
        'classifica_visibile', x.classifica_visibile, 'chiuso_il', x.chiuso_il,
        'evento', (select jsonb_build_object('titolo', w.title, 'data', w.date)
                     from public.workouts w where w.id = x.evento_id)),
      'coach', jsonb_build_object('nome',
        coalesce((select btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, ''))
                    from public.athletes a where a.id = x.coach_id), 'Il tuo coach')),
      'membri', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'atleta_id', m.atleta_id, 'nome', a.name, 'cognome', a.surname,
                 'foto', a.photo_url, 'stato', m.stato,
                 'invitato_il', case when coach then m.invitato_il end,
                 'risposto_il', case when coach then m.risposto_il end)
               order by a.name)
          from public.team_membri m join public.athletes a on a.id = m.atleta_id
         where m.team_id = x.id
           and (coach or m.stato in ('invitato', 'dentro'))), '[]'::jsonb))
    from public.team x where x.id = t);
end $$;

-- Senza account, niente funzioni dei team. Con l'account restano: le policy
-- dei team (tutte `to authenticated`) girano come chi legge e le chiamano.
revoke execute on function public.team_scheda(uuid), public.team_mio(uuid),
  public.membro_team(uuid, text[]), public.atleta_del_coach_del_team(uuid, uuid),
  public.team_di_sfida(uuid), public.classifica_aperta(uuid)
  from public, anon;
grant execute on function public.team_scheda(uuid), public.team_mio(uuid),
  public.membro_team(uuid, text[]), public.atleta_del_coach_del_team(uuid, uuid),
  public.team_di_sfida(uuid), public.classifica_aperta(uuid)
  to authenticated, service_role;

-- ── 2. challenge_classifica ───────────────────────────────────────────────
-- Il sale della chiave: una riga, scelta a caso qui. Nessuno la legge da fuori.
create table if not exists public.challenge_sale (
  id smallint primary key default 1 check (id = 1),
  sale text not null
);
alter table public.challenge_sale enable row level security;
revoke all on public.challenge_sale from anon, authenticated;
insert into public.challenge_sale (id, sale)
  values (1, md5(gen_random_uuid()::text || clock_timestamp()::text || random()::text))
  on conflict (id) do nothing;

-- Identica a challenge_nome_2026-12-15.sql §3, salvo la chiave e l'interruttore.
create or replace function public.challenge_classifica(p_sesso text)
returns table (posizione integer, chiave text, nome text, tempo_ms integer, ospite boolean, mio boolean)
language sql stable security definer set search_path = '' as $$
  with righe as (
    select r.id, r.utente_id, r.nome_libero, r.tempo_ms, r.creato_il, r.ospite_manuale,
           coalesce(
             case when public.e_admin() then md5(r.utente_id::text)
                  else md5((select s.sale from public.challenge_sale s where s.id = 1) || r.utente_id::text) end,
             'm:' || r.id::text) as chiave
      from public.challenge_risultati r
      join public.challenge c on c.id = r.challenge_id and c.nome = 'PUSHFIT CHALLENGE'
      left join public.athletes a on a.id = r.utente_id
      left join public.challenge_persone p on p.utente_id = r.utente_id
     where r.sesso = p_sesso
       and not r.nascosto
       and (r.utente_id is null or (a.id is not null and a.deleted_at is null))
       and not coalesce(p.fuori_classifica, false)
       and (public.challenge_accesa() or public.e_admin())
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

revoke execute on function public.challenge_classifica(text) from public, anon;
grant execute on function public.challenge_classifica(text) to authenticated;

-- ── 3. cestino_voci ───────────────────────────────────────────────────────
-- Identica a cestino_workout_2026-11-19.sql §4, salvo `notes`: solo il segno
-- dell'RPE in testa (lo stesso che legge `rpeDichiarato` di src/lib/rpe.js).
create or replace function public.cestino_voci(c uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.cestino_workout;
begin
  r := public.cestino_riga(c);
  return coalesce((
    select jsonb_agg(v order by ord)
      from (
        select 1 as ord, jsonb_build_object(
                 'tipo', 'assegnazione',
                 'id', a -> 'riga' ->> 'id',
                 'atleta', coalesce(a ->> 'nome_atleta', 'Atleta'),
                 'stato', a -> 'riga' ->> 'status',
                 'data', a -> 'riga' ->> 'completed_date',
                 -- Solo l'RPE e il «c'è una nota vocale», e solo di chi il coach vede ancora.
                 'notes', case when public.cestino_motivo_atleta((a -> 'riga' ->> 'athlete_id')::uuid) is null
                               then substring(a -> 'riga' ->> 'notes' from '^\[RPE:\s*\d+/10\]') end,
                 'nota_vocale', public.cestino_motivo_atleta((a -> 'riga' ->> 'athlete_id')::uuid) is null
                                and coalesce(a -> 'riga' ->> 'voice_note_url', '') <> ''
                                and position('#deleted=' in a -> 'riga' ->> 'voice_note_url') = 0,
                 'ripristinabile', public.cestino_motivo_atleta((a -> 'riga' ->> 'athlete_id')::uuid) is null,
                 'motivo', public.cestino_motivo_atleta((a -> 'riga' ->> 'athlete_id')::uuid)
               ) as v
          from jsonb_array_elements(r.copia -> 'assegnazioni') a
        union all
        select 2, jsonb_build_object(
                 'tipo', 'sfida',
                 'id', s -> 'riga' ->> 'id',
                 'team', coalesce(s ->> 'nome_team', 'Team'),
                 'metrica', s -> 'riga' ->> 'metrica',
                 'ripristinabile', exists (select 1 from public.team t where t.id = (s -> 'riga' ->> 'team_id')::uuid),
                 'motivo', case when exists (select 1 from public.team t where t.id = (s -> 'riga' ->> 'team_id')::uuid)
                                then null else 'team sciolto' end
               )
          from jsonb_array_elements(r.copia -> 'sfide') s
      ) x
  ), '[]'::jsonb);
end $$;

revoke execute on function public.cestino_voci(uuid) from public, anon;
grant execute on function public.cestino_voci(uuid) to authenticated;

commit;
