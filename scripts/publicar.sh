#!/usr/bin/env bash
# Crea la etiqueta y la página de descarga, y deja la web lista para GitHub Pages. Lo corre GitHub.
#   scripts/publicar.sh <carpeta con el apk y el exe>
set -euo pipefail
cd "$(dirname "$0")/.."
archivos=${1:?falta la carpeta}; repo=${GITHUB_REPOSITORY:?}; etiqueta="v${VERSION:?}"
pagina="https://github.com/$repo/releases/tag/$etiqueta"

npm run build:web
node scripts/armar-version.mjs "$archivos" "https://github.com/$repo/releases/download/$etiqueta" "$pagina" dist-web/version.json

node -e '
  const v = JSON.parse(require("fs").readFileSync("dist-web/version.json", "utf8"));
  const f = (n, a) => a ? `| ${n} | ${(a.tamano / 1048576).toFixed(1)} MB | \`${a.sha256}\` |` : "";
  console.log([...v.novedades.map((n) => `- ${n}`), "", "| Archivo | Tamaño | SHA-256 |", "|---|---|---|", f("Teléfono (.apk)", v.apk), f("PC (.exe)", v.exe)].filter((l, i) => l || i === v.novedades.length).join("\n"));
  if (!v.apk) console.log("\nEsta versión no trae APK: falta crear la clave de firma.");
' > notas-version.md

gh release create "$etiqueta" --target "${GITHUB_SHA:?}" --title "$VERSION" --notes-file notas-version.md $(find "$archivos" -name '*.apk' -o -name '*.exe')
echo "✔ Publicada $etiqueta"
