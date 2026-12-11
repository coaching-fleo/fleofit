-- ═══════════════════════════════════════════════════════════════════════════
-- Centro: lezioni singole, chiusure, avvio guidato (11/12/2026)
-- ⏳ SCRITTA, DA APPLICARE A MANO. Serve il sì ESPLICITO del committente: sarebbe
-- la VENTITREESIMA eccezione (CLAUDE.md §0, regola 0-bis: lo schema è congelato).
-- Si applica dal SQL editor DOPO il backup, controllando PRIMA che l'URL sia
-- quello di produzione (riyqtcssllupakjtoehj). Va dopo centro_2026-12-05.sql (e
-- le sue correzioni). Subito dopo: tools/verifica-centro.sql (casi 25–32).
-- Provata prima in locale con tools/prova-centro/prova.sh.
--
-- Spec: docs/superpowers/specs/2026-12-11-centro-orario-guidato-design.md
-- Piano: docs/superpowers/plans/2026-12-11-centro-orario-guidato.md
--
-- ADDITIVA:
--  · centro_classi.singola        — la classe di una lezione singola: nessun giorno
--                                   fisso, una lezione sola, creata con
--                                   centro_lezione_singola. Le app sugli Store la
--                                   vedono fra le classi: accettato perché
--                                   l'interruttore `centro` è ancora spento.
--  · centro_lezioni.chiusura_id   — la chiusura che ha annullato la lezione (null =
--                                   non annullata da una chiusura). 🔴 SENZA chiave
--                                   esterna, apposta: una seconda relazione fra
--                                   tabelle già collegate fa rifiutare a PostgREST
--                                   le letture (PGRST201, docs/memoria/centro.md).
--  · centri.avvio_guidato_fatto   — la procedura guidata è stata fatta o saltata:
--                                   non ricompare su un altro dispositivo.
--  · centro_chiusure              — i giorni chiusi, di tutto il box (classe_id
--                                   null) o di una classe. Legge e scrive solo lo
--                                   staff del centro; l'atleta no. Nessun update:
--                                   una chiusura si toglie e si rifà.
--  · i trigger delle chiusure      — chiudere annulla le lezioni del giorno non già
--                                   annullate e non ancora cominciate; riaprire
--                                   riattiva SOLO quelle annullate da quella
--                                   chiusura (o le passa a un'altra che le copre
--                                   ancora); ripristinare a mano una lezione le
--                                   toglie la chiusura.
--  · centro_lezione_singola(…), centro_avvio_fatto(…) — le due funzioni nuove.
--  · Realtime: centro_lezioni e centro_chiusure in `supabase_realtime` (la RLS
--    vale anche sul canale).
--
-- ⚠️ NON ADDITIVA (ridefinisce cose che ci sono):
--  · il vincolo `centro_classi_giorni_check`: una classe singola ha zero giorni,
--    le altre da 1 a 7 come oggi.
--  · centro_genera_lezioni: salta le classi singole nei tre passi (oggi il primo
--    passo cancellerebbe la lezione singola, il cui giorno non è fra i `giorni`)
--    e non crea lezioni nei giorni chiusi.
--
-- Per tornare indietro: centro_orario_2026-12-11_indietro.sql.
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 0. Controlli (letture). Da guardare a occhio PRIMA di applicare. ───────
-- a) La versione di Postgres: `unique nulls not distinct` vuole la 15 o più.
--    select version();
--
-- b) Il vincolo sui giorni di oggi. Atteso: centro_classi_giorni_check, con
--    `cardinality(giorni) >= 1 AND <= 7 AND giorni <@ ARRAY[1..7]`. Se il nome è
--    un altro, ci si ferma (la migrazione lo toglie per nome).
--    select conname, pg_get_constraintdef(oid) from pg_constraint
--     where conrelid = 'public.centro_classi'::regclass and contype = 'c';
--
-- c) Il generatore di oggi: deve essere quello di centro_2026-12-05.sql (tre passi,
--    nessun `singola`, nessuna `centro_chiusure`).
--    select pg_get_functiondef('public.centro_genera_lezioni(uuid)'::regprocedure);
--
-- d) Il tempo reale: la pubblicazione c'è, non è «for all tables», e quali tabelle
--    del centro ha già (una già dentro si salta, non è un errore).
--    select pubname, puballtables from pg_publication where pubname = 'supabase_realtime';
--    select tablename from pg_publication_tables
--     where pubname = 'supabase_realtime' and tablename like 'centro%';
--
-- e) Nessuna policy su centro_lezioni oltre alle due di centro_2026-12-05.sql
--    («centro_lezioni lettura membri», «centro_lezioni modifica staff»).
--    select policyname, cmd, qual, with_check from pg_policies
--     where schemaname = 'public' and tablename = 'centro_lezioni';
--
-- Dopo: tools/verifica-centro.sql (deve finire con TUTTI I CONTROLLI DEL CENTRO
-- SONO PASSATI), poi una lettura vera via REST di
-- `centro_lezioni?select=*,workouts(id)` (con la chiave anon e un utente vero):
-- deve rispondere 200, non PGRST201.


