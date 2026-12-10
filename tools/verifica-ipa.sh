#!/bin/zsh
# Controlli pre-submission sul binario che verrà davvero spedito.
# Uso:  ./tools/verifica-ipa.sh <cartella-export>
# La cartella è quella prodotta da xcodebuild -exportArchive.
set -u
DIR="${1:?Passa la cartella dell'export}"
IPA=$(find "$DIR" -maxdepth 1 -name '*.ipa' | head -1)
[[ -z "$IPA" ]] && { echo "❌ Nessun .ipa in $DIR"; exit 1; }

TMP=$(mktemp -d)
unzip -q "$IPA" -d "$TMP"
APP=$(find "$TMP/Payload" -maxdepth 1 -name '*.app' | head -1)
[[ -z "$APP" ]] && { echo "❌ Nessun .app dentro l'ipa"; exit 1; }

echo "── ipa: $(basename "$IPA")"
echo

ENT=$(codesign -d --entitlements - --xml "$APP" 2>/dev/null | plutil -p - 2>/dev/null)
APS=$(print -r -- "$ENT" | sed -n 's/.*"aps-environment" => "\(.*\)".*/\1/p')
GTA=$(print -r -- "$ENT" | grep -c '"get-task-allow" => 1')

esito() { [[ "$2" == "$3" ]] && echo "✅ $1: $2" || echo "❌ $1: $2  (atteso: $3)"; }

# 1. BACKLOG punto 1 — senza production nessun utente riceve le push,
#    e te ne accorgi solo dopo la pubblicazione.
esito "aps-environment" "${APS:-ASSENTE}" "production"

# 2. get-task-allow deve essere assente in una build di distribuzione.
[[ "$GTA" == "0" ]] && echo "✅ get-task-allow: assente (build di distribuzione)" \
                    || echo "❌ get-task-allow presente: è una build di sviluppo"

# 3. Bundle id: quello di Release, non il .dev del Debug.
BID=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Info.plist" 2>/dev/null)
esito "bundle id" "$BID" "it.federicoleo.fleofit"

# 4. Build number: deve essere MAGGIORE di quelli già bruciati su ASC.
VER=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$APP/Info.plist" 2>/dev/null)
BLD=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$APP/Info.plist" 2>/dev/null)
echo "ℹ️  versione: $VER ($BLD)"
echo "   Xcode rinumera da solo: con method app-store-connect,"
echo "   manageAppVersionAndBuildNumber vale YES per impostazione predefinita e"
echo "   il build number viene alzato oltre l'ultimo presente su App Store Connect."
echo "   Quindi il numero nel pbxproj NON è quello spedito. Verificato il 26/08/2026:"
echo "   pbxproj = 3, archivio = 2, ipa esportato = 4."

# 5. BACKLOG punto 2 — è il controllo mancato a maggio, quello del rifiuto 2.3.1(a).
#    ⚠️ In un'app Capacitor il bundle web sta in App.app/public/assets, NON nella
#    radice del .app. La prima versione di questo script cercava nel posto
#    sbagliato e dava un falso negativo (26/08/2026): cerca ricorsivamente.
#    Si controllano TUTTE le email di ADMIN_EMAILS (src/lib/ruoli.js): sono la
#    riserva quando la tabella `staff` non risponde, e se non sono finite nel
#    bundle compilato in quel caso nessuno è admin.
#    Dal 10/12/2026 demo@fleofit.it NON è admin: è un COACH, e il suo ruolo viene
#    dalla riga `staff` (tools/admin-pushfit.sql), non dal bundle. Nel bundle c'è
#    per COACH_RISERVA (coach anche se `staff` non risponde, ri-revisione M-b) e
#    per le sue esclusioni: assente = il revisore, a tabella giù, vede l'atleta.
MANCANTI=0
for MAIL in coaching@federicoleo.it alessandro.patrone@hotmail.it \
            federico_leo@hotmail.it federico.leo88@gmail.com admin@pushfit.it; do
  if grep -rqs -- "$MAIL" "$APP"; then
    echo "✅ $MAIL nel bundle (ADMIN_EMAILS)"
  else
    echo "❌ $MAIL ASSENTE dal bundle (ADMIN_EMAILS)"
    MANCANTI=$((MANCANTI + 1))
  fi
done
[[ $MANCANTI -gt 0 ]] && echo "   ⚠️ ADMIN_EMAILS incompleta: a tabella staff giù quell'admin vede l'app dell'atleta"
if grep -rqs -- "demo@fleofit.it" "$APP"; then
  echo "✅ demo@fleofit.it nel bundle (COACH_RISERVA ed esclusioni del revisore)"
