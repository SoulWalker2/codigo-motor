# Diseño

El aspecto lo eligió la persona el 31/12/2026, pieza por pieza. Lo que había para elegir está en `diseno/atlas/LEEME.md`, y el resultado, en `src/estilos/app.css`. Este documento dice las reglas y por qué. `diseno/maqueta.html` es anterior: sirve para ver cómo se usa la app, no cómo se ve.

**De día es un aparato del taller**: color hueso, una pantalla verde y el circuito sobre un plano azul. **De noche es el tablero de un auto**: casi negro, con la pantalla del tester dada vuelta y el circuito sobre negro. Se cambia con el botón del círculo, arriba, y al empezar sigue al teléfono.

## Tres principios

1. **El color es de los cables.** Si los botones tuvieran color, competirían con lo único que importa distinguir. Hay dos excepciones, y cada una quiere decir una sola cosa. **El naranja de la luz de motor es lo que está prendido**: la sección abierta, la pieza, el pin o la hoja que se eligió, una medida fuera de lo esperado y el aviso de un auto inventado. **El rojo es peligro**, y aparece solo cuando algo se puede romper.
2. **Primero medir.** La ficha abre con qué puntas poner, dónde y cuánto debe dar. Qué es y cómo funciona viene después.
3. **Diez segundos.** Con el auto abierto, el mecánico tiene que llegar del circuito al valor en dos toques.

## Condiciones reales

Manos con grasa, guantes, sol de frente, debajo de un auto a oscuras, una sola mano libre.

- Zona de toque mínima: 48 px. Botones principales: 52 px o más.
- Texto: 15,5 px en B612, que es más ancha y se lee como una de 16 o 17. Los secundarios, 14 px, y nada más chico. El valor esperado, 36 px de alto.
- Pantalla clara y oscura, con un botón a la vista y no escondido en Ajustes.
- El circuito va siempre sobre un fondo oscuro, y con sol fuerte eso se ve menos que un fondo blanco. La persona lo sabe y lo eligió. Si en el taller molesta, lo primero que hay que probar es un plano claro para el día.
- La cabeza, la barra y los bordes del teléfono son oscuros siempre. Así la hora, la batería y el botón de volver de Android se ven en cualquier pantalla (`style: DARK` en `capacitor.config.json`).
- Navegación abajo, al alcance del pulgar. En pantallas de 900 px o más pasa a la izquierda y la ficha a la derecha.
- Con el teléfono acostado, igual que en la PC, y los botones del dibujo van a los costados: el alto es para el circuito.
- Después de guardar una medida, el resultado queda a la vista sin tener que buscarlo, debajo de la pantalla del tester y antes del campo. Si entran los dos, se ven los dos; si no, el resultado entero y la aguja. La ficha se acomoda recién cuando el teclado terminó de irse (`mostrarResultado`, en `src/pantallas/Medir.tsx`).
- La pantalla no se apaga mientras hay una ficha abierta.
- El teclado del teléfono ya sabe dictar: campos grandes y nada más.

## Pantallas

| Pantalla | Qué tiene | Detalle que no se puede perder |
|---|---|---|
| **Carros** | Un bloque por auto, con lo que falta, y «Llega un carro nuevo» | Lo que falta se escribe para él, con cómo conseguirlo |
| **Circuito** | El dibujo a pantalla completa. Arriba: dónde se armó y Circuito o Lámina | «Dónde se armó» cambia los colores al instante |
| **Láminas** | Cuando el carro trae más de ocho: van juntas por sistema, con un buscador que entiende sus palabras. Con menos se abre la primera, y para cambiar sale esta misma lista si algún nombre del manual no entra en un renglón | Si no hay circuito, es lo primero que se ve. Al volver de una, la lista sigue donde estaba |
| **Lámina** | El diagrama original. Se toca una pieza, una línea o un código. Arriba, la de antes y la que sigue | Una línea seguida en la imagen no es un dato: dice por dónde va el dibujo |
| **Agregar un diagrama** | Elegir las hojas de un PDF, o enderezar la foto de un papel por sus cuatro esquinas | Al guardar se abre la hoja, lista para tocar |
| **Ficha de pieza** | Peligros, Medir, Qué es, Pines y cables, Fallas | Se abre sin tapar la pieza elegida |
| **Ficha de cable** | Color, De punta a punta, Cuánto confiar | Cada parada del recorrido se puede tocar |
| **Ficha de una pieza de la hoja** | Su nombre en español, sus cables pin por pin y a dónde va cada uno | Si un número no se leyó, lo dice. Nunca usa el de otro lado de la pieza |
| **Computadora** | Pines, Por dentro, Girar, y el buscador por etiqueta | Los pines se ven como en el conector real, fila por fila. En «Girar» también se tocan. Si solo se sabe la lista de pines, se busca por número, por nombre o por señal, y el que esté en una lámina lleva a su cable. Un carro que solo trae pines abre aquí |
| **Notas** | Todo lo anotado y «Exportar para la IA» | Se puede leer antes de mandar |

