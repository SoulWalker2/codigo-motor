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
| **Computadora que gira con CSS 3D** | Es una caja con seis fotos. No hace falta un motor 3D ni un modelo | Si alguna vez hay modelos 3D reales, `three.js` |
| **Sin servidor ni cuentas** | Un usuario, sin internet y sin costo fijo | Si la usan varios mecánicos o quieren que las notas se junten solas |

Hubo un cambio de rumbo: la primera idea fue usar Tauri en los dos sistemas. Se descartó por los fallos de Android de la tabla.

## Capas

```
src/
  dominio/      reglas puras: recorrido, colores, comparar medida, qué falta, buscar etiqueta
  datos/        abrir .vwpack, validar, guardar, registro de notas, exportar
  plataforma/   compartir, guardar archivo, elegir archivo, cámara, leer códigos, abrir enlace, versión
  pantallas/    carros, circuito, ficha, computadora, notas
```

- `dominio/` no importa React ni `plataforma/`. Se prueba entero con Vitest.
- `plataforma/` es una interfaz con tres implementaciones: `android`, `windows` y `web`. Ninguna pantalla pregunta en qué sistema está.
- La app valida los paquetes con el mismo esquema de `datos/esquema/`. No hay dos versiones de las reglas.

## Guardado

Tablas de Dexie: `paquetes` (con sus archivos e imágenes), `eventos` (el registro) y `ajustes`.

- Al abrir la app, pedir `navigator.storage.persist()` y mostrar en Ajustes si fue concedido. En Android, la documentación de Capacitor indica ese camino para que el sistema no borre IndexedDB.
- **Copia de seguridad automática**: después de cada 10 notas, o al salir con cambios, escribir `respaldo-taller.vwnotas` en Documentos. Si se reinstala la app, se recupera con «Importar».
- Importar un paquete es todo o nada: se valida entero en memoria, se reemplaza en una transacción y se guarda la versión anterior para poder volver.
- Un paquete nuevo no toca las notas. Si trae menos `id` que el anterior y alguno tenía notas, la app avisa y las conserva en «Notas sin pieza».

## Archivos que entran

El selector de archivos del sistema alcanza (`<input type="file">`). No hace falta que Android asocie la extensión: con archivos que llegan por WhatsApp eso falla seguido.

Un paquete es un zip de otra persona, así que se trata con desconfianza: límite de tamaño, rechazar rutas con `..`, y mostrar textos como texto, nunca como HTML. Los SVG se muestran dentro de `<img>`, no insertados en la página.

## Rendimiento

- Láminas: guardar en WebP o SVG. Si una imagen pasa de 4000 px de lado, partirla en mosaicos al hacer el paquete.
- Mover y ampliar el dibujo cambia solo una transformación. No se vuelve a dibujar todo.
- Cargar un auto a la vez.
- Presupuesto en el teléfono real: abrir un auto en menos de 1 segundo y responder a un toque en menos de 100 ms.
