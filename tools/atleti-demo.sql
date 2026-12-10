-- Tre atleti di prova per demo@fleofit.it (l'account del revisore Apple, coach semplice).
-- Solo DATI, nessuna modifica di schema. Da eseguire a mano nel SQL editor di
-- PRODUZIONE (URL con riyqtcssllupakjtoehj), DOPO aver creato i tre account:
--
--   Supabase → Authentication → Users → «Add user» → «Create new user», tre volte:
--     atleta1@pushfit.it · atleta2@pushfit.it · atleta3@pushfit.it
--   password a scelta (nessuno ci entrerà), «Auto Confirm User» acceso.
--
-- Lo script dà a ciascuno il profilo atleta e lo collega a demo@fleofit.it come
-- coach. Si può rieseguire: non duplica niente. I workout li assegna poi il demo
-- dall'app, così il revisore vede una situazione vera.

begin;

with nuovi(email, nome, cognome, nascita, peso, altezza) as (
  values
    ('atleta1@pushfit.it', 'Marco',  'Prova', date '1994-03-12', 78, 180),
    ('atleta2@pushfit.it', 'Giulia', 'Prova', date '1997-07-25', 60, 166),
    ('atleta3@pushfit.it', 'Luca',   'Prova', date '1990-11-02', 84, 183)
),
utenti as (
  select u.id, n.* from nuovi n join auth.users u on lower(u.email) = n.email
)
insert into public.athletes (id, name, surname, birth_date, weight, height)
select id, nome, cognome, nascita, peso, altezza from utenti
on conflict (id) do nothing;

insert into public.coach_atleti (athlete_id, coach_id)
select a.id, d.id
from auth.users a
join auth.users d on lower(d.email) = 'demo@fleofit.it'
where lower(a.email) in ('atleta1@pushfit.it', 'atleta2@pushfit.it', 'atleta3@pushfit.it')
on conflict do nothing;

-- Controllo: tre righe, ognuna con coach = demo@fleofit.it.
-- Se ne vedi meno di tre, un account non è stato creato o ha l'email scritta diversa.
select a.email as atleta, d.email as coach
from public.coach_atleti ca
join auth.users a on a.id = ca.athlete_id
join auth.users d on d.id = ca.coach_id
where lower(d.email) = 'demo@fleofit.it'
  and lower(a.email) like 'atleta_@pushfit.it';

commit;
