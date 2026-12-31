# Diseño

`diseno/maqueta.html` manda en el aspecto. Este documento manda en las reglas y explica por qué.

## Tres principios

1. **El color es de los cables.** La interfaz es blanca, gris y negra. Si los botones tuvieran color, competirían con lo único que importa distinguir. La excepción es el rojo de peligro, que aparece solo cuando algo se puede romper.
2. **Primero medir.** La ficha abre con qué puntas poner, dónde y cuánto debe dar. Qué es y cómo funciona viene después.
3. **Diez segundos.** Con el auto abierto, el mecánico tiene que llegar del circuito al valor en dos toques.

## Condiciones reales

Manos con grasa, guantes, sol de frente, debajo de un auto a oscuras, una sola mano libre.

- Zona de toque mínima: 48 px. Botones principales: 52 px o más.
- Texto mínimo: 16 px. Los secundarios, 14 px. El valor esperado, 46 px.
- Tema claro y oscuro, con un botón a la vista y no escondido en Ajustes.
- Navegación abajo, al alcance del pulgar. En pantallas de 900 px o más pasa a la izquierda y la ficha a la derecha.
- Con el teléfono acostado, igual que en la PC, y los botones del dibujo van a los costados: el alto es para el circuito.
- Después de guardar una medida, el resultado queda a la vista sin tener que buscarlo.
- La pantalla no se apaga mientras hay una ficha abierta.
- El teclado del teléfono ya sabe dictar: campos grandes y nada más.

## Pantallas

| Pantalla | Qué tiene | Detalle que no se puede perder |
|---|---|---|
| **Carros** | Un bloque por auto, con lo que falta, y «Llega un carro nuevo» | Lo que falta se escribe para él, con cómo conseguirlo |
| **Circuito** | El dibujo a pantalla completa. Arriba: dónde se armó y Circuito o Lámina | «Dónde se armó» cambia los colores al instante |
| **Lámina** | El diagrama original. Se toca una pieza, una línea o un código | Una línea seguida en la imagen no es un dato: dice por dónde va el dibujo |
| **Agregar un diagrama** | Elegir las hojas de un PDF, o enderezar la foto de un papel por sus cuatro esquinas | Al guardar se abre la hoja, lista para tocar |
| **Ficha de pieza** | Peligros, Medir, Qué es, Pines y cables, Fallas | Se abre sin tapar la pieza elegida |
| **Ficha de cable** | Color, De punta a punta, Cuánto confiar | Cada parada del recorrido se puede tocar |
| **Computadora** | Pines, Por dentro, Girar, y el buscador por etiqueta | Los pines se ven como en el conector real, fila por fila. En «Girar» también se tocan |
| **Notas** | Todo lo anotado y «Exportar para la IA» | Se puede leer antes de mandar |

## Tocar un cable

Un cable mide 3 px en pantalla y un dedo unos 45. No se detecta el cable que está justo debajo: se elige **el más cercano al dedo en un radio de 24 px de pantalla**. Dentro de una pieza, gana la pieza. En la maqueta es `cableCercano()`.

Al elegir un cable:

- Se engrosa todo el recorrido y unos puntos avanzan por él. Se respeta «reducir movimiento».
- Lo demás baja al 17 % de opacidad. No desaparece, para no perder la ubicación.

## Seguir una línea en la lámina

La lámina es una imagen: no sabe de cables. Al tocar una línea, la app la sigue por el dibujo y la pinta.

- Se detiene en una pieza, en el borde de la hoja o donde no está segura. **Nunca salta de un cable a otro en un cruce sin punto.**
- La ficha muestra los textos que tiene pegados (color, sección, pin) **tal como están impresos**, y los códigos de las dos puntas. No los da por ciertos.
- Si en la punta hay un número en un recuadro, ofrece el botón para seguir en la otra hoja.
- Si se detuvo antes, se toca más adelante y sigue desde ahí.

## Dedos y movimiento

- La ficha se sube y se baja arrastrando, y siempre hay un botón que hace lo mismo.
- Un botón apretado se marca por dentro, no se achica: con guantes el borde se escapa.
- Nada se mueve solo, y con «reducir movimiento» tampoco lo que se mueve al tocar.

## Medir

El bloque de medición es el centro de la app:

- Punta roja y punta negra, con su lugar.
- «Debe dar» y «Te dio», uno al lado del otro.
- Un número largo se achica. Nunca se parte en dos renglones ni se separa de su unidad: se podría leer mal.
- Al guardar, dice si está dentro o fuera. Si está fuera, dice **qué hacer ahora** (`si_no_da`).
- Continuidad y forma de onda se responden con dos botones, no con un número.
- Si el valor esperado falta, igual se puede guardar la medida: con eso se completa el dato.

## Cables y colores

- Se dibujan con su color, borde oscuro para que el blanco y el amarillo se vean, y la raya como línea central.
- Siempre llevan también la abreviatura en español (`VE/AM`), y en la ficha el nombre completo («verde con raya amarilla»). Nadie depende solo del color para distinguirlos.
- Color desconocido: línea a rayas y un «?».
- Las abreviaturas aparecen al acercarse. Con todo el circuito a la vista solo se leen los códigos de las piezas.

## Estados de un dato

Se distinguen por ícono y texto, no por color: medido (círculo con tilde), con fuente (hoja), sin verificar (círculo punteado), no coinciden (signo de distinto) y falta (raya).

## Medidas y tonos

| Uso | Claro | Oscuro |
|---|---|---|
| Fondo | `#DCE2E6` | `#0B0F12` |
| Papel del dibujo | `#FAFBFB` | `#141A1E` |
| Panel | `#FFFFFF` | `#192025` |
| Texto | `#10161A` | `#EEF3F5` |
| Texto secundario | `#47545C` | `#A9B7BF` |
| Línea | `#B4BFC6` | `#3A4750` |
| Peligro | `#A81E12` sobre `#FBE7E4` | `#FF9C8E` sobre `#3B1814` |

Letra: Barlow para textos y Barlow Condensed para códigos, pines y valores. Es libre (SIL OFL) y va dentro de la app, porque no hay internet para bajarla.

## Cómo hablan los textos

- Con sus palabras: carro, computadora, tester, masa, punta.
- El botón dice lo que hace: «Guardar», «Exportar para la IA», «Ver en el circuito».
- Un error dice qué pasó y qué hacer. «Este archivo no es un paquete del taller. Pide que te lo manden de nuevo como documento, no como foto.»
- Una pantalla vacía dice cómo llenarla.
- Nada de «Oops», signos de exclamación ni felicitaciones.

## Lo que no va

Pantalla de bienvenida, tutorial, animaciones de entrada, menús de tres puntos con cosas importantes, el logo de Volkswagen y fotos decorativas.
