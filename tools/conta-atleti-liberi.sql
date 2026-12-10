-- ═══════════════════════════════════════════════════════════════════════════
-- Quanti atleti di OGGI sono «liberi» per supabase/schema/registrazione_aperta_2026-12-09.sql.
-- Gli admin li VEDONO come oggi (decisione del committente, 10/12/2026: «l'admin
-- può vedere sempre tutto»). Cambia una cosa sola: le LORO notifiche (workout
-- completato, nota, vocale…) non vanno più agli admin, perché non hanno un
-- coach (send-reminders, `atleta_libero`). Vedere non è essere avvisati.
--
-- SOLA LETTURA: non scrive niente e non ha bisogno della migrazione. Si esegue
-- nell'SQL editor di Supabase PRIMA di applicarla (docs/memoria/accesso.md,
-- «Registrazione aperta»). Atteso: 0. Se non è zero, lo si dice al committente:
-- da quel momento gli avvisi di quegli atleti non arrivano più a nessuno, finché
-- un admin non dà loro un coach.
--
-- «Libero» (la stessa regola di atleta_libero nella migrazione): la scheda è di
-- un account (athletes.id in auth.users) E nessuna riga in coach_atleti E
-- nessun codice d'invito usato E nessun centro E non è dello staff.
-- Gli atleti creati a mano dal coach (senza account) NON sono liberi. Le schede
-- dello staff (admin e coach) nemmeno.
-- ═══════════════════════════════════════════════════════════════════════════

-- Il conteggio.
select count(*) as atleti_liberi
  from public.athletes a
  join auth.users u on u.id = a.id
 where not exists (select 1 from public.coach_atleti ca where ca.athlete_id = a.id)
   and not exists (select 1 from public.invitation_codes c where c.used_by = a.id)
   and not exists (select 1 from public.centro_membri m where m.utente_id = a.id)
   and not exists (select 1 from public.staff s where s.email = lower(u.email));

-- Chi sono: nome, data di creazione dell'account, se è eliminato (deleted_at,
-- ms) — senza email.
select a.name, a.surname,
       u.created_at::date       as creato_il,
       a.deleted_at is not null as eliminato
  from public.athletes a
  join auth.users u on u.id = a.id
 where not exists (select 1 from public.coach_atleti ca where ca.athlete_id = a.id)
   and not exists (select 1 from public.invitation_codes c where c.used_by = a.id)
   and not exists (select 1 from public.centro_membri m where m.utente_id = a.id)
   and not exists (select 1 from public.staff s where s.email = lower(u.email))
 order by u.created_at;
