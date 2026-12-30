#!/usr/bin/env bash
# Arma el instalador de Windows. En GitHub corre en Windows; en Linux se puede con mingw-w64 y nsis.
#
#   scripts/compilar-windows.sh definitivo <carpeta de salida>
#   scripts/compilar-windows.sh prueba     <carpeta de salida>     (se instala al lado, con sus propios datos)
set -euo pipefail
cd "$(dirname "$0")/.."
tipo=${1:?falta: definitivo o prueba}; salida=${2:?falta la carpeta de salida}
version=$(node -p "require('./package.json').version")
mkdir -p "$salida"
opciones=(); sufijo=""
[ "$tipo" = prueba ] && { opciones+=(--config src-tauri/tauri.prueba.json); sufijo="-prueba"; export CANAL=prueba; }
# Solo para probar que una versión se instala encima de otra sin perder las notas.
[ "$tipo" = prueba ] && [ -n "${VERSION_DE_PRUEBA:-}" ] && { version=$VERSION_DE_PRUEBA; opciones+=(--config "{\"version\":\"$version\"}"); }
destino=src-tauri/target
[ "$(uname -s)" = Linux ] && { opciones+=(--target x86_64-pc-windows-gnu); destino=src-tauri/target/x86_64-pc-windows-gnu; }
rm -rf "$destino/release/bundle/nsis"
npx tauri build --bundles nsis "${opciones[@]}"
cp "$destino"/release/bundle/nsis/*-setup.exe "$salida/punta-a-punta-$version$sufijo-instalador.exe"
echo "✔ $salida/punta-a-punta-$version$sufijo-instalador.exe"