## Tocar un cable

Un cable mide 3 px en pantalla y un dedo unos 45. No se detecta el cable que está justo debajo: se elige **el más cercano al dedo en un radio de 24 px de pantalla**. Dentro de una pieza, gana la pieza. En la maqueta es `cableCercano()`.

Al elegir un cable:

- Se engrosa todo el recorrido y unos puntos avanzan por él. Se respeta «reducir movimiento».
- Se enciende **con su propio color**, nunca con naranja: parecería un cable naranja. El resplandor va por debajo de todos los cables, para no teñir a otro.
- El resplandor son tres trazos anchos y casi transparentes. Un desenfoque de verdad se ve casi igual, pero hacía pintar diez veces más: 675 ms contra 67 cada 3 segundos.
- Lo demás baja al 34 % de opacidad. No desaparece, para no perder la ubicación.

## Seguir una línea en la lámina

La lámina es una imagen: no sabe de cables. Al tocar una línea, la app la sigue por el dibujo y la pinta.

- Se detiene en una pieza, en el borde de la hoja o donde no está segura. **Nunca salta de un cable a otro en un cruce sin punto.**
- La ficha muestra los textos que tiene pegados (color, sección, pin) **tal como están impresos**, y los códigos de las dos puntas. No los da por ciertos.
- Si en la punta hay un número en un recuadro, ofrece el botón para seguir en la otra hoja.
- Si se detuvo antes, se toca más adelante y sigue desde ahí.
- Al tocar una pieza se encienden también sus cables, hasta doce. Una computadora tiene demasiados: ahí se elige el pin en la ficha.
- Del cable se pasa a su pin sin que el dibujo se mueva, y el cable sigue encendido.

## Abrir una lámina

- **Se encuadra lo dibujado, no el papel.** Muchas hojas son casi todo blanco, y enteras quedaban como una estampilla.
- Si entera no se lee, abre a lo ancho y desde arriba, con la letra de unos 12 px. «Ver todo» muestra la hoja entera, y otra vez, el tamaño de leer.
- No se muestra hasta saber cómo encuadrarla: si no, aparece de un tamaño y salta a otro.
- Al cerrar la ficha, el dibujo vuelve justo a donde estaba.
- La hoja se lee aparte (`src/datos/lamina-aparte.ts`), así la pantalla no se traba mientras tanto.

## Dedos y movimiento

- La ficha se sube y se baja arrastrando, y siempre hay un botón que hace lo mismo.
- Un botón apretado se marca por dentro, no se achica: con guantes el borde se escapa. Las teclas redondas y las que van sobre el dibujo se hunden 2 o 3 px, sin cambiar de tamaño.
- Al soltar en pleno movimiento, el dibujo sigue un poco, como cualquier hoja larga.
- Nada se mueve solo, y con «reducir movimiento» tampoco lo que se mueve al tocar ni lo que sigue al soltar.

## Medir

El bloque de medición es el centro de la app:

- Punta roja y punta negra, con su lugar.
- «Debe dar» y «Te dio», uno al lado del otro.
- Un número largo se achica. Nunca se parte en dos renglones ni se separa de su unidad: se podría leer mal. Lo mismo en un texto: «10 A» va siempre junto.
- La aguja dice de un vistazo si cayó bien: lo correcto es siempre el tercio del medio, sea la medida que sea. Si se sale de la escala, queda en la punta con una flecha (`escalaDe`, en `src/dominio/medir.ts`).
- Si está fuera, se prende la luz de motor. Las palabras lo dicen igual: nadie depende del color.
- Al guardar, dice si está dentro o fuera. Si está fuera, dice **qué hacer ahora** (`si_no_da`).
- Continuidad y forma de onda se responden con dos botones, no con un número.
- Si el valor esperado falta, igual se puede guardar la medida: con eso se completa el dato.

