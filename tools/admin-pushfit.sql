-- Admin nuovo admin@pushfit.it al posto di demo@fleofit.it (richiesta del 10/12/2026).
-- Solo DATI della tabella staff, nessuna modifica di schema.
--
-- PRIMA: controllare che il progetto aperto sia quello di produzione
--        (URL con riyqtcssllupakjtoehj).
-- PRIMA: creare l'account a mano in Supabase → Authentication → Users →
--        «Add user» → «Create new user», email admin@pushfit.it, password scelta
--        da te, «Auto Confirm User» acceso.
-- POI:   incollare tutto questo nel SQL editor ed eseguirlo.

begin;

-- 1. admin@pushfit.it diventa admin (se c'è già, resta admin).
insert into public.staff (email, ruolo)
values ('admin@pushfit.it', 'admin')
on conflict (email) do update set ruolo = 'admin';

-- 2. demo@fleofit.it non è più admin: resta COACH (decisione del 10/12/2026).
--    È l'account del revisore di Apple: vede le schermate del coach, non quelle da admin.
update public.staff set ruolo = 'coach' where email = 'demo@fleofit.it';

-- 3. Controllo: admin@pushfit.it admin, demo@fleofit.it coach.
select email, ruolo from public.staff
where email in ('admin@pushfit.it', 'demo@fleofit.it');

commit;
