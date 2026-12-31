---
name: revisar-pantallas
description: Mira las pantallas de la app como las va a ver el mecánico y dice qué arreglar. Usar cuando la persona pida revisar, mejorar o cambiar el diseño, la interfaz, un botón, una ficha, un gesto o el aspecto, y después de tocar cualquier archivo de src/pantallas o src/estilos.
argument-hint: "[pantalla o archivo]"
---

# Revisar las pantallas

Qué revisar: $ARGUMENTS (si está vacío, todo lo que cambió).

Quien usa la app tiene guantes, grasa, sol de frente y una mano libre. Lo que manda, en este orden: las reglas de los datos de `CLAUDE.md`, `docs/4-diseno.md`, y recién después las guías de `referencias/`.

## 1. Mirar antes de opinar

```
npm run build
node herramientas/capturas.mjs            # deja las capturas en salida/capturas
npx playwright test e2e/accesibilidad.spec.ts
```

Abre las capturas una por una: teléfono claro y oscuro, acostado y PC. Un problema que no se ve en una captura ni lo marca una prueba, dilo como duda y no como error.

## 2. Lo que no puede fallar

- **Se toca.** Todo lo que se toca mide 48 px o más y no está pegado a otra cosa. Nada depende solo de un gesto: siempre hay un botón.
- **Se lee.** Texto de 15,5 px en B612, secundario de 14 px, el valor esperado de 36 px de alto. Contraste suficiente de día y de noche.
- **El color es de los cables.** El naranja es lo que está prendido: la sección abierta, lo elegido, una medida fuera de lo esperado. El rojo es peligro y nada más. Un cable elegido se enciende con su propio color.
- **El estado va al lado del valor**, con ícono y palabras. Nunca escondido detrás de un toque, y nunca dicho solo con color.
- **Una cosa principal por pantalla.** Un solo botón lleno.
- **Dos toques** del circuito al valor.
- **Funciona sin internet** y dice qué hacer cuando algo falla.
- **Habla como él**: carro, computadora, tester, masa. De tú, sin signos de exclamación.
- **No tapa lo elegido.** Al abrir la ficha, la pieza o el cable siguen a la vista.

## 3. Las guías

Lee solo la que haga falta:

| Si tocas | Lee |
|---|---|
| Cualquier pantalla | `referencias/vercel-interfaz.md` |
| Algo que se arrastra, se desliza o se sostiene | `referencias/kowalski-gestos.md` |
| Algo que en el navegador anda y en el teléfono se siente raro | `referencias/kowalski-telefono.md` |
| Un recorrido entero o una pantalla nueva | `referencias/microsoft-revision.md` |

Donde chocan con este proyecto, gana el proyecto:

| Dicen | Aquí |
|---|---|
| Achicar el botón al apretarlo | No: con guantes el borde se escapa del dedo. Se marca por dentro |
| Más color, más brillo, más textura | Ya está en el límite. Degradados solo en la carcasa, las teclas y los metales; brillo solo en lo prendido |
| Desenfocar para dar profundidad (`filter: blur`, `drop-shadow`) | Nunca sobre el dibujo del circuito: el teléfono trabaja diez veces más |
| Mayúscula en cada palabra de un título, comillas “inglesas” | Español: mayúscula al empezar y comillas «así» |
| Que la dirección guarde el estado de la pantalla | La app lleva su propia pila de pantallas en `src/estado/navegar.ts` |
| Usar Base UI, Vaul, Motion, Tailwind o Figma | No están. La ficha se arrastra con `src/pantallas/comunes/arrastrar.ts` |
| Avisar que algo lo hizo una IA | Ya se hace, mejor: cada dato dice su estado y de dónde sale |

## 4. Entregar

Primero lo que hace medir mal o tocar otra cosa. Después lo que cansa. Al final, lo que se ve feo. Una línea por hallazgo: archivo y línea, qué pasa y cómo se arregla. Si la persona pidió arreglarlo, arréglalo, corre `npm run comprobar` y muestra el antes y el después.

Di qué no se pudo comprobar aquí: el sol, los guantes y los gestos de verdad se prueban en el teléfono.