else
  echo "❌ demo@fleofit.it ASSENTE dal bundle: COACH_RISERVA persa, a tabella giù il revisore vede l'atleta (2.3.1(a), maggio)"
fi
echo "   ℹ️  Il ruolo coach del revisore viene dalla riga staff di demo@fleofit.it:"
echo "      controllarla nel database (tools/admin-pushfit.sql), lo script non la vede."

# 6. Residui che avevano insospettito lo scanner di Apple.
for parola in cloud-sync "Modalità Bunker" cleartext; do
  if grep -rqs "$parola" "$APP" 2>/dev/null; then echo "❌ trovato residuo: $parola"
  else echo "✅ nessun residuo: $parola"; fi
done

# 7. Sign in with Apple — il rilievo 4.8 del 02/09/2026 (CLAUDE.md §9-sexvicies).
#    Va verificato QUI e non nel sorgente: `App.entitlements` è lo stesso file per
#    Debug e Release, ma la capability va abilitata sull'App ID su Apple Developer,
#    e se è stata messa solo su `it.federicoleo.fleofit.dev` l'entitlement non
#    sopravvive alla rifirma di distribuzione. Il bottone resterebbe in pagina e
#    il login fallirebbe SOLO in produzione — cioè al revisore, e a nessun altro.
if print -r -- "$ENT" | grep -q "com.apple.developer.applesignin"; then
  echo "✅ Sign in with Apple: entitlement presente"
else
  echo "❌ Sign in with Apple: entitlement ASSENTE = di nuovo il rilievo 4.8"
fi

# 8. Il ponte JS del plugin sta nel bundle anche quando il nativo NON è compilato
#    (§9-sexvicies): il conflitto SPM lo lascia passare in silenzio. Qui si guarda
#    il binario, che è l'unico posto dove la differenza si vede.
BIN="$APP/$(defaults read "$APP/Info.plist" CFBundleExecutable 2>/dev/null || basename "$APP" .app)"
if strings "$BIN" 2>/dev/null | grep -q "SignInWithApple"; then
  echo "✅ Sign in with Apple: codice nativo dentro il binario"
else
  echo "❌ Sign in with Apple: il plugin nativo NON è compilato (serve Clean Build Folder)"
fi

# 9. L'ambiente di prova (CLAUDE.md §9-quinvicies). Aggiunto il 09/09/2026,
#    dopo che il SEME è arrivato fino a una build in preparazione senza che
#    niente lo segnalasse: il controllo che esisteva cercava «AMBIENTE DI PROVA»,
#    che sta solo in supabaseDemo.js, e quel giorno passava — mentre demoSemi.js
#    era dentro, con gli atleti finti e i loro allenamenti.
#    ⚠️ Si cercano TUTTE E TRE le tracce, non una: il finto client, il seme e la
#    chiave di localStorage escono dal bundle in momenti diversi, e ognuna da
#    sola è una mezza verità.
RESIDUI=0
for traccia in "AMBIENTE DI PROVA" "at-sara" "pushfit_demo_db"; do
  if grep -rqs -- "$traccia" "$APP" 2>/dev/null; then
    echo "❌ ambiente di prova nel binario: «$traccia»"
    RESIDUI=$((RESIDUI + 1))
  fi
done
[[ $RESIDUI -eq 0 ]] && echo "✅ nessuna traccia dell'ambiente di prova"

# 10. HealthKit — il rilievo 2.5.1 del 20/09/2026 (CLAUDE.md §9-quatertricies).
#     Dal 03/12/2026 HealthKit c'è DI NUOVO, ma solo in LETTURA (Apple Watch,
#     docs/memoria/apple-watch.md): l'app ha una funzione primaria che lo
#     giustifica. Il controllo si capovolge: devono esserci l'entitlement e
#     NSHealthShareUsageDescription; NON devono esserci chiavi di scrittura né il
#     vecchio plugin `capacitor-health` (che appendeva righe alle note). Apple
#     guarda il BINARIO: il link a HealthKit.framework ora è atteso. Il
#     `Package.swift` non sta nell'ipa: lo copre il grep di CLAUDE.md §9.
SALUTE=0
if ! print -r -- "$ENT" | grep -q "com.apple.developer.healthkit"; then
  echo "❌ HealthKit: manca l'entitlement (serve per leggere gli allenamenti dell'Watch)"; SALUTE=$((SALUTE + 1))
