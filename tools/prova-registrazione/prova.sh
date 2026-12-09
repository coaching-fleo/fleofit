#!/bin/bash
# Prova in locale la migrazione della registrazione aperta e la sua verifica,
# su un database usa e getta (mai su Supabase). Serve un Postgres locale:
#   PGHOST=<cartella del socket> PGPORT=<porta> tools/prova-registrazione/prova.sh
# Monta la copia ridotta del database com'è in produzione OGGI (base del
# centro + base-extra + pdf_coach + codici invito tempo 1 + le migrazioni del
# centro già applicate), poi la migrazione, poi la verifica. Dopo, rilancia
# anche tools/verifica-centro.sql: la migrazione non deve rompere il centro.
#
# Con SENZA_MIGRAZIONE=1 salta la migrazione (per vedere fallire la verifica).
# Con MIGRAZIONE=<file> prova un'altra copia della migrazione (le regole rotte
# apposta, una alla volta).
set -e
cd "$(dirname "$0")/../.."
DB=prova_registrazione
MIGRAZIONE=${MIGRAZIONE:-supabase/schema/registrazione_aperta_2026-12-09.sql}
psql -U postgres -d postgres -qc "drop database if exists $DB" -c "create database $DB"
P="psql -U postgres -d $DB -v ON_ERROR_STOP=1 -q"
$P -f tools/prova-centro/base-locale.sql
$P -f tools/prova-registrazione/base-extra.sql
$P -f supabase/schema/pdf_coach_2026-11-11.sql
$P -f supabase/schema/codici_invito_2026-11-11.sql
$P -f supabase/schema/centro_2026-12-05.sql
$P -f supabase/schema/centro_correzione_2026-12-05.sql
$P -f supabase/schema/centro_coach_2026-12-05.sql
$P -f supabase/schema/centro_fk_2026-12-05.sql 2>/dev/null
$P -f supabase/schema/centro_demo_2026-12-09.sql
if [ -z "$SENZA_MIGRAZIONE" ]; then
  $P -f "$MIGRAZIONE"
fi
$P -f tools/verifica-registrazione.sql 2>&1 | grep -E "FALLITO|PASSATI|AVVISO|ERRORE|ERROR:" || true
if [ -z "$SENZA_MIGRAZIONE" ]; then
  $P -f tools/verifica-centro.sql 2>&1 | grep -E "FALLITO|PASSATI|ERRORE|ERROR:" || true
fi
