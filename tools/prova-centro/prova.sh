#!/bin/bash
# Prova in locale la migrazione del centro e la sua verifica, su un database
# usa e getta (mai su Supabase). Serve un Postgres locale in ascolto:
#   PGHOST=<cartella del socket> PGPORT=<porta> tools/prova-centro/prova.sh
# Con SENZA_MIGRAZIONE=1 salta la migrazione (per vedere fallire la verifica);
# con SENZA_COACH=1 salta solo centro_coach; con SENZA_FK=1 salta la correzione
# della chiave esterna (per vedere fallire il caso 24); con SENZA_ORARIO=1
# salta lezioni singole, chiusure e avvio guidato (per vedere fallire i casi 25–32).
set -e
cd "$(dirname "$0")/../.."
DB=prova_centro
psql -U postgres -d postgres -qc "drop database if exists $DB" -c "create database $DB"
P="psql -U postgres -d $DB -v ON_ERROR_STOP=1 -q"
$P -f tools/prova-centro/base-locale.sql
if [ -z "$SENZA_MIGRAZIONE" ]; then
  $P -f supabase/schema/centro_2026-12-05.sql
  $P -f supabase/schema/centro_correzione_2026-12-05.sql
  [ -z "$SENZA_COACH" ] && $P -f supabase/schema/centro_coach_2026-12-05.sql
  [ -z "$SENZA_FK" ] && $P -f supabase/schema/centro_fk_2026-12-05.sql
  [ -z "$SENZA_ORARIO" ] && $P -f supabase/schema/centro_orario_2026-12-11.sql
fi
$P -f tools/verifica-centro.sql 2>&1 | tail -5

# Con CON_DEMO=1 prova anche tools/centro-demo.sql (10/12/2026): crea in
# auth.users l'admin e i box1..8 di prova, lancia lo script DUE volte (il
# secondo giro deve dare gli stessi numeri), poi lo script che toglie tutto.
if [ -n "$CON_DEMO" ]; then
  $P -c "insert into auth.users (email) values ('admin@pushfit.it'), ('box1@test.pushfit.it'), ('box2@test.pushfit.it'), ('box3@test.pushfit.it'), ('box4@test.pushfit.it'), ('box5@test.pushfit.it'), ('box6@test.pushfit.it'), ('box7@test.pushfit.it'), ('box8@test.pushfit.it');
         insert into public.staff (email, ruolo) values ('admin@pushfit.it', 'admin') on conflict (email) do update set ruolo = 'admin';"
  echo "── centro-demo, primo giro"; $P -f tools/centro-demo.sql
  echo "── centro-demo, secondo giro"; $P -f tools/centro-demo.sql
  echo "── note degli atleti test"; $P -c "select a.name, a.notes from public.athletes a join auth.users u on u.id = a.id where u.email like '%@test.pushfit.it' order by 1"
  echo "── centro-demo-togli"; $P -f tools/centro-demo-togli.sql
fi
