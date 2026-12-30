#!/usr/bin/env bash
# Arma el APK firmado. Lo corre GitHub; la firma llega por variables de entorno y nunca queda en el repositorio.
#
#   scripts/compilar-android.sh definitivo <carpeta de salida>
#   scripts/compilar-android.sh prueba     <carpeta de salida>     (sin clave: otro identificador, para probar)
#   scripts/compilar-android.sh simulador  <carpeta de salida>     (la de prueba, para un emulador: no la instales en el teléfono)
set -euo pipefail
cd "$(dirname "$0")/.."
tipo=${1:?falta: definitivo, prueba o simulador}; salida=${2:?falta la carpeta de salida}
version=${VERSION_DE_PRUEBA:-$(node -p "require('./package.json').version")}
mkdir -p "$salida"

# El SDK que pide Capacitor 9. En GitHub ya viene casi todo.
sdk="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
[ -d "$ANDROID_HOME/platforms/android-37.0" ] || { yes || true; } | "$sdk" "platforms;android-37.0" "build-tools;37.0.0" > /dev/null

if [ "$tipo" = definitivo ]; then
  : "${ANDROID_KEYSTORE_BASE64:?Falta la clave en los secretos de GitHub. Corre herramientas/crear-clave.mjs}"
  [ -f huella-firma.txt ] || { echo "✘ Falta huella-firma.txt"; exit 1; }
  ANDROID_KEYSTORE_FILE=$(mktemp); export ANDROID_KEYSTORE_FILE
  trap 'rm -f "$ANDROID_KEYSTORE_FILE"' EXIT
  printf %s "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$ANDROID_KEYSTORE_FILE"
fi

[ "$tipo" = definitivo ] || export CANAL=prueba
npm run build
npx cap sync android
if [ "$tipo" = definitivo ]; then
  (cd android && ./gradlew assembleRelease --no-daemon --console=plain)
  apk="$salida/punta-a-punta-$version.apk"
  cp android/app/build/outputs/apk/release/app-release.apk "$apk"
  node scripts/comparar-huella.mjs "$apk"
else
  opciones=()
  if [ "$tipo" = simulador ]; then
    opciones+=(-PconEmulador)
    # Solo aquí se puede mirar la app por dentro: así la prueba automática la maneja.
    node -e 'const fs = require("fs"), r = "android/app/src/main/assets/capacitor.config.json", c = JSON.parse(fs.readFileSync(r)); c.android.webContentsDebuggingEnabled = true; fs.writeFileSync(r, JSON.stringify(c))'
  fi
  (cd android && ./gradlew assemblePrueba "${opciones[@]}" --no-daemon --console=plain)
  apk="$salida/punta-a-punta-$version-$tipo.apk"
  cp android/app/build/outputs/apk/prueba/app-prueba.apk "$apk"
fi
echo "✔ $apk"