fi
if ! /usr/libexec/PlistBuddy -c "Print :NSHealthShareUsageDescription" "$APP/Info.plist" >/dev/null 2>&1; then
  echo "❌ HealthKit: manca NSHealthShareUsageDescription nell'Info.plist"; SALUTE=$((SALUTE + 1))
fi
# Dal 05/12/2026 la chiave di scrittura DEVE esserci: Apple rifiuta il caricamento
# (ITMS-90683) se c'è l'entitlement HealthKit senza tutte e due le frasi. La sola
# lettura la garantisce il codice (`toShare: nil` in SaluteAllenamenti.swift).
if ! /usr/libexec/PlistBuddy -c "Print :NSHealthUpdateUsageDescription" "$APP/Info.plist" >/dev/null 2>&1; then
  echo "❌ HealthKit: manca NSHealthUpdateUsageDescription (Apple rifiuta il caricamento, ITMS-90683)"; SALUTE=$((SALUTE + 1))
fi
if grep -rqs -- "capacitor-health" "$APP" 2>/dev/null; then
  echo "❌ HealthKit: il vecchio plugin capacitor-health è tornato nel bundle"; SALUTE=$((SALUTE + 1))
fi
[[ $SALUTE -eq 0 ]] && echo "✅ HealthKit: solo lettura (entitlement e NSHealthShare presenti, NSHealthUpdate presente per Apple, nessun capacitor-health)"

# 11. Bluetooth — la fascia cardio è uscita il 21/09/2026 (§9-quintricies), ed è
#     lo stesso genere di residuo di HealthKit: un plugin ancora elencato in
#     `Package.swift` linka `CoreBluetooth` al binario. 🔴 Qui però il pericolo è
#     doppio, perché le chiavi d'uso NON ci sono più: se del codice BLE
#     sopravvivesse e venisse eseguito, iOS **termina il processo** — cioè un
#     crash al primo tocco, non un rilievo.
BLE=0
for chiave in NSBluetoothAlwaysUsageDescription NSBluetoothPeripheralUsageDescription; do
  if /usr/libexec/PlistBuddy -c "Print :$chiave" "$APP/Info.plist" >/dev/null 2>&1; then
    echo "❌ Bluetooth: $chiave ancora nell'Info.plist"; BLE=$((BLE + 1))
  fi
done
if otool -L "$BIN" 2>/dev/null | grep -q "CoreBluetooth.framework"; then
  echo "❌ Bluetooth: CoreBluetooth ancora linkato al binario"; BLE=$((BLE + 1))
fi
if grep -rqs -- "BleClient" "$APP" 2>/dev/null; then
  echo "❌ Bluetooth: il ponte JS del plugin è ancora nel bundle web"; BLE=$((BLE + 1))
fi
[[ $BLE -eq 0 ]] && echo "✅ Bluetooth: nessuna traccia (Info.plist, framework, bundle)"

# 12. Ciclo di vita a UIScene (§9-sextricies). 🔴 Da **iOS 27** un'app compilata
#     con l'SDK più recente che non lo adotta **non parte**, testuale da Apple.
#     Su iOS 26 è solo una riga di log, quindi il difetto non si vede provando
#     l'app: si vede qui, o fra un anno addosso a tutti gli utenti insieme.
#     ⚠️ Il conteggio usa il nome Swift MANGLED del nostro modulo. Un
#     `grep SceneDelegate` generico dà **19 occorrenze anche su una build NON
#     migrata**, perché sono quelle di CAPSceneDelegateProxy dentro Capacitor.
SCENE=0
CLASSE=$(/usr/libexec/PlistBuddy -c 'Print :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneDelegateClassName' "$APP/Info.plist" 2>/dev/null)
if [[ -z "$CLASSE" ]]; then
  echo "❌ UIScene: nessun UIApplicationSceneManifest nell'Info.plist"; SCENE=$((SCENE + 1))
fi
if ! strings "$BIN" 2>/dev/null | grep -q '3App13SceneDelegate'; then
  echo "❌ UIScene: la classe App.SceneDelegate NON è nel binario"
  echo "   (il file non è nel target: il pbxproj non usa i gruppi sincronizzati)"
  SCENE=$((SCENE + 1))
fi
[[ $SCENE -eq 0 ]] && echo "✅ UIScene: adottato ($CLASSE nel manifest e nel binario)"

rm -rf "$TMP"
