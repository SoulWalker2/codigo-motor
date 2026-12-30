# Los datos

El formato ya está definido y probado. El esquema es `datos/esquema/paquete-1.schema.json`; este documento explica las decisiones.

Las reglas que cruzan archivos están en `datos/reglas.mjs`. Las usan el validador de la PC y la app, así que un paquete que pasa en un lado pasa en el otro.

```
cd datos
npm install
node validar.mjs ejemplos/demo-inventado ejemplos/fox-16-2005 ejemplos/notas-exportadas
node probar-validador.mjs
```

Para convertir una carpeta en el archivo que abre la app: `node scripts/empaquetar.mjs <carpeta> <salida>`. Si tiene errores, no lo arma.

## Los dos ejemplos

- **`demo-inventado`**: un auto que no existe. Tiene fusible, relé, empalme, sensores, computadora, placa, lámina y variantes por país. Es el que se usa en las pruebas automáticas. La app muestra siempre «Auto inventado».
- **`fox-16-2005`**: el sensor de cigüeñal de un Fox real, hecho con páginas públicas. **Está incompleto a propósito**: ningún dato está confirmado y faltan los colores, dos pines y la tensión del sensor. Muestra cómo se ve un auto a medio cargar.

## Un paquete

Una carpeta. Comprimida en zip y con extensión `.vwpack`, es lo que abre la app.

| Archivo | Qué tiene |
|---|---|
| `manifest.json` | Id, versión, si es ficticio, novedades |
| `auto.json` | Modelo, años, motor, dónde se ensambló y la lista `falta` |
| `fuentes.json` | De dónde sale cada dato |
| `componentes.json` | Piezas, pines, pruebas, advertencias, fallas |
| `circuitos/*.json` | Cables y posiciones para dibujarlos |
| `laminas/*.json` | Diagramas originales con zonas tocables |
| `ecus/*.json` | Computadoras: números, conectores, pines, fotos, placa |
| `imagenes/` | Fotos y láminas |

## Lámina primero, circuito después

Hay dos niveles, y el primero ya sirve solo:

1. **Lámina**: el diagrama tal como lo consiguieron, con zoom y rectángulos tocables que abren la ficha. Se carga rápido, y con eso se ve «todo el diagrama eléctrico» del auto.
2. **Circuito**: los mismos cables convertidos en datos. Permite seguir un cable de punta a punta, cambiar colores según el país y buscar fallas. Cuesta más y se hace circuito por circuito, empezando por los que más se usan.

Sin el primer nivel la app estaría vacía durante meses.

### Los textos de la lámina

Una lámina puede llevar `textos` (cada palabra con su lugar) e `idioma` (`de`, `pt`, `es`, `en`). Con eso, en la app se toca un código y dice qué suele ser, se busca «G28» en todas las hojas, y al final de una línea que dice en qué pista sigue, hay un botón que lleva ahí.

- Salen del propio PDF, no de una IA: `node herramientas/textos-pdf.mjs <pdf> <hoja> <lámina.json>`.
- Lo que la app dice de un código («G28 suele ser el sensor de cigüeñal») sale de `datos/nomenclatura-vw.json`, con sus fuentes. Es lo que significa la letra en general, **no lo que hay en ese auto**, y la app lo dice así.

### Los diagramas que agrega él

Desde el teléfono o la PC se puede abrir un PDF o la foto de un papel y tocar sus líneas enseguida, sin esperar un paquete. Queda como una nota con `campo: lamina`, y viaja con las demás. Cuando vuelve en un paquete, la lámina lleva **el mismo `id`** que traía la nota: así la app no la muestra dos veces.

## Cuánto confiar: los cinco estados

| Estado | Significa | Quién lo pone |
|---|---|---|
| `medido` | Una persona lo midió en un auto | Persona, con nombre y fecha |
| `con_fuente` | Una persona lo comparó con el diagrama o el manual | Persona, con nombre y fecha |
| `sin_verificar` | Lo leyó una IA o viene de una fuente débil | IA o persona |
| `contradictorio` | Las fuentes no coinciden. Guarda todas las versiones | IA o persona |
| `no_encontrado` | Falta | IA o persona |

El validador rechaza un `confirmado_por` que nombre a una IA. No alcanza con eso: la regla vale aunque el validador no la detecte.

Un número suelto no existe en este formato. Siempre va envuelto:

```json
{ "valor": 5, "unidad": "V", "min": 4.8, "max": 5.2,
  "estado": "con_fuente", "fuentes": [{ "fuente": "manual-x", "pagina": "12" }],
  "confirmado_por": "nombre de la persona", "confirmado_el": "2027-01-15" }
```

## Cables

- El cable une dos pines: `de` y `a`. La conexión y el color tienen cada uno su propio estado, porque se puede saber una cosa y no la otra.
- El color se guarda en código internacional (`BN`, `WH`) y además tal como sale en el diagrama (`texto_fuente`) con el idioma (`idioma_fuente`). El validador compara los dos.
- `variantes` dice qué color lleva según el país de ensamblado.
- Un pin cuyo número no se sabe se escribe `?1`, `?2`. La app muestra «?».

## Por dónde sigue un cable

Cada pieza dice qué pines están unidos por dentro:

