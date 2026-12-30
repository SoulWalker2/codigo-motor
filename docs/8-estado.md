# En qué está cada cosa

Actualizado el 30/12/2026, con la versión 0.0.1.

El código de las seis fases está escrito. Lo que falta casi siempre es lo mismo: probarlo en el teléfono y en la PC de verdad, y cargar diagramas reales.

| Marca | Quiere decir |
|---|---|
| ✔ | Comprobado con una prueba que se puede repetir |
| ◐ | Comprobado en un aparato simulado. Falta el de verdad |
| ○ | Falta, y depende de una persona, de un aparato o de un diagrama |

## Fase 0: que llegue al teléfono y a la PC

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| La web abre en modo avión | ◐ | `e2e/sin-internet.spec.ts`, con el servidor apagado. Falta publicarla y abrirla en el teléfono |
| Instalar la siguiente encima no pierde las notas | ◐ | En la web, `e2e/sin-internet.spec.ts`. En Android y en Windows, `e2e/aparatos/`, que todavía no corrió: necesita GitHub |
| El guion de la firma falla con otra clave | ✔ | `pruebas/publicar.test.ts`, con un APK firmado con dos claves |
| El .exe abre en la PC del taller | ○ | Compila, y en un Windows imitado (Wine) arranca hasta pedir WebView2, que ahí no anda. Falta la PC. Anotar aquí si Windows lo bloquea y con cuál de los dos avisos |
| Ninguna clave en el repositorio | ✔ | `herramientas/revisar-publico.mjs`, antes de cada subida |

## Fase 1: fichas, medidas y notas

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| Los dos ejemplos se importan sin internet | ◐ | `e2e/sin-internet.spec.ts` |
| Un paquete roto se rechaza, dice qué tiene y no toca lo que había | ✔ | Los 10 casos de `datos/casos-rotos.mjs`, contra el validador y contra la app |
| «bulbo», «CKP», «rotação» y «G28» encuentran su pieza | ✔ | `pruebas/dominio.test.ts` |
| Tres toques o menos hasta el valor | ✔ | `e2e/fichas-y-notas.spec.ts` |
| En S1, 3,1 está fuera y 4,97 dentro, con coma o punto | ✔ | `pruebas/dominio.test.ts` y `e2e/fichas-y-notas.spec.ts` |
| Lo exportado pasa `node datos/validar.mjs` | ✔ | Cada prueba que exporta lo revisa |
| Importar dos veces no duplica | ✔ | `pruebas/notas.test.ts` y `e2e/fichas-y-notas.spec.ts` |
| Desinstalar, instalar, recuperar, y vuelve todo con fotos | ◐ | En la web, con fotos. En Android, `e2e/aparatos/telefono.mjs`, que todavía no corrió |
| El mecánico revisó los textos de advertencia | ○ | Los escribió Claude a partir de `docs/3-datos.md`. Nadie del oficio los leyó |

## Fase 2: el circuito que se toca

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| La tabla de recorridos y la regla general | ✔ | `pruebas/recorrido.test.ts`, también con 300 circuitos inventados al azar |
| Acertar el cable con el dedo 9 de 10 veces | ◐ | Dedo simulado, corrido hasta 5 mm: 55 de 56. Falta un dedo de verdad, y con grasa |
| Cambiar de país cambia c6, c8 y c9, y nada más | ✔ | `pruebas/recorrido.test.ts` y `e2e/circuito.spec.ts` |
| Una lámina de 4000 × 3000 sin tirones | ◐ | 60 cuadros por segundo con el procesador frenado cuatro veces. Falta el teléfono |
| En grises se distingue cada cable | ✔ | Cada cable lleva su sigla escrita |
| En la PC la ficha no tapa el dibujo | ✔ | `e2e/pc.spec.ts` |

| Con el teléfono acostado, el dibujo usa todo el alto | ✔ | `e2e/acostado.spec.ts`, también girándolo con una ficha abierta y con el teclado abierto |

## Fase 3: el primer diagrama de verdad

La pantalla de revisión (se abre desde cada carro, con «Comparar con el diagrama»), el pedido de un auto nuevo y el ciclo de ida y vuelta están hechos y probados con el auto inventado. **No hay ningún circuito real cargado**: falta poner un diagrama en `datos-privados/entrada/` y usar `/cargar-diagrama`.

## Fase 4: las computadoras

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| `0009?6000X?` encuentra dos y `000906000XY` una | ✔ | `pruebas/dominio.test.ts` y `e2e/computadora.spec.ts` |
| Leer el código de barras de una computadora real en modo avión | ○ | Falta la computadora, con el teléfono |
| Con la etiqueta medio borrada, propone y él decide | ✔ | `pruebas/dominio.test.ts`. Nunca elige sola |
| Cargar una completa desde el teléfono y que vuelva en un paquete | ◐ | `e2e/computadora.spec.ts` hasta el archivo exportado. Falta el paquete de vuelta |
| De un pin a su cable, y de vuelta | ✔ | `e2e/computadora.spec.ts` |

## Fase 5: que ayude a encontrar la falla

| Listo cuando | Estado | Cómo se sabe o qué falta |
|---|---|---|
| Con un corte en cada cable de la bomba, llega al tramo en tres medidas o menos | ✔ | `pruebas/dominio.test.ts` y `e2e/circuito.spec.ts` |
| Lo usó en una falla real y dijo si le ahorró tiempo | ○ | Falta un circuito real confirmado |
| Las medidas de autos con falla no entran en la referencia | ✔ | `pruebas/dominio.test.ts` |

## En qué teléfonos anda

- **Android 8 o más**, con el navegador interno (Android System WebView) en la versión 111 o más, de marzo de 2023. Todas las pruebas de uso se corrieron también con un Chrome 111 de verdad: `CHROME_PATH=<ruta> npx playwright test`. Si es más viejo, la app explica cómo actualizarlo.
- **La letra grande del sistema** agranda la de la app hasta 130 %. Más que eso no entra en las pantallas y se frena ahí (`MainActivity.java`).
- **Todavía no se abrió en ningún teléfono**, ni de verdad ni simulado. El simulador necesita una máquina que lo acelere, y la de la nube no puede: por eso esa prueba corre en GitHub.

## Lo que todavía no se puede cambiar y hay que decidir antes

- **El nombre y el `appId`.** Hoy es `app.puntaapunta.taller`. Se pueden cambiar hasta que el mecánico instale la primera versión firmada. Después, no.
- **La clave de firma.** La crea una persona, en una PC, con `node herramientas/crear-clave.mjs`. Sin ella se publica la web y el .exe, pero no el APK.

## Avisos conocidos

- `npm audit` marca cuatro avisos moderados en `workbox-build`, que solo trabaja al compilar la web y no va adentro de la app. La corrección que propone vuelve a una versión vieja de `vite-plugin-pwa`: no conviene. Revisar cuando salga una nueva.
- El instalador de Windows no lleva firma pagada: Windows va a avisar que no lo conoce. Qué hacer está en [5-construir-e-instalar.md](5-construir-e-instalar.md).
