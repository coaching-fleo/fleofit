-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO di centro_orario_2026-12-11.sql (lezioni singole, chiusure, avvio
-- guidato). Solo se serve davvero: si applica a mano dal SQL editor, dopo il
-- backup, controllando che l'URL sia quello di produzione (riyqtcssllupakjtoehj).
-- Toglie tutto nell'ordine inverso e rimette la centro_genera_lezioni di
-- centro_2026-12-05.sql. Una transazione: o tutto o niente.
--
-- Cosa succede ai dati:
--  · le chiusure si perdono (la tabella se ne va); le lezioni che avevano annullato
--    RESTANO annullate: si riattivano a mano dalla settimana, se serve;
--  · ogni classe singola diventa una classe SPENTA con il giorno della sua lezione
--    (il vincolo di prima vuole almeno un giorno): la sua lezione resta se ha
--    prenotati o una storia, altrimenti, se è futura, il generatore la toglie
--    subito (una classe spenta non ha lezioni future vuote);
--  · «avvio guidato fatto» si perde: la procedura, nell'app nuova, sparisce con la
--    colonna.
-- Dopo: tools/verifica-centro.sql si ferma al caso 25 («non è applicata»): è giusto.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ── 7. il tempo reale: via centro_lezioni (centro_chiusure esce col drop) ──
-- ⚠️ Se centro_lezioni era nella pubblicazione già PRIMA della migrazione (il
-- controllo d della sezione 0), questa riga va tolta.
do $$
begin
  if exists (select 1 from pg_publication_tables
              where pubname = 'supabase_realtime' and schemaname = 'public'
                and tablename = 'centro_lezioni') then
    alter publication supabase_realtime drop table public.centro_lezioni;
  end if;
end $$;

-- ── 3. le funzioni dell'app ───────────────────────────────────────────────
drop function public.centro_avvio_fatto(uuid);
drop function public.centro_lezione_singola(uuid, date, time, text, smallint, smallint);

-- ── 4. e 5. trigger, policy e tabella delle chiusure ──────────────────────
drop trigger centro_lezioni_riattivata on public.centro_lezioni;
drop function public.centro_lezione_riattivata();
-- Il drop della tabella porta via policy e trigger, senza farli scattare.
drop table public.centro_chiusure;
drop function public.centro_chiusura_aggiunta(), public.centro_chiusura_tolta();

-- ── 2. il generatore di centro_2026-12-05.sql, parola per parola ──────────
-- (Senza il lucchetto del centro: serviva solo contro le chiusure, che qui se ne vanno.)
create or replace function public.centro_genera_lezioni(p_classe uuid default null) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
  oggi date := public.oggi_roma();
begin
  -- Via quelle che la classe non ha più (giorno tolto, classe spenta).
  delete from public.centro_lezioni l
   using public.centro_classi k
   where l.classe_id = k.id and (p_classe is null or k.id = p_classe)
     and l.data >= oggi
     and (not k.attiva or not (extract(isodow from l.data)::smallint = any(k.giorni)))
     and not exists (select 1 from public.centro_prenotazioni p where p.lezione_id = l.id)
     and not exists (select 1 from public.athlete_workouts aw where aw.lezione_id = l.id);

  -- Le altre future senza prenotazioni seguono la classe.
  update public.centro_lezioni l
     set ora = case when l.spostata then l.ora else k.ora end,
         durata_min = k.durata_min, posti = k.posti
    from public.centro_classi k
   where l.classe_id = k.id and (p_classe is null or k.id = p_classe)
     and l.data >= oggi
     and not exists (select 1 from public.centro_prenotazioni p where p.lezione_id = l.id)
     and ((l.durata_min, l.posti) is distinct from (k.durata_min, k.posti)
          or (not l.spostata and l.ora <> k.ora));

  insert into public.centro_lezioni (classe_id, centro_id, data, ora, durata_min, posti)
  select k.id, k.centro_id, d::date, k.ora, k.durata_min, k.posti
    from public.centro_classi k
   cross join generate_series(oggi::timestamp, (oggi + 28)::timestamp, interval '1 day') d
   where k.attiva and (p_classe is null or k.id = p_classe)
     and extract(isodow from d)::smallint = any(k.giorni)
  on conflict (classe_id, data) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.centro_genera_lezioni(uuid) from public, anon, authenticated;

-- ── 1. colonne e vincolo ──────────────────────────────────────────────────
alter table public.centro_lezioni drop column chiusura_id;  -- porta via l'indice centro_lezioni_chiusura

-- Le classi singole: spente, con il giorno della loro lezione (lunedì se non ne
-- hanno). L'update fa scattare centro_classi_lezioni, cioè il generatore qui sopra.
alter table public.centro_classi drop constraint centro_classi_giorni_check;
update public.centro_classi k
   set attiva = false,
       giorni = array[coalesce((select extract(isodow from min(l.data))::smallint
                                  from public.centro_lezioni l where l.classe_id = k.id),
                               1::smallint)]
 where k.singola;
alter table public.centro_classi add constraint centro_classi_giorni_check
  check (cardinality(giorni) between 1 and 7 and giorni <@ array[1,2,3,4,5,6,7]::smallint[]);
alter table public.centro_classi drop column singola;

alter table public.centri drop column avvio_guidato_fatto;

notify pgrst, 'reload schema';

commit;
