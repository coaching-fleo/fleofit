-- ═══════════════════════════════════════════════════════════════════════════
-- PUSHFIT CHALLENGE: le prove per un ospite le fa partire SOLO un admin
-- (15/12/2026)
-- ⏳ SCRITTA, DA APPLICARE A MANO. Sì esplicito del committente in sessione
-- («Sì, preparala»): è la VENTISETTESIMA eccezione (CLAUDE.md §0, regola 0-bis:
-- lo schema è congelato). Si applica dal SQL editor di Supabase DOPO
-- challenge_ospiti_2026-12-14.sql, controllando PRIMA che l'URL sia quello di
-- produzione (`riyqtcssllupakjtoehj`). Subito dopo: tools/verifica-challenge.sql
-- (casi 1–34). Per tornare indietro: challenge_solo_admin_2026-12-15_indietro.sql.
--
-- Perché (decisione del committente): «l'ospite lo può gestire soltanto
-- l'admin; atleti e coach non possono mettere un ospite, solo fare le prove per
-- loro stessi». Fino a oggi un admin poteva abilitare chiunque a condurre
-- (`challenge_persone.conduce`), e chi era abilitato faceva partire prove per
-- altri: con un nome scritto al volo la prova nasceva «Ospite ufficiale».
-- L'app dal 15/12/2026 mostra «Fai partire per un ospite» solo agli admin; qui
-- lo stesso vale per il server, anche per le app vecchie e le chiamate dirette.
--
-- Cosa cambia:
--  · challenge_conduce() — ridefinita: vero SOLO per un admin che non sia
--    `demo@fleofit.it`. `challenge_persone.conduce` non conta più.
--    challenge_inizia_per e challenge_salva_per la chiamano già: si chiudono
--    da sole, senza riscriverle.
--  · `update challenge_persone set conduce = false`: nessuno resta abilitato,
--    così «Chi conduce le prove» nella pagina dello staff sparisce.
--
-- Cosa NON cambia: nessuna tabella, colonna, policy o trigger. La colonna
-- `conduce` resta (la leggono challenge_mia_scelta e le app già sugli Store)
-- ma da qui in poi non abilita nessuno.
--
-- Effetti da sapere:
--  · una prova condotta da un non admin, partita e non ancora salvata, non si
--    salva più (`non autorizzato`): l'app la mette in coda e non riesce mai.
--    Prima di applicare, conviene controllare che non ce ne siano di oggi:
--      select w.id, w.date, w.sections -> 'per' ->> 'nome' as ospite
--        from public.workouts w
--       where w.sections ? 'challenge' and jsonb_typeof(w.sections -> 'per') = 'object'
--         and coalesce(w.sections -> 'per' ->> 'fatta', 'false') <> 'true'
--         and not exists (select 1 from public.challenge_risultati x where x.workout_id = w.id)
--         and not exists (select 1 from public.staff s join auth.users u on lower(u.email) = lower(s.email)
--                          where u.id = w.creato_da and s.ruolo = 'admin');
--  · i tempi già condotti da un non admin RESTANO in classifica, com'erano.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- Chi chiama conduce le prove? Solo un admin. 🔴 Mai il revisore Apple, nemmeno
-- se fosse admin: una prova condotta scrive nella classifica pubblica.
create or replace function public.challenge_conduce() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.email_corrente() <> 'demo@fleofit.it'
     and public.e_admin()
$$;

-- I permessi restano quelli di challenge_ospiti_2026-12-14.sql: `create or
-- replace` non li tocca. Li si riscrive lo stesso, per chi legge solo questo file.
revoke execute on function public.challenge_conduce() from public, anon;
grant execute on function public.challenge_conduce() to authenticated;

-- Nessuno resta abilitato.
update public.challenge_persone set conduce = false where conduce;

commit;

-- Dopo, per verificare:
--   select count(*) from public.challenge_persone where conduce;   -- deve dare 0
--   select pg_get_functiondef('public.challenge_conduce()'::regprocedure);   -- senza challenge_persone
-- Poi eseguire tools/verifica-challenge.sql.