## Cables y colores

- Se dibujan con su color, y la raya como línea central. El borde depende del color (`bordeDe`, en `src/dominio/colores.ts`): claro y ancho en el negro, que si no se perdería en el fondo; claro y fino en el rojo, el marrón, el verde, el azul y el violeta; del color del fondo en los demás. Con un borde claro ancho, en una PC el rojo parecía rosa, y el rosa también es un color de cable.
- Siempre llevan también la abreviatura en español (`VE/AM`), y en la ficha el nombre completo («verde con raya amarilla»). Nadie depende solo del color para distinguirlos.
- Color desconocido: línea a rayas y un «?».
- Las abreviaturas aparecen al acercarse. Con todo el circuito a la vista solo se leen los códigos de las piezas.

## Estados de un dato

Se distinguen por ícono y texto, no por color: medido (círculo con tilde), con fuente (hoja), sin verificar (círculo punteado), no coinciden (signo de distinto) y falta (raya).

## Medidas y tonos

| Uso | De día | De noche |
|---|---|---|
| Fondo | `#C9C7BF` | `#05070B` |
| Papel de los campos y las pruebas | `#F3F2EC` | `#0A0F17` |
| Panel | `#E8E6DE` | `#101722` |
| Texto | `#1A1D20` | `#EFF4FB` |
| Texto secundario | `#484B4D` | `#A6B5CB` |
| Línea | `#A4A298` | `#38465B` |
| Fondo del circuito | de `#15497A` a `#081D34` | de `#132037` a `#070B12` |
| Pantalla del tester | `#17200F` sobre `#BDCBA6` | `#CDE4A9` sobre `#0D140C` |
| Lo que está prendido | `#FFA319` | `#FFA319` |
| Peligro | `#A31B10` sobre `#F3D6CF` | `#FF9A8C` sobre `#38130F` |

| Letra | Para qué |
|---|---|
| B612 | Lo que se lee. La encargó Airbus para las pantallas de sus aviones: no confunde el 1 con la l ni el 0 con la O |
| B612 Mono | Los códigos de las piezas y el nombre del carro |
| Barlow | Lo que se aprieta, y el nombre de la app |
| Barlow Condensed | Donde el lugar es justo: los rótulos del circuito y de la computadora en 3D |
| DSEG7 | Los números de la pantalla del tester |

Todas son libres (SIL OFL) y van dentro de la app, porque no hay internet para bajarlas.

## El logo

Es la luz de motor del tablero, con la M recortada adentro. A la persona le gustaron las dos versiones y las dos se usan:

- **Naranja sobre negro**: el ícono de la app, y la primera pantalla.
- **En un solo color**: el ícono de Android cuando el teléfono tiñe los íconos con el color del fondo de pantalla (Android 13 o más), y la luz apagada de las medidas que están bien.

Los dibuja `herramientas/iconos.mjs` en todos los tamaños. Sueltos y sin fondo están en `assets/logo-naranja.svg` y `assets/logo-un-color.svg`.

## Cómo hablan los textos

- Con sus palabras: carro, computadora, tester, masa, punta.
- El botón dice lo que hace: «Guardar», «Exportar para la IA», «Ver en el circuito».
- Un error dice qué pasó y qué hacer. «Este archivo no es un paquete del taller. Pide que te lo manden de nuevo como documento, no como foto.»
- Una pantalla vacía dice cómo llenarla.
- Nada de «Oops», signos de exclamación ni felicitaciones.

## Lo que no va

Pantalla de bienvenida, tutorial, animaciones de entrada, menús de tres puntos con cosas importantes, el logo de Volkswagen y fotos decorativas.

## Los botones «?»

Al lado de una palabra difícil (una magnitud del tester, el estado de un dato, la función de un pin) hay un «?» chico. Se toca y abre una ventana con la explicación en palabras simples, de tú. Los textos están en `datos/glosario.json`; el botón es `src/pantallas/comunes/Ayuda.tsx`. El «?» se ve gris y se prende en ámbar al tocarlo, como todo lo que se toca. Agregar un «?» en otra pantalla es poner `<Ayuda tema="..." />` con un término que exista en el glosario.
