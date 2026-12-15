-- ═══════════════════════════════════════════════════════════════════════════
-- PUSHFIT CHALLENGE: i parziali del primo in classifica (15/12/2026)
-- ⏳ SCRITTA, DA APPLICARE A MANO. Sì esplicito del committente in sessione
-- («Sì, preparala»): è la VENTOTTESIMA eccezione (CLAUDE.md §0, regola 0-bis:
-- lo schema è congelato). Si applica dal SQL editor di Supabase controllando
-- PRIMA che l'URL sia quello di produzione (`riyqtcssllupakjtoehj`). Subito
-- dopo: tools/verifica-challenge.sql (fino al caso 35). Per tornare indietro:
-- challenge_primo_2026-12-15_indietro.sql.
--
-- Perché: durante la prova, a ogni «Avanti», il tempo della stazione appena
-- chiusa diventa FUCSIA (il settore viola della Formula 1) sul telefono e
-- sulla TV se è più veloce della stessa stazione di chi è primo in classifica.
-- Oggi challenge_classifica dà solo il tempo totale: i parziali sono salvati
-- (challenge_risultati.parziali) ma nessuno li legge.
--
-- ADDITIVA: una funzione nuova, nessuna tabella, colonna, policy o trigger
-- cambia.
--  · challenge_parziali_primo(sesso) — il tempo e i parziali del PRIMO della
--    classifica di quel sesso, scelto con le stesse regole di
--    challenge_classifica (non nascosto, non fuori classifica, atleta non
--    eliminato; a pari tempo vince il risultato salvato prima). Nessun nome né
--    chiave: solo numeri. Classifica vuota = nessuna riga.
--
-- Chi: chiunque sia autenticato, come la classifica (che già dice il tempo
-- totale del primo). anon no.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

create or replace function public.challenge_parziali_primo(p_sesso text)
returns table (tempo_ms integer, parziali jsonb)
language sql stable security definer set search_path = '' as $$
  select r.tempo_ms, r.parziali
    from public.challenge_risultati r
    join public.challenge c on c.id = r.challenge_id and c.nome = 'PUSHFIT CHALLENGE'
    left join public.athletes a on a.id = r.utente_id
    left join public.challenge_persone p on p.utente_id = r.utente_id
   where r.sesso = p_sesso
     and not r.nascosto
     and (r.utente_id is null or (a.id is not null and a.deleted_at is null))
     and not coalesce(p.fuori_classifica, false)
   order by r.tempo_ms, r.creato_il, r.id
   limit 1
$$;

revoke execute on function public.challenge_parziali_primo(text) from public, anon;
grant execute on function public.challenge_parziali_primo(text) to authenticated;

commit;

-- Dopo, per verificare (deve stampare UNA riga):
--   select proname from pg_proc where proname = 'challenge_parziali_primo';
-- Poi eseguire tools/verifica-challenge.sql.
