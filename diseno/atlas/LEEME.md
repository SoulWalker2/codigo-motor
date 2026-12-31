# El atlas de diseño

Aquí están las variantes que se le mostraron a la persona el 31/12/2026 para que eligiera cómo se ve la app: primero dieciséis logos, diez maneras de escribir el nombre y ocho estilos para las pantallas, y después tres finales hechos con lo que eligió. **Lo elegido ya está en la app.** Las reglas están en `docs/4-diseno.md`.

## Lo que quedó

| Qué | De día | De noche |
|---|---|---|
| Colores de las hojas | Los del final 2 | Los del final 3 |
| Tester | La pantalla con aguja del 1 | La misma, con el fondo oscuro y los números claros. Lo pidió la persona |
| Cable | El plano azul del 1 | El negro del 3 |
| Pines y barra de abajo | Los del 3 | Los del 3 |
| Logo | L6, en naranja y en un solo color | Igual |

Al pasarlo a la app cambiaron dos cosas que no se eligen: el resplandor del cable se hace con trazos y no con un desenfoque, que hacía trabajar diez veces más al teléfono, y las pantallas que se abren por encima también llevan la cabeza oscura.

**Para volver a ver las variantes hay que ir al commit `cd39d5f`.** Cada estilo se dibuja encima de `src/estilos/app.css`, y ese archivo ya no es el de antes.

## Lo que había elegido antes, para armar los tres finales

| Qué | Eligió | Cómo quedó |
|---|---|---|
| Logo | L6, la luz de motor | Igual en los tres. También se prende cuando una medida está fuera de lo esperado |
| Nombre | N1 | Igual en los tres |
| Botones | A | Igual en los tres |
| Letra y código | C | Igual en los tres |
| Cabeza | C | Igual en los tres |
| Tester | B y C | 1: la pantalla de C con la aguja de B. 2: la pantalla de C. 3: los relojes de B |
| Cable | B y D | 1: el plano de D con el cable encendido de B. 2: el plano de D. 3: el cable de B |
| Pines | C y G | 1: las teclas de C con el metal de G. 2: las teclas de C. 3: el metal de G |
| Barra de abajo | B, C y G | 1: la carcasa de C, la tecla de G y la luz de B. 2: la de C. 3: la de B |

Los finales se llaman **1, Todo junto**, **2, Aparato** y **3, Tablero**. Las cuatro piezas que marcó doble se cambian por separado, así que puede pedir «1 con el tester de 3».

En los estilos B y C la aguja y los relojes eran un dibujo fijo. En los finales marcan la medida: `escalaDe` y `enEscala`, en `src/dominio/medir.ts`, y `Arco`, en `src/pantallas/Medir.tsx`. Los relojes no quedaron en la app.

## Los ocho estilos

Los códigos son los del atlas: `L14` es un logo, `N5` un nombre escrito y `E` un estilo.

| Estilo | Nombre | Logo y nombre que le van |
|---|---|---|
| A | Taller, el que tenía la app hasta ese día | L1, N1 |
| B | Tablero | L6, N2 |
| C | Tester | L9, N3 |
| D | Plano | L13, N4 |
| E | Resaltador | L14, N5 |
| F | Señal | L16, N6 |
| G | Chapa | L12, N7 |
| H | Suave | L15, N8 |

## Cómo está hecho

Cada estilo es un solo archivo en `estilos/`, encima de `src/estilos/app.css`: primero los colores y las letras, en claro y en oscuro, y después lo que cambia de cada pieza. `comun.css` es lo que comparten todos y `final.css`, lo que comparten los tres finales. `css.mjs` los junta.

Un estilo se prende con `data-estilo="e"` en la raíz de la página. Un final lleva además `data-final` y una marca por pieza: `data-lectura`, `data-cable`, `data-pines` y `data-barra`, cada una con `1`, `2` o `3`.

Todo se corre desde esta carpeta, después de `npm install` aquí y de `npm run build` en la raíz. Donde dice `e` va cualquier letra o número, o varios juntos: `123`.

**Con la letra `a` estos guiones miran la app tal como está**, sin ningún estilo encima. Así sirven para revisar cualquier cambio de diseño: `recorrido.mjs a`, `contraste.py a`, `avisos.py a` y `lecturas.mjs a`.

| Para | Comando |
|---|---|
| La app con una barra para cambiar de final y mezclar piezas | `npm run build:muestra` en la raíz y `node armar-prueba.mjs` aquí |
| Pasar por todas las pantallas con un estilo y revisar el contraste | `node recorrido.mjs e && python3 contraste.py e && python3 avisos.py e` |
| Guardar una medida en cada prueba y ver si el número entra | `node lecturas.mjs e` |
| Juntar esas fotos en una sola imagen | `python3 planchas.py e-claro e-oscuro` |
| Las fotos del atlas | `node fotos.mjs e`, `node recortes.mjs e` y `node laminas.mjs e` |
| Los logos y los nombres como dibujos | `node exportar.mjs` y `python3 nombres.py` |

Lo que sale queda en `salida/`, que no se sube. Antes de la primera foto corre `python3 zilla.py`: arma la letra de los números del estilo E.

## Lo que se midió

Con los ocho estilos, en claro y en oscuro, se pasó por 23 pantallas del teléfono. Todos los textos tienen el contraste que pide la norma WCAG AA, menos los que se apagan a propósito cuando hay algo elegido en el circuito. Ningún texto baja de 14 px, ningún botón corta el suyo y ninguna pantalla se sale hacia el costado.

La regla de entonces era que solo los cables llevaban color. B, C, F y H pintan los botones, y D pinta el fondo entero. En E el color solo marca lo elegido y el botón principal. La regla nueva, con el naranja de la luz de motor, está en `docs/4-diseno.md`.

Los tres finales pasaron por lo mismo: 23 pantallas en claro y en oscuro, con el mismo resultado. También se guardó una medida en cada prueba de los dos autos de ejemplo, en una pantalla de 360 px de ancho, y todos los números entran.

Falta mirarlo en un teléfono de verdad y al sol. En los tres, el circuito va siempre sobre un fondo oscuro, y con sol fuerte eso se ve menos que el blanco de antes.

## Letras

Todas son libres, con licencia OFL. La del estilo E sale de Zilla Slab con los números cambiados, y por eso lleva otro nombre: el navegador perdía los números parejos en los textos con «Ω». Las del diseño elegido entraron como paquetes de la app, y salen en *Licencias*.
