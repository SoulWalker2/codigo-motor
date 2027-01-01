# Medir qué tan bien sigue una línea

`src/dominio/lineas.ts` sigue los cables en la imagen de una lámina. Antes de cambiarlo, mide; después, mide otra vez.

`generar.py`, `generar_vw.py` y `generar_llenos.py` dibujan diagramas inventados, parecidos a los de taller, y guardan la respuesta correcta. `probar.ts` toca cada cable, como lo haría una persona, y compara.

```
pip install pillow numpy
python herramientas/lineas/generar.py 1 /tmp/a1 3508 4 escaneo      # semilla, salida, ancho, grueso, estilo
python herramientas/lineas/generar.py 2 /tmp/a2 3000 3 color        # estilos: escaneo, torcida, color, limpio
python herramientas/lineas/generar_vw.py 3 /tmp/a3 2600 3 foto        # cables parados, cortados por su texto: limpio, escaneo, foto
python herramientas/lineas/generar_llenos.py 4 /tmp/a4 1680 3 limpio  # piezas pintadas, fusibles, masas y cables con el color escrito encima: limpio, comprimido, foto
node herramientas/lineas/probar.ts /tmp/a1 /tmp/a2 /tmp/a3 /tmp/a4
ZONAS=no node herramientas/lineas/probar.ts /tmp/a1                  # sin piezas marcadas
TEXTOS=no node herramientas/lineas/probar.ts /tmp/a4                 # sin decirle dónde hay textos
node herramientas/lineas/umbral.ts /tmp/a1 /tmp/a2                   # cuánta tinta hay en un cruce con punto y sin punto
```

Hay tres resultados: **bien**, **corto** (se detuvo antes) y **mal** (unió dos cables distintos). Corto molesta; mal engaña. Un cambio que sube «bien» pero deja algún «mal» no sirve: por eso el programa termina con error si hay uno.

Medido el 30/12/2026 en 51 diagramas, de 1.600 a 4.600 píxeles de ancho, y 5.451 toques:

| Estilo | Bien | Corto | Mal |
|---|---|---|---|
| Escaneado, con ruido y hasta medio grado de giro | 99,0 % | 1,0 % | 0 |
| Torcido entre 1,5 y 3 grados | 97,9 % | 2,1 % | 0 |
| Limpio, como sale de un PDF | 99,7 % | 0,3 % | 0 |
| En color, con cables de dos colores | 92,8 % | 7,2 % | 0 |
| Al estilo de Volkswagen: limpio, escaneado y en foto | 98,7 % | 1,3 % | 0 |

Medido otra vez el 1/1/2027, después de enseñarle a reconocer piezas pintadas, textos y masas:

| Dibujos | Toques | Bien, antes | Bien, ahora | Mal, antes | Mal, ahora |
|---|---|---|---|---|---|
| De línea (los dos primeros), con las piezas marcadas | 1.502 | 94,1 % | 99,3 % | 1 | 1, el mismo |
| De línea, sin marcar | 1.502 | 93,5 % | 99,0 % | 0 | 0 |
| Con piezas pintadas, marcadas | 1.513 | 36,4 % | 99,3 % | 3 | 0 |
| Con piezas pintadas, sin marcar | 1.513 | 22,6 % | 99,3 % | 249 | 0 |
| En color, con cables gruesos de dos colores, marcadas | 1.178 | 45,8 % | 98,9 % | 30 | 0 |

El «mal» que queda no une nada: el dedo simulado cayó más cerca de otro cable que del tramito que se quería tocar, y la app siguió ese otro, entero y bien.

La última fila son nueve dibujos de `generar.py` con el estilo `color`; seis se generaron después de terminar el cambio, para no medir con los mismos que se usaron para hacerlo (en esos seis: de 62,6 a 98,8 %). La tabla de arriba decía 92,8 % porque aquellos dibujos tenían cables más finos: con los gruesos casi siempre se detenía en el primer cruce.

Son dibujos hechos aquí, y los diagramas de verdad mandan. Con hojas de un manual, que no se publican, hoy pone nombre a todas las puntas de más o menos nueve de cada diez cables. Ahí no hay una respuesta correcta guardada: se miraron a ojo unas decenas de casos, y lo que apareció mal se corrigió.

## Lo que costó y conviene no perder

- **El papel se mide por partes y las piezas pintadas se buscan aparte**, en la hoja a la mitad de tamaño. Sin eso, un cable que llega a un bloque de color sigue de largo por su costado.
- **Los textos ya leídos ayudan.** Si se sabe dónde está escrito un color, el cable sigue del otro lado, y tocar el color es tocar el cable.
- **Una línea que termina justo en el medio de otra está unida aunque le falte el punto.** Con cuatro condiciones: que del otro lado no siga a rayitas, que no asome con su mismo ancho, que no haya un número de pin adelante y que la línea que termina venga de algún lado. La segunda y la última son por los cables blindados: el anillo que los rodea acaba contra los cables y la malla los cruza y termina un poco después, pero no los unen.
- **Un cable que pasa por debajo de otro más ancho se lee cortado en dos**, porque el centro claro del que cruza parece papel. Los dos pedazos se juntan al leer la hoja, si el hueco cae entero adentro del que cruza. Sin eso el cable se detenía ahí o, peor, tomaba el pedazo de al lado por una esquina.
- **Las medidas salen del ancho de la hoja.** Una hoja altísima son varias pegadas, y sus letras no son más grandes.
