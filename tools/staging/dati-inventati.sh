#!/usr/bin/env bash
# Carica i dati INVENTATI (tools/staging/dati-inventati.sql) nello staging del Piano IA.
# Si rifiuta di partire con una stringa che non sia dello staging.
#
# Uso, dalla cartella del progetto:
#   bash tools/staging/dati-inventati.sh
#
# Chiede la stringa «Session pooler» dello staging (password compresa), che non si
# salva da nessuna parte. La password degli utenti finti la genera la prima volta e
# la tiene in tools/staging/out/password-utenti-finti.txt (esclusa da git): ai giri
# successivi riusa quella.

set -euo pipefail

PROD_REF="riyqtcssllupakjtoehj"
STAGING_REF="wzjbdkbgjarajtgvomvs"
BIN="/opt/homebrew/opt/libpq/bin"
QUI="$(cd "$(dirname "$0")" && pwd)"
OUT="$QUI/out"
PW_FILE="$OUT/password-utenti-finti.txt"

[ -x "$BIN/psql" ] || { echo "Manca psql: brew install libpq"; exit 1; }
mkdir -p "$OUT"

read -r -s -p "Stringa di connessione dello STAGING: " STAGING_URI; echo
case "$STAGING_URI" in
  *"$PROD_REF"*) echo "✋ Questa è la PRODUZIONE. Fermo."; exit 1 ;;
  *"$STAGING_REF"*) ;;
  *) echo "✋ Non è lo staging ($STAGING_REF). Fermo."; exit 1 ;;
esac

if [ ! -s "$PW_FILE" ]; then
  openssl rand -base64 18 | tr -d '/+=' > "$PW_FILE"
  chmod 600 "$PW_FILE"
fi

echo "Carico i dati inventati (una transazione)…"
"$BIN/psql" "$STAGING_URI" -X -v ON_ERROR_STOP=1 -q \
  -v password="$(cat "$PW_FILE")" \
  -f "$QUI/dati-inventati.sql" > "$OUT/dati.log" 2>&1 || {
  echo "❌ Non caricati: lo staging è rimasto com'era. Errore:"
  grep -i "error" "$OUT/dati.log" | tail -3
  exit 1
}

echo "✅ Fatto."
tail -4 "$OUT/dati.log"
echo "Accesso: atleta01…10@pushfit.test, coach1…3@pushfit.test, sistema@pushfit.test"
echo "Password (uguale per tutti): in $PW_FILE"
