# Código Motor

App para un mecánico de Volkswagen: toca un cable o una pieza y ve qué es, adónde va y cuánto debe medir. La usa una sola persona. Funciona sin internet en Android (APK instalado a mano, sin Play Store) y en Windows (.exe). No hay servidor.

El nombre lo eligió la persona el 30/12/2026. Es el dato con el que se busca el diagrama de un auto: las letras que identifican su motor. Hasta ese día se llamó «Punta a Punta», y así aparece en los commits viejos.

## Con quién trabajas

- Responde en español, de tú y con palabras simples. Explica cada término técnico la primera vez que aparezca.
- Quien te escribe sabe programar. Quien usa la app es mecánico: los textos de pantalla son para él.
- Claves, contraseñas y cuentas las maneja la persona. No las pidas, no las leas y no las escribas en ningún archivo.
- No borres ni sobrescribas algo que ya existía sin preguntar.
- Di qué comprobaste y qué no. Si una prueba falla o te saltaste un paso, dilo.
- Haz tú todo lo que puedas y pide solo lo que no puedas hacer, de a un paso y con el texto exacto para copiar.
- Antes de lanzar agentes o una tarea larga, di en una línea qué vas a hacer.
- Si algo de este plan te parece un error, dilo y propone otra cosa. El plan se puede cambiar. Las reglas de datos, no.

## Reglas de los datos (mandan sobre todo lo demás)

Un valor equivocado puede quemar la computadora de un auto. Por eso:

1. Nunca inventes ni completes de memoria un pin, un color o un valor. Si no hay fuente, el estado es `no_encontrado`.
2. Lo que lee una IA queda `sin_verificar`. Solo una persona puede pasar un dato a `con_fuente` o `medido`.
3. Cada dato lleva su fuente. La app siempre muestra el estado al lado del valor.
4. `br` en un diagrama alemán es marrón y `BR` en uno brasileño es blanco. Traduce con `datos/colores.json` y con la leyenda del propio diagrama.
5. Los diagramas, los paquetes reales, las notas y los audios viven en `datos-privados/`. Nunca van al repositorio público: los diagramas tienen derechos de autor y lo demás es del mecánico y de sus clientes.
6. Todo paquete pasa `node datos/validar.mjs <carpeta>` antes de entregarse.

## Lo que no tiene vuelta atrás

Pregunta antes de fijar o tocar cualquiera de estos:

- El identificador de la app (`appId`). Si cambia, Android la trata como otra app.
- La clave de firma del APK. Si cambia, hay que desinstalar y se pierden las notas.
- `server.hostname` y `androidScheme` de Capacitor. Si cambian, la app deja de ver lo que tenía guardado.
- Los `id` de piezas, cables y circuitos ya publicados. Las notas apuntan a ellos.

## Tecnología

- Núcleo web: React, TypeScript, Vite. Dibujos en SVG.
- La computadora que gira se arma con `three.js` a partir de sus medidas y sus fotos. Si el aparato no puede, queda una caja hecha con CSS.
- Los PDF se abren con `pdf.js`. Las líneas de una imagen se siguen con código propio (`src/dominio/lineas.ts`), sin IA.
- Android: Capacitor 9 (pide Node 24, JDK 21 y Android 8 o más). Windows: Tauri 2. Web instalable en GitHub Pages para probar y como respaldo.
- Guardado: IndexedDB con Dexie, marcado como persistente, y copia de seguridad en archivo.
- Las razones y los planes B están en `docs/2-arquitectura.md`. Las versiones se revisaron el 29/12/2026: comprueba las actuales antes de instalar.

## Carpetas

- `src/dominio/`: reglas puras, sin pantalla ni plataforma (recorrido, colores, comparar medidas, buscar etiqueta, buscar un corte). Todo con pruebas.
- `src/datos/`: abrir, validar y guardar paquetes; registro de notas; exportar.
- `src/estado/`: qué está abierto y elegido, ir y volver, y las acciones que usan las pantallas (`tienda.ts`).
- `src/plataforma/`: lo único que cambia entre Android, Windows y web.
- `src/pantallas/`: carros, circuito, ficha, computadora, notas y las que se abren por encima.
- `datos/`: esquema, reglas, validador y ejemplos. Es el contrato entre los datos y la app: las reglas de `datos/reglas.mjs` las usan los dos.
- `scripts/`: armar paquetes, compilar, comparar la firma y publicar. `android/` y `src-tauri/` son los proyectos de cada sistema.
- `herramientas/`: lo que se corre a mano. Revisar lo público, crear la clave, dibujar el ícono, sacar capturas, sacar los textos de un PDF y medir el seguimiento de líneas (`lineas/LEEME.md`).
- `diseno/maqueta.html`: la primera maqueta. Sirve para ver cómo se usa la app, no cómo se ve.
- `diseno/atlas/`: los logos y los estilos entre los que eligió la persona, y los guiones que miran la app en todas sus pantallas. El diseño elegido ya está en la app: las reglas, en `docs/4-diseno.md`.