- `continuidad`: siempre unidos. Fusibles, empalmes, conectores intermedios.
- `conmutada`: unidos solo a veces, con su `cuando`. Contactos de relé, interruptores.

El recorrido pasa por ahí y se detiene en sensores, motores, computadoras, bobinas, positivos y masas. Si siguiera por los positivos, encendería medio auto.

Con un empalme, la lista sigue por una rama y nombra las otras aparte. **Nunca pone como vecinas dos piezas que no están unidas por un cable.** La maqueta tuvo ese error y se corrigió: `prompts/fase-2.md` trae la tabla de resultados correctos para que no vuelva.

## Reglas que el validador hace cumplir

- Todo id citado existe: piezas, pines, fuentes, imágenes, países.
- Todo dato con valor tiene fuente. Uno que falta no puede tener valor.
- No se mide resistencia entre los pines de un sensor Hall.
- Una pieza con línea de 5 V lleva una advertencia de peligro sobre los 12 V.
- Un cable con un pin desconocido no puede estar confirmado.
- El valor esperado está dentro de su propio rango y tiene unidad.
- Cada cable está dibujado y su línea llega a los dos pines.
- Un paquete real no usa fuentes inventadas.

`probar-validador.mjs` rompe el ejemplo de 10 maneras y comprueba que las detecta todas.

## Seguridad eléctrica

Lo que más daño puede hacer es un dato equivocado sobre la alimentación.

- **12 V en una línea de 5 V** puede quemar la computadora. Es la advertencia más importante de la app.
- **Antes de banquear una computadora**: fuente con límite de corriente, polaridad revisada, masas conectadas.
- **Pruebas de resistencia y continuidad**: siempre con la batería desconectada y el conector suelto. La condición va escrita en la prueba.
- Un dato `sin_verificar` se ve, pero marcado. Uno `no_encontrado` no se rellena con «lo normal».

Estas advertencias son criterio técnico general, no un procedimiento de Volkswagen. Que el mecánico las revise en la fase 1.

## Las notas

`datos/esquema/notas-1.schema.json`. Cada nota es un evento, una línea de `eventos.jsonl`. El registro solo crece: corregir o borrar es agregar otro evento con `reemplaza`.

| Tipo | Para qué | Qué hace Claude con él |
|---|---|---|
| `medicion` | Lo que marcó el tester | Si `sano` es verdadero, sirve de referencia para ese auto |
| `correccion` | «Esto está mal», con lo que debería decir | Propone el cambio en el próximo paquete |
| `confirmacion` | «Lo comparé y está bien» | Pasa el dato a `con_fuente` con el nombre de la persona |
| `falla_resuelta` | Síntoma, código y causa real | La suma a las fallas de esa pieza |
| `pedido_auto` | «Mañana llega tal carro» | Arma el paquete con lo que haya y llena `falta` |
| `pedido_dato` | «Me falta esto» | Lo busca en los diagramas cargados |
| `mejora_app` | Ideas sobre la app | Va a la lista de la próxima versión |
| `nota` | Cualquier otra cosa | La deja donde está |

### Qué va en `propuesta`

Siempre lleva `campo`, que dice de qué se trata, y `valor`.

| Tipo | `campo` | `valor` |
|---|---|---|
| `correccion` de un cable | `color` | `base` y `raya`, en código internacional |
| `correccion` de un cable | `conexion` | A dónde va, escrito por él |
| `correccion` de una lámina | `zona` | `componente` y su rectángulo: `x`, `y`, `w`, `h`, de 0 a 1 |
| `correccion` o `nota` | `ecu` | Una computadora que cargó desde el teléfono: números, medidas, fotos de cada cara y piezas de la placa |
| `nota` | `lamina` | Un diagrama que agregó él: `id` (`mia-…`), `titulo`, `imagen`, `ancho`, `alto`, `idioma`, `textos`, y de qué `archivo` y `pagina` salió |
| `correccion` | `texto` | Cualquier otra cosa, escrita por él |
| `confirmacion` | `confirmado` | `por` (su nombre) y `contra` (`diagrama` o `auto`) |
| `falla_resuelta` | `falla` | `sintoma`, `codigo` y `causa` |

Las correcciones llevan además `como`: `en_el_auto`, `otro_diagrama` o `me_parece`. De eso depende si el dato nuevo es `medido` o queda `contradictorio`.

Dos valores especiales en `medicion`: una respuesta de sí o no se guarda como 1 o 0 con la unidad `sí/no`, y «infinito» (lo que el tester marca como OL) se guarda como 1000000000 Ω.

Las notas de un auto que pidió y todavía no tiene paquete llevan de `auto` un `pedido-…`, que sale del `id` de su nota `pedido_auto`. El paquete de ese auto se arma **con ese mismo `id`**: si no, sus diagramas y sus notas quedan sueltos.

El archivo `.vwnotas` es un zip con `eventos.jsonl`, `resumen.md` (lo mismo, para leer), `LEEME-IA.md` (instrucciones para la IA) y `fotos/`. Hay un ejemplo en `datos/ejemplos/notas-exportadas/`.

## Versiones

- Paquetes `1.4.2`: el tercero sube con correcciones, el segundo con piezas o circuitos nuevos, el primero si cambian ids.
- `formato` sube solo si cambia el esquema. La app abre formatos viejos y, ante uno más nuevo, pide actualizarse en vez de fallar.