begin;

-- ── 1. le colonne e la tabella ────────────────────────────────────────────
alter table public.centro_classi
  add column singola boolean not null default false;
-- Il check di oggi era inline (nome dato da Postgres): si toglie e si rimette
-- con lo stesso nome, così chi legge un errore trova sempre lo stesso vincolo.
alter table public.centro_classi drop constraint centro_classi_giorni_check;
alter table public.centro_classi add constraint centro_classi_giorni_check check (
  case when singola then cardinality(giorni) = 0
       else cardinality(giorni) between 1 and 7
            and giorni <@ array[1,2,3,4,5,6,7]::smallint[]
  end);

-- Nessuna chiave esterna verso centro_chiusure (PGRST201, vedi in testa).
alter table public.centro_lezioni add column chiusura_id uuid;
create index centro_lezioni_chiusura on public.centro_lezioni (chiusura_id)
  where chiusura_id is not null;

alter table public.centri
  add column avvio_guidato_fatto boolean not null default false;

create table public.centro_chiusure (
  id        uuid primary key default gen_random_uuid(),
  centro_id uuid not null references public.centri (id) on delete cascade,
  data      date not null,
  classe_id uuid references public.centro_classi (id) on delete cascade,  -- null = tutto il box
  nota      text check (nota is null or char_length(nota) <= 120),
  creato_da uuid default auth.uid(),
  creato_il timestamptz default now(),
  -- Una chiusura del box (classe null) per giorno, e una per classe.
  unique nulls not distinct (centro_id, data, classe_id)
);


