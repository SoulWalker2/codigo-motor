# Arquitectura

## La idea central

El programa y los datos viajan separados.

- **Programa** (APK, .exe): cambia pocas veces, cuando hay una función nueva.
- **Datos** (`.vwpack`): un archivo por auto. Cambia seguido y se abre desde la app, sin reinstalar.
- **Notas** (`.vwnotas`): lo que anota el mecánico. Sale de la app en un archivo y vuelve convertido en datos mejores.

```mermaid
flowchart LR
  D[Diagramas que consiguen] --> C[Claude arma el paquete]
  C --> V[Validador y auditor]
  V --> P[.vwpack por WhatsApp]
  P --> A[App sin internet]
  A --> M[El mecánico mide y anota]
  M --> N[.vwnotas por WhatsApp]
  N --> C
```

Con un solo usuario, este ciclo reemplaza al servidor. Lo que se pierde es lo automático: si llega un auto nuevo, alguien tiene que pasar el pedido por Claude y devolver el archivo.

## Decisiones

| Decisión | Por qué | Cuándo cambiarla |
|---|---|---|
| **Un núcleo web** (React, TypeScript, Vite) para las tres salidas | Los circuitos son SVG con zoom y toque: es lo que mejor hace un navegador. Es también lo que una IA programa con menos errores | Si el teléfono real no mueve bien una lámina grande después de optimizar |
| **Capacitor para Android** | Tiene plugins de cámara, lector de códigos y lector de texto que funcionan sin internet | Plan B: Flutter, que obliga a rehacer la pantalla |
| **Tauri para Windows** | Instalador chico y el mismo núcleo web | Plan B: la web instalable |
| **No usar Tauri en Android** | A principios de diciembre de 2026 seguían abiertos dos fallos: al recrearse la pantalla queda viva la página vieja y sus llamadas no responden (#16668), y un bloqueo al cargar (#16379) | Si se cierran, un solo empaquetador sería más simple |
| **Web instalable en GitHub Pages** | Sale gratis del mismo código. Sirve para probar cada avance sin instalar nada y como respaldo si Windows bloquea el .exe | No reemplaza al APK: si el usuario borra los datos del navegador, pierde las notas |
| **IndexedDB con Dexie**, no SQLite | Un solo código en las tres salidas y se prueba sin teléfono. SQLite obliga a mantener dos adaptadores | Si se pierden datos en pruebas reales o las láminas pasan de unos cientos de MB |
| **Registro de notas que solo crece** | Nada se pisa, exportar es copiar el registro y juntar teléfono con PC es unir dos listas por `id` | — |
| **Computadora en 3D con `three.js`**, armada con sus medidas y sus fotos | Se toca un pin o una pieza de la placa en el modelo, y no hay que modelar nada a mano. Se carga solo al abrir «Girar» | Si el aparato no puede con el 3D, queda la caja de CSS con las seis fotos. Un modelo escaneado de verdad (GLB) sería el paso siguiente |
| **`pdf.js` para abrir los PDF** (Mozilla) | Dibuja la hoja y además entrega los textos con su lugar: con eso se busca y se toca cada código. Funciona sin internet y dentro de la política de seguridad de la app | Si un PDF grande cierra la app en un teléfono con poca memoria |
| **Seguir la línea en la imagen con código propio**, sin IA | Responde en el momento, sin internet, y siempre igual. Dice por dónde va el dibujo y no inventa a dónde llega | Si con diagramas reales se detiene seguido, mejorar con las medidas de `herramientas/lineas/` |
| **Sin servidor ni cuentas** | Un usuario, sin internet y sin costo fijo | Si la usan varios mecánicos o quieren que las notas se junten solas |

Hubo un cambio de rumbo: la primera idea fue usar Tauri en los dos sistemas. Se descartó por los fallos de Android de la tabla.

## Capas

```
src/
  dominio/      reglas puras: recorrido, colores, comparar medida, qué falta, buscar etiqueta, buscar un corte,
                seguir una línea en la imagen, entender los textos de una lámina
  datos/        abrir .vwpack, PDF y fotos, validar, guardar, registro de notas, exportar
  estado/       qué auto está abierto, qué está elegido, ir y volver
  plataforma/   compartir, guardar archivo, cámara, leer códigos, abrir enlace
  pantallas/    carros, circuito, ficha, computadora, notas, y las que se abren por encima
datos/          el formato, las reglas (reglas.mjs), el validador y los ejemplos
scripts/        armar paquetes, compilar, firmar, publicar
herramientas/   lo que se corre a mano: revisar lo público, crear la clave, ícono, capturas, textos de un PDF, medir líneas
android/        el proyecto de Android (Capacitor)
src-tauri/      el proyecto de Windows (Tauri): tres comandos y nada más
pruebas/ e2e/   reglas y guardado; la app entera en un teléfono y una PC simulados
```

- `dominio/` no importa React ni `plataforma/`. Se prueba entero con Vitest.
- `plataforma/` es una interfaz con tres implementaciones: `android`, `windows` y `web`. Ninguna pantalla pregunta en qué sistema está.
- La app valida los paquetes con el mismo esquema de `datos/esquema/` y las mismas reglas de `datos/reglas.mjs`. No hay dos versiones. Al compilar, el esquema se convierte en funciones (`scripts/vite-taller.mjs`), porque la política de seguridad de la app no deja ejecutar texto.
- Todo lo que se abre lleva un paso atrás: el botón de volver del teléfono cierra la ficha antes que la app.

## Guardado

Tablas de Dexie: `paquetes`, `imagenes` (las de cada paquete), `eventos` (el registro), `fotos` (las de las notas) y `ajustes`. Las tablas publicadas no se cambian: se agrega una versión nueva en `src/datos/base.ts`.

- Al abrir la app, pedir `navigator.storage.persist()` y mostrar en Ajustes si fue concedido. En Android, la documentación de Capacitor indica ese camino para que el sistema no borre IndexedDB.
- **Copia de seguridad automática**: en el teléfono, después de cada 10 notas o al salir con cambios; en la PC, después de cada nota, porque al cerrar la ventana ya no hay tiempo. Escribe `respaldo-taller.vwnotas` en Documentos. Si se reinstala la app, se recupera con «Recuperar una copia». La web no puede escribir ahí: solo tiene «Exportar».
- **Ninguna instalación pisa la copia de otra.** Si en Documentos ya hay una que no escribió ella, porque se reinstaló la app o porque también está la de prueba, escribe `respaldo-taller-2.vwnotas` al lado y después reemplaza siempre esa. La vieja puede ser lo único que quedó de las notas.
- Lo que se está escribiendo se guarda solo. Abrir la cámara puede hacer que un teléfono con poca memoria cierre la app.
- Importar un paquete es todo o nada: se valida entero en memoria, se reemplaza en una transacción y se guarda la versión anterior para poder volver.
- Un paquete nuevo no toca las notas. Si trae menos `id` que el anterior y alguno tenía notas, la app avisa y las conserva en «Notas sin pieza».

## Archivos que entran

Entran paquetes, notas, PDF y fotos, por tres caminos que terminan en el mismo lugar (`importar`, en `src/estado/tienda.ts`):

- **El botón de la app**, con el selector de archivos del sistema. Es el que funciona siempre.
- **«Abrir con» y «Compartir»** en Android. Android no conoce `.vwpack`: lo ve como un archivo cualquiera, y por eso la app se ofrece para archivos sin tipo conocido. Si la otra app no lo ofrece, queda el botón.
- **Arrastrarlo a la ventana** en la PC.

La app mira qué es por lo que tiene adentro, no por el nombre ni por el tipo que dice la otra app.

Un paquete es un zip de otra persona, así que se trata con desconfianza: límite de tamaño, rechazar rutas con `..`, y mostrar textos como texto, nunca como HTML. Los SVG se muestran dentro de `<img>`, no insertados en la página.

## Rendimiento

- Un PDF se abre en un hilo aparte y se dibuja una hoja por vez. Una lámina también se lee en otro hilo, y se guarda lo leído de la última: con el procesador frenado cuatro veces, leerla en la pantalla la trababa más de un segundo.
- Láminas: guardar en WebP o SVG. Si una imagen pasa de 4000 px de lado, partirla en mosaicos al hacer el paquete.
- Mover y ampliar el dibujo cambia solo una transformación. No se vuelve a dibujar todo.
- Cargar un auto a la vez.
- Presupuesto en el teléfono real: abrir un auto en menos de 1 segundo y responder a un toque en menos de 100 ms.
