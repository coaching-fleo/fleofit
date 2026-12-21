-- I promemoria degli atleti alle 7 e alle 21 italiane, d'inverno e d'estate (21/12/2026).
--
-- Il cron di Supabase gira in UTC: oggi parte alle 6 e alle 20 UTC, cioè alle 7 e
-- alle 21 d'inverno ma alle 8 e alle 22 d'estate. Qui ogni giro chiama due volte
-- (5 e 6 UTC, 19 e 20 UTC) con `ora`, e `send-reminders` lascia passare solo la
-- chiamata dell'ora giusta (`oraGiusta` di supabase/functions/send-reminders/promemoria.ts).
--
-- 🔴 ORDINE: PRIMA si pubblica `send-reminders` con `promemoria.ts`, POI questo
-- script. Con la funzione vecchia, che non conosce `ora`, ogni atleta riceverebbe
-- due notifiche al mattino e due la sera.
--
-- ⚠️ Controllare che l'indirizzo del SQL editor contenga riyqtcssllupakjtoehj
-- (la produzione): l'altro progetto non ha questi cron.
--
-- Non tocca schema, tabelle né policy: cambia solo orario e corpo dei due cron.
-- La chiave nel comando resta quella che c'è: si sostituisce solo il corpo JSON.

select cron.alter_job(jobid,
  schedule := '0 5,6 * * *',
  command  := replace(command, '{"mode":"morning"}', '{"mode":"morning","ora":7}'))
from cron.job where jobname = 'reminder-mattina';

select cron.alter_job(jobid,
  schedule := '0 19,20 * * *',
  command  := replace(command, '{"mode":"evening"}', '{"mode":"evening","ora":21}'))
from cron.job where jobname = 'reminder-sera';

-- Verifica: devono uscire due righe, con `0 5,6 * * *` e `0 19,20 * * *`,
-- e il corpo con "ora".
select jobname, schedule,
  substring(command from '\{"mode"[^}]*\}') as corpo
from cron.job where jobname like 'reminder%';

-- ── Per tornare indietro ────────────────────────────────────────────────────
-- select cron.alter_job(jobid, schedule := '0 6 * * *',
--   command := replace(command, '{"mode":"morning","ora":7}', '{"mode":"morning"}'))
-- from cron.job where jobname = 'reminder-mattina';
-- select cron.alter_job(jobid, schedule := '0 20 * * *',
--   command := replace(command, '{"mode":"evening","ora":21}', '{"mode":"evening"}'))
-- from cron.job where jobname = 'reminder-sera';
