#!/bin/bash
# Prova in locale la migrazione del centro e la sua verifica, su un database
# usa e getta (mai su Supabase). Serve un Postgres locale in ascolto:
#   PGHOST=<cartella del socket> PGPORT=<porta> tools/prova-centro/prova.sh
# Con SENZA_MIGRAZIONE=1 salta la migrazione (per vedere fallire la verifica);
# con SENZA_COACH=1 salta solo centro_coach; con SENZA_FK=1 salta la correzione
# della chiave esterna (per vedere fallire il caso 24).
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
fi
$P -f tools/verifica-centro.sql 2>&1 | tail -5
