#!/usr/bin/env bash
# Todo lo que se comprueba en cada cambio. Es lo mismo en esta máquina y en GitHub: npm run comprobar
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== Tipos";              npx tsc --noEmit -p .
echo "== Errores comunes";    npx oxlint
echo "== Reglas y guardado";  npx vitest run
echo "== Datos de ejemplo";   (cd datos && { [ -d node_modules ] || npm ci --silent; } && node validar.mjs ejemplos/demo-inventado ejemplos/fox-16-2005 ejemplos/notas-exportadas && node probar-validador.mjs)
echo "== Nada privado";       node herramientas/revisar-publico.mjs
echo "== Compilar";           npm run build && npm run build:web
echo "== En el teléfono simulado y en la PC"; npx playwright test
