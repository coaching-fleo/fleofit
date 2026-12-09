-- ═══════════════════════════════════════════════════════════════════════════
-- Centro — anche demo@fleofit.it crea i centri (09/12/2026).
-- Da applicare a mano dal SQL editor, DOPO centro_2026-12-05.sql e
-- centro_correzione_2026-12-05.sql. Progetto: riyqtcssllupakjtoehj.
--
-- Richiesta del committente in sessione: «voglio farlo anche con demo@fleofit.it».
-- Fino a oggi centro_crea rifiutava il demo («non autorizzato») perché il
-- revisore App Store non creasse centri veri. Rischio accettato, come per gli
-- altri poteri da admin del demo: chi entra col demo può creare un centro e
-- nominarne titolare un account esistente, che entra in `staff` come coach.
--
-- Ridefinisce SOLO centro_crea, identica a centro_correzione_2026-12-05.sql
-- tranne il controllo sull'email. Nessuna tabella, nessuna policy.
-- Dopo: rilanciare tools/verifica-centro.sql.
-- Per tornare indietro: riapplicare centro_crea da centro_correzione_2026-12-05.sql.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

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

commit;
