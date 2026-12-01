#!/usr/bin/env bash
# Copia SOLO LO SCHEMA (niente dati) del database vero nello staging del Piano IA.
#
# - Sulla produzione fa soltanto una LETTURA (pg_dump --schema-only): nessuna scrittura.
# - Sullo staging applica tutto in UNA transazione: se qualcosa fallisce, lo staging
#   resta com'era e il log dice dove.
# - Le due stringhe di connessione (con le password) le incolli tu quando le chiede:
#   non si salvano in nessun file e non finiscono nella cronologia.
#
# Uso, dalla cartella del progetto:
#   bash tools/staging/copia-schema.sh            # copia
#   bash tools/staging/copia-schema.sh --secco    # solo dump e pulizia, NON tocca lo staging
#
# Le stringhe si prendono da Supabase → il progetto → «Connect» → «Session pooler»
# (porta 5432), sostituendo [YOUR-PASSWORD] con la password del database.

set -euo pipefail

PROD_REF="riyqtcssllupakjtoehj"
STAGING_REF="wzjbdkbgjarajtgvomvs"
BIN="/opt/homebrew/opt/libpq/bin"
QUI="$(cd "$(dirname "$0")" && pwd)"
OUT="$QUI/out"
SECCO=0
[ "${1:-}" = "--secco" ] && SECCO=1

[ -x "$BIN/pg_dump" ] || { echo "Manca pg_dump: brew install libpq"; exit 1; }
mkdir -p "$OUT"

# Mostra una stringa di connessione SENZA la password: utente@server.
senza_password() {
  local s="$1"
  [ -z "$s" ] && { echo "(vuota: l'incolla non è passato)"; return; }
  local utente="${s#*://}"; utente="${utente%%:*}"
  local server="${s##*@}"
  echo "utente «${utente}», server «${server}» (${#s} caratteri)"
}

read -r -s -p "Stringa di connessione della PRODUZIONE (sola lettura): " PROD_URI; echo
case "$PROD_URI" in
  *"$PROD_REF"*) ;;
  *) echo "✋ Non è la produzione ($PROD_REF). Fermo."
     echo "   Ho ricevuto: $(senza_password "$PROD_URI")"; exit 1 ;;
esac

if [ $SECCO -eq 0 ]; then
  read -r -s -p "Stringa di connessione dello STAGING: " STAGING_URI; echo
  case "$STAGING_URI" in
    *"$PROD_REF"*) echo "✋ Questa è la PRODUZIONE, non lo staging. Fermo."; exit 1 ;;
    *"$STAGING_REF"*) ;;
    *) echo "✋ Non è lo staging ($STAGING_REF). Fermo."
       echo "   Ho ricevuto: $(senza_password "$STAGING_URI")"; exit 1 ;;
  esac
fi

echo "1/4 Leggo lo schema della produzione…"
"$BIN/pg_dump" "$PROD_URI" --schema-only --schema=public --no-owner \
  --file="$OUT/schema-grezzo.sql"

# Trigger su auth.users: stanno fuori da «public» e il dump non li porta.
"$BIN/psql" "$PROD_URI" -X -A -t -c "
  select t.tgname || ' → ' || p.proname
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  join pg_proc p on p.oid = t.tgfoid
  where n.nspname = 'auth' and not t.tgisinternal" > "$OUT/trigger-auth.txt"

echo "2/4 Pulisco il dump…"
# - l'indirizzo della produzione diventa quello dello staging: i trigger Garmin
#   (net.http_post) non devono MAI chiamare le Edge Function vere;
# - via le righe che lo staging rifiuta o che non servono (permessi di default,
#   commento sullo schema public, impostazioni dei pg_dump nuovi).
sed \
  -e "s/$PROD_REF/$STAGING_REF/g" \
  -e '/^ALTER DEFAULT PRIVILEGES/d' \
  -e '/^CREATE SCHEMA public;/d' \
  -e '/^COMMENT ON SCHEMA public/d' \
  -e '/ON SCHEMA public TO/d' \
  -e '/^SET transaction_timeout/d' \
  "$OUT/schema-grezzo.sql" > "$OUT/schema-staging.sql"

if grep -q "$PROD_REF" "$OUT/schema-staging.sql"; then
  echo "✋ L'indirizzo della produzione è ancora nel dump. Fermo."; exit 1
fi

echo "   Tabelle: $(grep -c '^CREATE TABLE' "$OUT/schema-staging.sql")"
echo "   Policy:  $(grep -c '^CREATE POLICY' "$OUT/schema-staging.sql")"
echo "   Trigger su auth.users (da ricreare a parte):"
sed 's/^/     /' "$OUT/trigger-auth.txt"

if [ $SECCO -eq 1 ]; then
  echo "A secco: lo staging non è stato toccato. Dump in $OUT/schema-staging.sql"
  exit 0
fi

echo "3/4 Estensioni sullo staging…"
"$BIN/psql" "$STAGING_URI" -X -v ON_ERROR_STOP=1 -q -c "
  create extension if not exists pg_net with schema extensions;
  create extension if not exists pg_cron;"

echo "4/4 Applico lo schema allo staging (una transazione)…"
"$BIN/psql" "$STAGING_URI" -X -v ON_ERROR_STOP=1 -q --single-transaction \
  -f "$OUT/schema-staging.sql" > "$OUT/applica.log" 2>&1 || {
  echo "❌ Non applicato: lo staging è rimasto com'era. Errore:"
  tail -5 "$OUT/applica.log"
  exit 1
}

echo "✅ Fatto. Tabelle nello staging:"
"$BIN/psql" "$STAGING_URI" -X -A -t -c \
  "select count(*) from information_schema.tables where table_schema = 'public'"
