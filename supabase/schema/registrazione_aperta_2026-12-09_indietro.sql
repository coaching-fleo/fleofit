-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO da supabase/schema/registrazione_aperta_2026-12-09.sql
-- Riporta funzioni, policy e permessi a com'erano PRIMA della migrazione.
-- ESEGUIBILE così com'è, in una transazione (o passa tutto, o niente).
-- Provato in locale: tools/prova-registrazione/prova.sh con CON_INDIETRO=1
-- (migrazione → verifica → questo file → stessa impronta di prima → verifica-centro).
--
-- ⚠️ Prima di applicare la migrazione va SALVATO il risultato della lettura
-- `pg_policies` della sezione 0: serve qui, al punto 3, per rimettere le due
-- policy globali di storage.objects come erano (condizione e ruoli).
--
-- L'ordine conta: prima le policy e le funzioni di prima (che non chiamano le
-- funzioni nuove), POI si tolgono le funzioni nuove. Al contrario, ogni
-- controllo di RLS che passa da mio_atleta fallirebbe («function does not
-- exist»): web, iOS e Android fermi.
--
-- I corpi qui sotto sono COPIATI dai file da cui vengono (stesso testo):
--   mio_atleta, elenco_staff, «athletes…», «Solo i coach … vocali» — multi_coach_2026-10-15.sql
--   vedo_workout — centro_2026-12-05.sql · centro_crea — centro_demo_2026-12-09.sql
--   «scarpe_catalogo staff», «scarpe foto update/delete» — scarpe_2026-11-02.sql
--   «pdf_coach lettura» — pdf_coach_2026-11-11.sql
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ── 0. l'interruttore non si legge più senza accesso ──
drop policy if exists "funzioni_app lettura anonima registrazione" on public.funzioni_app;

