# El atlas de diseño

Aquí están las variantes que se le mostraron a la persona el 31/12/2026 para que eligiera cómo se ve la app: dieciséis logos, diez maneras de escribir el nombre y ocho estilos para las pantallas. **Nada de esto va en la app todavía.** Cuando la persona elija, se pasa lo elegido a `src/estilos/app.css`, `herramientas/iconos.mjs` y `docs/4-diseno.md`.

Los códigos son los del atlas: `L14` es un logo, `N5` un nombre escrito y `E` un estilo.

| Estilo | Nombre | Logo y nombre que le van |
|---|---|---|
| A | Taller, el que tiene hoy | L1, N1 |
| B | Tablero | L6, N2 |
| C | Tester | L9, N3 |
| D | Plano | L13, N4 |
| E | Resaltador | L14, N5 |
| F | Señal | L16, N6 |
| G | Chapa | L12, N7 |
| H | Suave | L15, N8 |

## Cómo está hecho

Cada estilo es un solo archivo en `estilos/`, encima de `src/estilos/app.css`: primero los colores y las letras, en claro y en oscuro, y después lo que cambia de cada pieza. `comun.css` es lo que comparten. Se prenden con `data-estilo="e"` en la raíz de la página.

Todo se corre desde esta carpeta, después de `npm install` aquí y de `npm run build` en la raíz:

| Para | Comando |
|---|---|
| La app con una barra para cambiar de estilo | `npm run build:muestra` en la raíz y `node armar-prueba.mjs` aquí |
| Pasar por todas las pantallas con un estilo y revisar el contraste | `node recorrido.mjs e && python3 contraste.py e && python3 avisos.py e` |
| Juntar esas fotos en una sola imagen | `python3 planchas.py e-claro e-oscuro` |
| Las fotos del atlas | `node fotos.mjs`, `node recortes.mjs` y `node laminas.mjs` |
| Los logos y los nombres como dibujos | `node exportar.mjs` y `python3 nombres.py` |

Lo que sale queda en `salida/`, que no se sube. Antes de la primera foto corre `python3 zilla.py`: arma la letra de los números del estilo E.

## Lo que se midió

Con los ocho estilos, en claro y en oscuro, se pasó por 23 pantallas del teléfono. Todos los textos tienen el contraste que pide la norma WCAG AA, menos los que se apagan a propósito cuando hay algo elegido en el circuito. Ningún texto baja de 14 px, ningún botón corta el suyo y ninguna pantalla se sale hacia el costado.

La regla de hoy es que el color es de los cables (`docs/4-diseno.md`). B, C, F y H pintan los botones, y D pinta el fondo entero. En E el color solo marca lo elegido y el botón principal. Si se elige uno de esos, hay que escribir la regla nueva ahí.

Falta mirarlo en un teléfono de verdad y al sol.

## Letras

Todas son libres, con licencia OFL. La del estilo E sale de Zilla Slab con los números cambiados, y por eso lleva otro nombre: el navegador perdía los números parejos en los textos con «Ω». Si se elige un estilo, su letra se agrega como paquete de la app para que salga en *Licencias*.
