-- ═══════════════════════════════════════════════════════════════════════════
-- ✅ APPLICATA il 05/12/2026 (verifica passata). SÌ ESPLICITO del committente il 05/12/2026 («Sì, applico centro_coach»,
-- diciottesima eccezione, CLAUDE.md §0, 0-bis). Si applica a mano dal SQL
-- editor, controllando prima che l'URL sia quello di produzione
-- (riyqtcssllupakjtoehj). Va applicata DOPO centro_2026-12-05.sql.
--
-- Centro, piano 2 (docs/superpowers/plans/2026-12-05-centro-2-coach.md, Task 7):
-- la scheda «Coach» del titolare deve mostrare chi sono i coach del centro.
-- Oggi lo staff del centro legge le righe di `centro_membri`, ma non il nome
-- dei coach (la loro riga di `athletes` non è sua) né l'email (auth.users).
--
-- Una sola funzione, ADDITIVA: nessuna tabella, colonna o policy cambia.
-- Righe titolare e coach di quel centro, col nome (se ha una riga in
-- `athletes`) e l'email; vuota per chi non è staff di quel centro.
-- L'EMAIL la vede solo il titolare (o un admin, che entra come titolare):
-- agli altri coach arriva `null` (decisione del committente, 05/12/2026).
-- Dopo: tools/verifica-centro.sql (caso 23).
-- ═══════════════════════════════════════════════════════════════════════════

begin;

create or replace function public.centro_coach(p_centro uuid)
returns table(utente_id uuid, ruolo text, nome text, cognome text, email text)
language sql stable security definer set search_path = '' as $$
  select m.utente_id, m.ruolo, a.name, a.surname,
         case when public.titolare_centro(p_centro) then u.email::text end
    from public.centro_membri m
    left join public.athletes a on a.id = m.utente_id
    left join auth.users u on u.id = m.utente_id
   where m.centro_id = p_centro and m.ruolo in ('titolare', 'coach')
     and public.staff_centro(p_centro)
   order by (m.ruolo = 'titolare') desc, a.surname, a.name, u.email
$$;

revoke execute on function public.centro_coach(uuid) from public, anon;
grant execute on function public.centro_coach(uuid) to authenticated;

commit;
