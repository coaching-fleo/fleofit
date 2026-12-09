-- ═══════════════════════════════════════════════════════════════════════════
-- Quanti atleti di OGGI diventerebbero «liberi», cioè invisibili agli admin
-- (anche a demo@fleofit.it), con supabase/schema/registrazione_aperta_2026-12-09.sql.
--
-- SOLA LETTURA: non scrive niente e non ha bisogno della migrazione. Si esegue
-- nell'SQL editor di Supabase PRIMA di applicarla (docs/memoria/accesso.md,
-- «Registrazione aperta»). Se le righe non sono zero, ci si ferma e si decide
-- col committente.
--
-- «Libero» (la stessa regola di atleta_libero nella migrazione): la scheda è di
-- un account (athletes.id in auth.users) E nessuna riga in coach_atleti E
-- nessun codice d'invito usato E nessun centro.
-- Gli atleti creati a mano dal coach (senza account) NON sono liberi: restano visibili.
--
-- La colonna `e_staff` dice se è la scheda di un membro dello staff (admin o
-- coach): anche quelle rispondono al criterio, perché lo staff non ha un coach.
-- ═══════════════════════════════════════════════════════════════════════════

-- Il conteggio, diviso fra staff e atleti veri.
select count(*) filter (where s.email is null)     as atleti,
       count(*) filter (where s.email is not null) as schede_dello_staff,
       count(*)                                    as totale
  from public.athletes a
  join auth.users u on u.id = a.id
  left join public.staff s on s.email = lower(u.email)
 where not exists (select 1 from public.coach_atleti ca where ca.athlete_id = a.id)
   and not exists (select 1 from public.invitation_codes c where c.used_by = a.id)
   and not exists (select 1 from public.centro_membri m where m.utente_id = a.id);

-- Chi sono: nome, data di creazione dell'account, se è dello staff, se è
-- eliminato (deleted_at, ms) — senza email.
select a.name, a.surname,
       u.created_at::date      as creato_il,
       s.ruolo                 as ruolo_staff,
       a.deleted_at is not null as eliminato
  from public.athletes a
  join auth.users u on u.id = a.id
  left join public.staff s on s.email = lower(u.email)
 where not exists (select 1 from public.coach_atleti ca where ca.athlete_id = a.id)
   and not exists (select 1 from public.invitation_codes c where c.used_by = a.id)
   and not exists (select 1 from public.centro_membri m where m.utente_id = a.id)
 order by (s.email is not null), u.created_at;
