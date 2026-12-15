-- ═══════════════════════════════════════════════════════════════════════════
-- INDIETRO da supabase/schema/challenge_solo_admin_2026-12-15.sql
-- Rimette challenge_conduce com'era in challenge_ospiti_2026-12-14.sql: un
-- admin (meno il demo) O chi ha `challenge_persone.conduce`.
-- ⚠️ Chi era abilitato NON torna abilitato: l'andata ha messo `conduce = false`
-- a tutti e non ha tenuto la lista. Va riabilitato a mano.
-- ⚠️ L'app dal 15/12/2026 mostra «Fai partire per un ospite» solo agli admin
-- comunque: tornare indietro qui riapre solo il server.
-- ESEGUIBILE così com'è, in una transazione.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

create or replace function public.challenge_conduce() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.email_corrente() <> 'demo@fleofit.it'
     and (public.e_admin()
          or exists (select 1 from public.challenge_persone p
                      where p.utente_id = auth.uid() and p.conduce))
$$;

revoke execute on function public.challenge_conduce() from public, anon;
grant execute on function public.challenge_conduce() to authenticated;

commit;

-- Dopo (deve comparire `challenge_persone`):
--   select pg_get_functiondef('public.challenge_conduce()'::regprocedure);