-- ── 1. le funzioni di prima (non chiamano atleta_libero né workout_di_liberi) ──
create or replace function public.mio_atleta(atleta uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or exists (select 1 from public.coach_atleti
                 where athlete_id = atleta and coach_id = auth.uid())
$$;

create or replace function public.vedo_workout(w uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.e_admin()
      or public.email_corrente() = 'federico_leo@hotmail.it'
      or exists (select 1 from public.athlete_workouts aw
                 where aw.workout_id = w
                   and (aw.athlete_id = auth.uid()
                        or (aw.lezione_id is null and public.mio_atleta(aw.athlete_id))))
      -- il segnaposto di un centro: vuoto, lo legge chiunque
      or exists (select 1 from public.centri c where c.segnaposto_id = w)
      -- il workout vero di una lezione che ho (anche dopo l'uscita: è la mia storia)
      or exists (select 1 from public.athlete_workouts aw
                 where aw.workout_lezione = w and aw.athlete_id = auth.uid())
      or exists (select 1 from public.workouts x
                 where x.id = w and x.centro_id is not null and public.staff_centro(x.centro_id))
      or exists (select 1 from public.centro_lezioni l
                 where l.workout_id = w
                   and (public.staff_centro(l.centro_id)
                        or (l.data >= public.oggi_roma() and not l.annullata
                            and public.atleta_attivo(l.centro_id))))
$$;

create or replace function public.centro_crea(p_nome text, p_email_titolare text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  u uuid; c uuid; s uuid; e text := lower(btrim(coalesce(p_email_titolare, '')));
begin
  if not public.e_admin() then
    raise exception 'non autorizzato' using errcode = '42501';
  end if;
  select id into u from auth.users where lower(email) = e;
  if u is null then
    raise exception 'account non trovato' using errcode = 'P0002';
  end if;
  insert into public.centri (nome, titolare_id) values (btrim(p_nome), u) returning id into c;
  -- Il segnaposto: senza autore e senza centro, così lo cambia solo un admin.
  -- `date` è obbligatoria in produzione (scoperto applicando, 05/12/2026).
  insert into public.workouts (title, date, sections, coach_notes, creato_da)
  values ('Allenamento al ' || btrim(p_nome), public.oggi_roma(),
          '{"category": "Custom", "isAutonomous": true, "segnapostoCentro": true}'::jsonb,
          'Il workout di questa lezione si vede con l''app aggiornata.',
          null)
  returning id into s;
  update public.centri set segnaposto_id = s where id = c;
  insert into public.centro_membri (centro_id, utente_id, ruolo) values (c, u, 'titolare');
  insert into public.staff (email, ruolo) values (e, 'coach') on conflict (email) do nothing;
  return c;
end $$;

drop function public.elenco_staff();
create function public.elenco_staff()
returns table(email text, ruolo text, user_id uuid, nome text)
language sql stable security definer set search_path = '' as $$
  select s.email, s.ruolo, u.id,
         nullif(btrim(coalesce(a.name, '') || ' ' || coalesce(a.surname, '')), '')
  from public.staff s
  left join auth.users u on lower(u.email) = s.email
  left join public.athletes a on a.id = u.id
  where public.e_admin()
  order by s.ruolo, s.email
$$;
revoke execute on function public.elenco_staff() from public, anon;
grant execute on function public.elenco_staff() to authenticated;

-- ── 2. le policy di prima sulle tabelle ──────────────────────────────────
drop policy "athletes proprio, del coach, admin" on public.athletes;
create policy "athletes proprio, del coach, admin" on public.athletes
  for all to authenticated
  using      (auth.uid() = id or public.mio_atleta(id))
  with check (auth.uid() = id or public.mio_atleta(id) or public.e_staff());

-- messaggi_coach: la policy di lettura di multi_coach_2026-10-15.sql, com'era.
drop policy "messaggi_coach lettura" on public.messaggi_coach;
create policy "messaggi_coach lettura" on public.messaggi_coach
  for select to authenticated
  using (autore = auth.uid()
         or public.e_admin()
         or public.e_mio_coach(autore)
         or (destinatari = 'tutti' and public.utente_admin(autore)));

do $$
begin
  if to_regclass('public.pdf_coach') is not null then
    drop policy if exists "pdf_coach lettura" on public.pdf_coach;
    -- `e_admin()`: com'è OGGI pdf_coach_2026-11-11.sql (cambiato il 10/12/2026,
    -- prima di essere applicato), quindi «com'era prima» della migrazione.
    create policy "pdf_coach lettura" on public.pdf_coach
      as permissive for select to authenticated
      using (
        coach_id = auth.uid()
        or public.e_admin()
        or public.e_mio_coach(coach_id)
        or exists (select 1 from public.athlete_workouts aw
                   join public.workouts w on w.id = aw.workout_id
                   where aw.athlete_id = auth.uid() and w.creato_da = pdf_coach.coach_id)
      );
  end if;
end $$;

drop policy "scarpe_catalogo creazione" on public.scarpe_catalogo;
drop policy "scarpe_catalogo modifica" on public.scarpe_catalogo;
drop policy "scarpe_catalogo cancellazione" on public.scarpe_catalogo;
create policy "scarpe_catalogo staff" on public.scarpe_catalogo
  as permissive for all to authenticated
  using      (public.e_staff() and public.email_corrente() <> 'demo@fleofit.it')
  with check (public.e_staff() and public.email_corrente() <> 'demo@fleofit.it');

-- ── 3. le policy di prima su storage.objects ─────────────────────────────
drop policy "scarpe foto update" on storage.objects;
drop policy "scarpe foto delete" on storage.objects;
create policy "scarpe foto update" on storage.objects
  for update to authenticated
  using      (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it')
  with check (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it');
create policy "scarpe foto delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'scarpe' and public.e_staff() and public.email_corrente() <> 'demo@fleofit.it');

drop policy "vocali modifica: proprietario o admin" on storage.objects;
drop policy "vocali cancellazione: proprietario o admin" on storage.objects;
create policy "Solo i coach possono aggiornare i vocali" on storage.objects
  for update to authenticated
  using (bucket_id = 'voice-notes' and public.e_staff());
create policy "Solo i coach possono eliminare i vocali" on storage.objects
  for delete to authenticated
  using (bucket_id = 'voice-notes' and public.e_staff());

-- Le due globali (multi_coach §7): la migrazione le ha ristrette ad
-- athlete-photos. Qui tornano come le descrive multi_coach §7 («per `public`
-- con `true`»). ⚠️ Se la lettura SALVATA della sezione 0 mostrava un'altra
-- condizione o altri ruoli, si correggono queste due righe PRIMA di eseguire.
-- Se prima non c'erano, la migrazione non le ha create e qui non si rimettono.
do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
             and policyname = 'consenti update a tutti') then
    drop policy "consenti update a tutti" on storage.objects;
    create policy "consenti update a tutti" on storage.objects for update to public using (true);
  end if;
  if exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
             and policyname = 'consenti delete a tutti') then
    drop policy "consenti delete a tutti" on storage.objects;
    create policy "consenti delete a tutti" on storage.objects for delete to public using (true);
  end if;
end $$;

-- ── 4. staff: l'UPDATE dal client torna com'era ───────────────────────────
revoke update (email, ruolo, creato_at) on public.staff from authenticated;
grant update on public.staff to anon, authenticated;

-- ── 5. solo ora si tolgono le funzioni nuove ─────────────────────────────
drop function public.iscrivimi_staff(text, text), public.codice_invito_coach(text),
  public.collega_coach(text, boolean), public.abilita_coach(text, boolean),
  public.centro_crea_interno(text, uuid), public.e_abilitato(), public.workout_di_liberi(uuid),
  public.atleta_libero(uuid), public.utente_registrato(uuid);

-- ── 6. la colonna ────────────────────────────────────────────────────────
-- ⚠️ I coach iscritti da soli restano in staff: senza la colonna diventano
-- coach come gli altri (con l'IA, per le Edge Function che leggono «colonna
-- assente = abilitato»). Quanti sono lo dice l'avviso qui sotto; se vanno
-- tolti, PRIMA di eseguire si scommenta la riga del delete.
do $$
begin
  raise notice 'coach iscritti da soli e non abilitati: %',
    (select count(*) from public.staff where abilitato_il is null);
end $$;
-- delete from public.staff where abilitato_il is null;
alter table public.staff drop column abilitato_il;

notify pgrst, 'reload schema';

commit;

-- Dopo: tools/verifica-centro.sql (deve passare); tools/verifica-registrazione.sql
-- si ferma su «FALLITO: 1.», ed è giusto così.
