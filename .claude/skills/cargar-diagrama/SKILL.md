---
name: cargar-diagrama
description: Convierte un diagrama eléctrico (PDF, escaneo o foto) en un paquete de datos .vwpack para la app. Usar cuando la persona traiga un diagrama, lámina o manual de un auto, o pida cargar, digitalizar o agregar un circuito o un auto.
argument-hint: "[archivo o carpeta] [auto]"
---

# Cargar un diagrama

Pedido: $ARGUMENTS

La meta es copiar lo que dice el diagrama, no explicar cómo suele ser ese circuito. Lo que ya sabes sobre autos sirve para sospechar de un error, nunca para completar un dato.

`datos-privados/` es el repositorio privado. Si no está, mira «Los dos repositorios» y «Si trabajas en la nube» en `CLAUDE.md`. Al terminar, haz commit y push desde esa carpeta.

## 1. Antes de leer

Averigua, y si falta algo pregúntalo todo junto:
- Modelo, año, motor y dónde se ensambló.
- Qué computadora lleva, según la etiqueta.
- Idioma del diagrama y su leyenda de colores. Sin leyenda, los colores quedan `sin_verificar` con nota.

Deja el original en `datos-privados/fuentes/<auto>/` y regístralo en `fuentes.json`.

## 2. Sacar todo lo que no necesite visión

Corre `node herramientas/textos-pdf.mjs <archivo.pdf> <hoja>`. Si salen palabras, el PDF tiene texto real: toma de ahí códigos, pines, colores y secciones, con sus posiciones. Usa visión solo para lo que no es texto: por dónde va cada línea.

Si es un escaneo o una foto, conviértelo a 300 dpi o más y recórtalo por zonas. No leas la página entera de una vez.

## 3. La lámina primero

Imagen en WebP o SVG y una zona por cada pieza. Agrega los textos con `node herramientas/textos-pdf.mjs <archivo.pdf> <hoja> <laminas/lámina.json>`, y su `idioma`: con eso la app deja tocar cada código, buscarlo y pasar a la hoja donde sigue un cable. Con esto el paquete ya sirve: entrégalo si la persona lo necesita hoy.

Si él ya había agregado esa hoja desde la app (una nota con `campo: lamina`), la lámina lleva **el mismo `id`** que esa nota. Así no la ve dos veces y sus otras notas siguen en su lugar.

## 4. El circuito, cable por cable

Para cada cable: pin de salida, pin de llegada, color tal como está impreso (`texto_fuente` e `idioma_fuente`), color normalizado, sección y página.

- Haz **dos lecturas separadas** de cada recorte, la segunda sin mirar la primera. Si no coinciden, el dato es `contradictorio`.
- Un cruce sin punto no es una unión.
- Un número en un recuadro al final de una línea suele decir en qué pista sigue: búscala antes de dar el cable por terminado.
- Todo queda `sin_verificar`. Un pin que no se lee es `?1`, no una suposición.

## 5. Contar

- Cables que salen de cada conector en la imagen contra los que hay en los datos.
- Cada código impreso en el diagrama existe como pieza.
- Cada fusible tiene su amperaje, o un `no_encontrado`.

Si un número no cierra, vuelve a la imagen.

## 6. Dibujar y comprobar

Calcula posiciones y rutas: positivos arriba, masas abajo, sin cruces si se puede, y al menos 40 unidades entre cables paralelos. Después:

1. `node datos/validar.mjs <carpeta>` sin errores.
2. El agente `auditor-de-datos`, con la carpeta y la imagen original. No le cuentes qué leíste.
3. Corrige y repite hasta que no encuentre diferencias.

## 7. Entregar

Arma el archivo con `node scripts/empaquetar.mjs <carpeta> datos-privados/paquetes` (si tiene errores, no lo arma) y resume en menos de 15 líneas:
- Qué quedó cargado.
- Qué falta, escrito para el mecánico, también en `auto.json`.
- Qué te generó dudas, con el recorte para que lo mire una persona.
