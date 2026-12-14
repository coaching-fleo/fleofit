-- Il Centro: spegnerlo e riaccenderlo (14/12/2026).
-- Da incollare nel SQL editor di Supabase, progetto riyqtcssllupakjtoehj (produzione).
--
-- Un solo interruttore, la riga `centro` di `funzioni_app`, comanda tutto:
--   · la Home del centro, il selettore [Centro | Coach], le voci in Libreria e nella barra desktop;
--   · le pagine /centro, /mio-centro, /entra-centro;
--   · la voce «Centro» della riga «Vista» in Impostazioni (admin@pushfit.it);
--   · la scelta «Centro» nell'iscrizione: restano Atleta e Coach.
-- I dati (centri, classi, prenotazioni) restano tutti dove sono: si nasconde soltanto.
-- L'app legge l'interruttore una volta per avvio: chi ha l'app aperta vede il cambio
-- alla prossima apertura.
--
-- ⚠️ Le app già sugli Store PRIMA di questa modifica nascondono la Home del centro,
-- ma nell'iscrizione mostrano ancora la scelta «Centro».

-- ── SPEGNERE (per tutti, admin compresi) ────────────────────────────────────
update public.funzioni_app set stato = 'spenta', aggiornato_at = now() where nome = 'centro';

-- ── RIACCENDERE: togliere il commento a UNA delle due righe ─────────────────
-- update public.funzioni_app set stato = 'admin', aggiornato_at = now() where nome = 'centro';  -- solo gli admin
-- update public.funzioni_app set stato = 'tutti', aggiornato_at = now() where nome = 'centro';  -- per tutti

-- ── CONTROLLO ───────────────────────────────────────────────────────────────
select nome, stato, aggiornato_at from public.funzioni_app where nome = 'centro';
