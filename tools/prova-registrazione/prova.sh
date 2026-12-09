#!/bin/bash
# Prova in locale la migrazione della registrazione aperta e la sua verifica,
# su un database usa e getta (mai su Supabase). Serve un Postgres locale:
#   PGHOST=<cartella del socket> PGPORT=<porta> tools/prova-registrazione/prova.sh
# Monta la copia ridotta del database com'è in produzione OGGI (base del
# centro + base-extra + pdf_coach + le migrazioni del centro già applicate),
# poi la migrazione, poi la verifica. Dopo, rilancia anche
# tools/verifica-centro.sql: la migrazione non deve rompere il centro.
#
# Con SENZA_MIGRAZIONE=1 salta la migrazione (per vedere fallire la verifica).
# Esce con 1 se una verifica si ferma su FALLITO o su un errore (prima usciva 0).
# Con MIGRAZIONE=<file> prova un'altra copia della migrazione (le regole rotte
# apposta, una alla volta).
# Con CON_CODICI=1 carica anche il tempo 1 di codici_invito_2026-11-11.sql
# (riscatta_codice_invito, codice_invito_valido): in produzione, al 09/12/2026,
# NON è applicato, quindi di base non si carica. In tutti e due i casi la
# migrazione non deve creare né cambiare quelle due funzioni (caso 10): qui si
# confronta la loro impronta (firma, corpo, permessi) prima e dopo.
# Con CON_INDIETRO=1, dopo la verifica applica anche
# registrazione_aperta_2026-12-09_indietro.sql e controlla che funzioni, policy
# e permessi toccati siano TORNATI come prima (stessa impronta), poi
# verifica-centro.
set -e
cd "$(dirname "$0")/../.."
DB=prova_registrazione
MIGRAZIONE=${MIGRAZIONE:-supabase/schema/registrazione_aperta_2026-12-09.sql}
psql -U postgres -d postgres -qc "drop database if exists $DB" -c "create database $DB"
P="psql -U postgres -d $DB -v ON_ERROR_STOP=1 -q"
$P -f tools/prova-centro/base-locale.sql
$P -f tools/prova-registrazione/base-extra.sql
$P -f supabase/schema/pdf_coach_2026-11-11.sql
if [ -n "$CON_CODICI" ]; then
  $P -f supabase/schema/codici_invito_2026-11-11.sql
fi
$P -f supabase/schema/centro_2026-12-05.sql >/dev/null
$P -f supabase/schema/centro_correzione_2026-12-05.sql
$P -f supabase/schema/centro_coach_2026-12-05.sql
$P -f supabase/schema/centro_fk_2026-12-05.sql 2>/dev/null
$P -f supabase/schema/centro_demo_2026-12-09.sql
IMPRONTA="select coalesce(string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') '
  || md5(p.prosrc) || ' ' || coalesce(p.proacl::text, '-'), ' | ' order by p.oid), 'nessuna')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('riscatta_codice_invito', 'codice_invito_valido')"
PRIMA=$($P -Atc "$IMPRONTA")
# Ciò che la migrazione tocca: funzioni (corpo, permessi), policy di athletes,
# scarpe_catalogo, pdf_coach e storage.objects, colonne e permessi di staff.
STATO="select string_agg(x, E'\\n' order by x) from (
  select 'f ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') '
    || pg_get_function_result(p.oid) || ' ' || md5(p.prosrc) || ' ' || coalesce(p.proacl::text, '-') x
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
  union all
  select 'p ' || schemaname || '.' || tablename || ' ' || policyname || ' ' || permissive || ' ' || cmd
    || ' ' || roles::text || ' ' || coalesce(qual, '-') || ' ' || coalesce(with_check, '-')
    from pg_policies where (schemaname, tablename) in
      (('public','athletes'), ('public','funzioni_app'), ('public','scarpe_catalogo'), ('public','pdf_coach'), ('public','messaggi_coach'), ('storage','objects'))
  union all
  select 'c staff.' || attname from pg_attribute where attrelid = 'public.staff'::regclass and attnum > 0 and not attisdropped
  union all
  select 'g ' || grantee || ' ' || privilege_type || coalesce(' ' || column_name, '')
    from information_schema.column_privileges where table_schema = 'public' and table_name = 'staff'
      and grantee in ('anon', 'authenticated') and privilege_type = 'UPDATE'
) t"
STATO_PRIMA=$($P -Atc "$STATO")
if [ -z "$SENZA_MIGRAZIONE" ]; then
  $P -f "$MIGRAZIONE"
  DOPO=$($P -Atc "$IMPRONTA")
  if [ "$PRIMA" != "$DOPO" ]; then
    echo "FALLITO: 10. la migrazione ha toccato riscatta_codice_invito/codice_invito_valido"
    echo "  prima: $PRIMA"
    echo "  dopo:  $DOPO"
    exit 1
  fi
  echo "10. funzioni del codice invito uguali prima e dopo la migrazione: $(echo "$PRIMA" | grep -oE 'nessuna|[a-z_]+\([^)]*\)' | tr '\n' ' ')"
fi
# Una verifica che si ferma su FALLITO (o su un errore qualsiasi) fa uscire lo
# script con 1: l'uscita è la prova che la migrazione è stata provata.
verifica() {
  local rc=0 out
  out=$($P -f "$1" 2>&1) || rc=$?
  echo "$out" | grep -E "FALLITO|PASSATI|AVVISO|ERRORE|ERROR:" || true
  if [ $rc -ne 0 ] || echo "$out" | grep -qE "FALLITO|ERRORE|ERROR:"; then
    echo "FALLITO: $1 (uscita di psql $rc)"
    exit 1
  fi
}
verifica tools/verifica-registrazione.sql
if [ -z "$SENZA_MIGRAZIONE" ]; then
  verifica tools/verifica-centro.sql
fi
if [ -n "$CON_INDIETRO" ] && [ -z "$SENZA_MIGRAZIONE" ]; then
  echo "── indietro ──"
  $P -f supabase/schema/registrazione_aperta_2026-12-09_indietro.sql 2>&1 | grep -vE '^(BEGIN|COMMIT|DO|NOTIFY)$' || true
  STATO_DOPO=$($P -Atc "$STATO")
  if [ "$STATO_PRIMA" != "$STATO_DOPO" ]; then
    echo "FALLITO: indietro — il database non è tornato com'era:"
    diff <(echo "$STATO_PRIMA") <(echo "$STATO_DOPO") || true
    exit 1
  fi
  echo "indietro: funzioni, policy e permessi uguali a prima della migrazione ($(echo "$STATO_PRIMA" | wc -l | tr -d ' ') voci)"
  verifica tools/verifica-centro.sql
  $P -f tools/verifica-registrazione.sql 2>&1 | grep -E "FALLITO|PASSATI|ERRORE|ERROR:" | sed 's/^/  (atteso) /' || true
fi