## Comandos

| Para | Comando |
|---|---|
| Comprobar todo antes de subir | `npm run comprobar` |
| Solo las reglas y el guardado | `npm test` |
| Buscar errores comunes en el código | `npm run revisar` |
| La app en un teléfono y una PC simulados | `npm run build && npm run test:telefono` |
| Fotos de todas las pantallas, para mirarlas | `npm run build && node herramientas/capturas.mjs` |
| Cambiar el ícono en todos los sistemas | `node herramientas/iconos.mjs` |
| Los textos de una hoja de un PDF, con su lugar | `node herramientas/textos-pdf.mjs <pdf> <hoja> [lámina.json]` |
| Convertir una carpeta en `.vwpack` | `node scripts/empaquetar.mjs <carpeta> <salida>` |
| APK o .exe de prueba | `npm run android`, `npm run windows` |
| Usar el APK y el .exe en aparatos simulados | GitHub, *Actions*, *Aparatos* (`e2e/aparatos/`) |
| La app entera en una página, para mostrarla | `npm run build:muestra` |

## Cómo se trabaja

- **En qué está cada fase: `docs/8-estado.md`.** Actualízalo cuando algo se pruebe o deje de andar.
- Si los repositorios todavía no existen, empieza por `prompts/arranque.md`.
- El código de las fases 0 a 5 ya está escrito. Lo que falta de cada una es probarlo en los aparatos y con autos reales. Para algo nuevo, una cosa a la vez, y empieza en modo plan.
- Una fase termina cuando cumple todo su «Listo cuando» y la persona la probó en el teléfono.
- Prueba primero sin el aparato (Vitest y Playwright a 390 × 844) y después en el aparato.
- Si tocas una pantalla, usa la skill `revisar-pantallas`: mira las capturas antes de dar algo por bueno.
- Si tocas `src/dominio/lineas.ts`, mide antes y después con `herramientas/lineas/`. Unir dos cables distintos es peor que detenerse antes.
- Commits chicos, con mensaje en español, en una rama por fase. Tu rama la subes sin pedir permiso.
- Piden un sí cada vez: pasar algo a `main`, publicar una versión, crear, borrar o cambiar un repositorio, y tocar secretos. Con ese sí, hazlo tú.

## Los dos repositorios

- Esta carpeta es `codigo-motor`, **público**: código, ejemplos, web y versiones para bajar.
- `datos-privados/` es otro repositorio, `codigo-motor-datos`, **privado**. Está excluido de este. Lo que agregues ahí lleva su propio commit y push, desde esa carpeta.
- Antes de cada push al público corre `node herramientas/revisar-publico.mjs`. En cada copia nueva activa el aviso que lo corre solo: `git config core.hooksPath .githooks`. Si frena la subida, no lo saltes: saca el archivo también de los commits, o pregunta.
- El guion reconoce archivos por nombre, tipo y marca. Empieza todo texto que guardes en `datos-privados/` con la misma primera línea que `audios-del-mecanico.md`. Aun así, no lleves ni resumas nada de ahí al repositorio público sin preguntar.
- Trabaja en la carpeta principal, no en un worktree: ahí no está `datos-privados/`.

## Si trabajas en la nube (claude.ai/code)

- El espacio de la nube se pausa y se puede borrar: lo que no está en GitHub se pierde. Haz commit y push a tu rama al terminar cada paso.
- Para tener `datos-privados/`, agrega `codigo-motor-datos` a la sesión y enlázalo: `ln -s ../codigo-motor-datos datos-privados`. Con dos repositorios en la sesión no se cargan los permisos de `.claude/settings.json`: ten el doble de cuidado.
- **GitHub puede rechazar un push que cree o cambie algo en `.github/workflows/`.** Por eso esos archivos son cortos y solo llaman a guiones de `scripts/`. Si lo rechaza, sube lo demás y dale a la persona el nombre exacto y el contenido, para que cree el archivo en la página de GitHub.
- No puedes crear repositorios ni subir etiquetas. La etiqueta la crea la compilación.
- Capacitor 9 pide Node 24. Si `node -v` dice 22, pon `/opt/node24/bin` primero en el `PATH`. Para Playwright usa el Chrome que ya está (`CHROME_PATH`).

## Dónde está cada cosa

| Necesitas | Lee |
|---|---|
| Crear los repositorios y dejar todo listo | `prompts/arranque.md` |
| Qué pidió el mecánico | `docs/1-que-pide.md` y `datos-privados/audios-del-mecanico.md` |
| Por qué se eligió cada tecnología | `docs/2-arquitectura.md` |
| Formato de paquetes y notas | `docs/3-datos.md` |
| Pantallas, tamaños y textos | `docs/4-diseno.md` |
| Compilar, firmar, instalar, actualizar | `docs/5-construir-e-instalar.md` |
| Ideas futuras y qué recortar | `docs/6-mejoras.md` |
| Fuentes de lo que se afirma | `docs/7-investigacion.md` |
| Qué está probado y qué falta | `docs/8-estado.md` |