-- ── 2. il generatore: salta le classi singole e i giorni chiusi ───────────
-- Come in centro_2026-12-05.sql, con `and not k.singola` nei tre passi e, nel
-- terzo, nessuna lezione nei giorni chiusi (per tutto il box o per la classe).
--
-- 🔒 Il LUCCHETTO DEL CENTRO. Generatore e trigger delle chiusure prendono
-- `pg_advisory_xact_lock(hashtext('centro_chiusure'), hashtext(<centro>))`, che
-- dura fino alla fine della transazione. Senza, due transazioni insieme non si
-- vedono (provato in locale con due sessioni, 11/12/2026):
--  · il generatore non vede una chiusura non ancora confermata e crea una lezione
--    ATTIVA nel giorno chiuso; la chiusura, a sua volta, non vede quella lezione;
--  · due staff che riaprono insieme la chiusura della classe e quella del box
--    dello stesso giorno si passano le lezioni a vicenda: restano annullate con
--    una chiusura_id che non esiste più.
-- Col lucchetto la seconda aspetta la prima, e i suoi comandi (in READ COMMITTED,
-- come PostgREST: un'istantanea nuova a ogni comando) vedono quello che la prima
-- ha confermato. Un lucchetto per centro, non per giorno: le chiusure sono rare,
-- e il generatore copre 29 giorni (29 lucchetti a centro, per niente). Il
-- generatore li prende in ordine di id e PRIMA di scrivere, così due generatori
-- non si incrociano.
create or replace function public.centro_genera_lezioni(p_classe uuid default null) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  n int;
  oggi date := public.oggi_roma();
  c uuid;
begin
  -- Il lucchetto di ogni centro toccato (vedi sopra), prima di qualunque scrittura.
  for c in select distinct k.centro_id from public.centro_classi k
            where p_classe is null or k.id = p_classe
            order by 1
  loop
    perform pg_advisory_xact_lock(hashtext('centro_chiusure'), hashtext(c::text));
  end loop;

  -- Via quelle che la classe non ha più (giorno tolto, classe spenta).
  delete from public.centro_lezioni l
   using public.centro_classi k
   where l.classe_id = k.id and (p_classe is null or k.id = p_classe)
     and not k.singola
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
     and not k.singola
     and l.data >= oggi
     and not exists (select 1 from public.centro_prenotazioni p where p.lezione_id = l.id)
     and ((l.durata_min, l.posti) is distinct from (k.durata_min, k.posti)
          or (not l.spostata and l.ora <> k.ora));

  insert into public.centro_lezioni (classe_id, centro_id, data, ora, durata_min, posti)
  select k.id, k.centro_id, d::date, k.ora, k.durata_min, k.posti
    from public.centro_classi k
   cross join generate_series(oggi::timestamp, (oggi + 28)::timestamp, interval '1 day') d
   where k.attiva and (p_classe is null or k.id = p_classe)
     and not k.singola
     and extract(isodow from d)::smallint = any(k.giorni)
     and not exists (select 1 from public.centro_chiusure ch
                     where ch.centro_id = k.centro_id and ch.data = d::date
                       and (ch.classe_id is null or ch.classe_id = k.id))
  on conflict (classe_id, data) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;


-- ── 3. le funzioni che l'app chiama ───────────────────────────────────────

-- «Aggiungi lezione»: una lezione fuori dall'orario fisso, in un giorno. Crea la
-- classe `singola` (senza giorni: il generatore non la tocca) e la sua unica
-- lezione, insieme. Torna l'id della lezione. Solo lo staff del centro, mai nel
-- passato (data e ora contate in Italia). Anche in un giorno chiuso: chi la
-- aggiunge a mano la vuole (scelta del costruttore).
create or replace function public.centro_lezione_singola(
  p_centro uuid, p_data date, p_ora time, p_nome text, p_durata smallint, p_posti smallint)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  k uuid;
  l uuid;
begin
  if not public.staff_centro(p_centro) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  if p_data is null or p_ora is null
     or ((p_data + p_ora) at time zone 'Europe/Rome') <= now() then
    raise exception 'lezione passata' using errcode = '22023';
  end if;
  -- I limiti di nome, durata e posti sono quelli dei vincoli della classe.
  insert into public.centro_classi (centro_id, nome, giorni, ora, durata_min, posti, singola)
  values (p_centro, btrim(p_nome), '{}', p_ora, p_durata, p_posti, true)
  returning id into k;
  insert into public.centro_lezioni (classe_id, centro_id, data, ora, durata_min, posti)
  values (k, p_centro, p_data, p_ora, p_durata, p_posti)
  returning id into l;
  return l;
end $$;

-- La procedura guidata è fatta (o saltata): solo il titolare (o un admin).
create or replace function public.centro_avvio_fatto(p_centro uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.titolare_centro(p_centro) then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  update public.centri set avvio_guidato_fatto = true where id = p_centro;
end $$;


-- ── 4. i trigger ──────────────────────────────────────────────────────────
-- Girano come proprietario (security definer): il client non scrive le lezioni
-- se non nelle colonne annullata, ora e spostata.

-- Chiudere: annulla le lezioni del giorno (tutte, o della classe) che non sono
-- già annullate e non sono ancora cominciate, e ci scrive la chiusura. Quelle
-- annullate a mano restano «a mano»: riaprire non le tocca.
create or replace function public.centro_chiusura_aggiunta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Il lucchetto del centro (vedi il generatore): una lezione che il generatore
  -- sta creando ora la vediamo dopo il suo commit, e la annulliamo.
  perform pg_advisory_xact_lock(hashtext('centro_chiusure'), hashtext(new.centro_id::text));
  update public.centro_lezioni l
     set annullata = true, chiusura_id = new.id
   where l.centro_id = new.centro_id and l.data = new.data
     and (new.classe_id is null or l.classe_id = new.classe_id)
     and not l.annullata
     and ((l.data + l.ora) at time zone 'Europe/Rome') > now();
  return new;
end $$;
create trigger centro_chiusure_annulla
  after insert on public.centro_chiusure
  for each row execute function public.centro_chiusura_aggiunta();

-- Riaprire: le lezioni annullate da QUESTA chiusura, non ancora cominciate,
-- passano a un'altra chiusura che copre ancora quel giorno e quella classe (il
-- box chiuso resta chiuso anche se si toglie la chiusura di una classe); le
-- altre tornano attive. Poi le classi del giorno riaperto rigenerano le lezioni
-- che il generatore aveva saltato (chiusure lontane, classi nate a giorno chiuso):
-- senza, mancherebbero fino al cron della notte.
create or replace function public.centro_chiusura_tolta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  k uuid;
begin
  -- Il lucchetto del centro (vedi il generatore): chi riapre un'altra chiusura
  -- dello stesso giorno aspetta, e poi vede le lezioni che gli abbiamo passato.
  perform pg_advisory_xact_lock(hashtext('centro_chiusure'), hashtext(old.centro_id::text));
  update public.centro_lezioni l
     set chiusura_id = (select x.id from public.centro_chiusure x
                         where x.id <> old.id and x.centro_id = l.centro_id and x.data = l.data
                           and (x.classe_id is null or x.classe_id = l.classe_id)
                         order by x.classe_id nulls first, x.id
                         limit 1)
   where l.chiusura_id = old.id
     and ((l.data + l.ora) at time zone 'Europe/Rome') > now()
     and exists (select 1 from public.centro_chiusure x
                  where x.id <> old.id and x.centro_id = l.centro_id and x.data = l.data
                    and (x.classe_id is null or x.classe_id = l.classe_id));

  update public.centro_lezioni l
     set annullata = false, chiusura_id = null
   where l.chiusura_id = old.id
     and ((l.data + l.ora) at time zone 'Europe/Rome') > now();

  -- Solo se il centro c'è ancora: cancellando un centro le chiusure se ne vanno
  -- in cascata, e una lezione nuova di un centro che non esiste più sarebbe un errore.
  if old.data between public.oggi_roma() and public.oggi_roma() + 28
     and exists (select 1 from public.centri c where c.id = old.centro_id) then
    for k in select x.id from public.centro_classi x
              where x.centro_id = old.centro_id and x.attiva and not x.singola
                and (old.classe_id is null or x.id = old.classe_id)
    loop
      perform public.centro_genera_lezioni(k);
    end loop;
  end if;
  return old;
end $$;
create trigger centro_chiusure_riapri
  after delete on public.centro_chiusure
  for each row execute function public.centro_chiusura_tolta();

-- Una lezione annullata che torna attiva (a mano, o riaprendo) non appartiene
-- più a nessuna chiusura: l'atleta la deve rivedere.
create or replace function public.centro_lezione_riattivata() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.chiusura_id := null;
  return new;
end $$;
create trigger centro_lezioni_riattivata
  before update on public.centro_lezioni
  for each row when (old.annullata and not new.annullata)
  execute function public.centro_lezione_riattivata();


-- ── 5. le policy ──────────────────────────────────────────────────────────
alter table public.centro_chiusure enable row level security;

-- Nessun update (una chiusura si toglie e si rifà); niente all'anon.
revoke all on public.centro_chiusure from anon;
revoke update on public.centro_chiusure from authenticated;
grant select, insert, delete on public.centro_chiusure to authenticated;

create policy "centro_chiusure lettura staff" on public.centro_chiusure
  for select to authenticated using (public.staff_centro(centro_id));

-- Da oggi in poi (Italia), a nome proprio, e la classe (se c'è) del centro stesso.
create policy "centro_chiusure creazione staff" on public.centro_chiusure
  for insert to authenticated
  with check (public.staff_centro(centro_id)
              and data >= public.oggi_roma()
              and creato_da = auth.uid()
              and (classe_id is null
                   or exists (select 1 from public.centro_classi k
                              where k.id = classe_id
                                and k.centro_id = centro_chiusure.centro_id)));

create policy "centro_chiusure cancellazione staff" on public.centro_chiusure
  for delete to authenticated using (public.staff_centro(centro_id));


-- ── 6. i permessi sulle funzioni ──────────────────────────────────────────
-- Come le altre del centro: via a PUBLIC e anon, ad `authenticated`.
revoke execute on function
  public.centro_lezione_singola(uuid, date, time, text, smallint, smallint),
  public.centro_avvio_fatto(uuid)
  from public, anon;
grant execute on function
  public.centro_lezione_singola(uuid, date, time, text, smallint, smallint),
  public.centro_avvio_fatto(uuid)
  to authenticated;
-- Il generatore resta di servizio (ridefinirlo non tocca i permessi, ma su
-- Supabase non si sa mai: lo si richiude).
revoke execute on function public.centro_genera_lezioni(uuid) from public, anon, authenticated;
revoke execute on function public.centro_chiusura_aggiunta(), public.centro_chiusura_tolta(),
  public.centro_lezione_riattivata() from public, anon, authenticated;


-- ── 7. il tempo reale ─────────────────────────────────────────────────────
-- Solo se la pubblicazione c'è (sulla copia locale no) e non è «for all tables»;
-- una tabella già dentro si salta.
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'supabase_realtime non c''è: tempo reale saltato';
    return;
  end if;
  if (select puballtables from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach t in array array['centro_lezioni', 'centro_chiusure'] loop
    if not exists (select 1 from pg_publication_tables
                    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- PostgREST rilegge lo schema (colonne, tabella e funzioni nuove).
notify pgrst, 'reload schema';

commit;
