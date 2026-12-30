# Medir qué tan bien sigue una línea

`src/dominio/lineas.ts` sigue los cables en la imagen de una lámina. Antes de cambiarlo, mide; después, mide otra vez.

`generar.py` dibuja diagramas inventados, parecidos a los de taller, y guarda la respuesta correcta. `probar.ts` toca cada cable, como lo haría una persona, y compara.

```
pip install pillow numpy
python herramientas/lineas/generar.py 1 /tmp/a1 3508 4 escaneo      # semilla, salida, ancho, grueso, estilo
python herramientas/lineas/generar.py 2 /tmp/a2 3000 3 color        # estilos: escaneo, torcida, color, limpio
python herramientas/lineas/generar_vw.py 3 /tmp/a3 2600 3 foto        # cables parados, cortados por su texto: limpio, escaneo, foto
node herramientas/lineas/probar.ts /tmp/a1 /tmp/a2 /tmp/a3
ZONAS=no node herramientas/lineas/probar.ts /tmp/a1                  # sin piezas marcadas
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

Son dibujos hechos aquí. **Falta medirlo con diagramas de verdad**, que es lo que manda.
