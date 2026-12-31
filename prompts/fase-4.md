# Fase 4: las computadoras

**OBJETIVO:** identificar la computadora que tiene en la mano, ver sus pines y anotar lo que hay adentro.

**LEE:** `ecu` en `datos/esquema/paquete-1.schema.json` y la pantalla Computadora de la maqueta.

**HAZ:**
1. **Identificar**: escribir lo que se lea, con `?` donde esté borrado. Ignora espacios y guiones y muestra todas las que coinciden.
2. **Leer códigos** de barras y QR con `startScan()`, que funciona sin internet.
3. **Leer la etiqueta con la cámara**: el texto reconocido se pone en el buscador para que él lo corrija. Nunca elige sola.
4. **Pines**: el conector dibujado fila por fila. Uno de 80 vías tiene que leerse en el teléfono. Tocar un pin dice qué es, si entra o sale, y lleva a su cable.
5. **Girar**: una caja en CSS 3D con las fotos de las seis caras, con las medidas reales si se saben.
6. **Por dentro**: la foto de la placa con zonas. Las piezas chicas se eligen por cercanía al dedo, como los cables. Cada una responde tres cosas: ¿hay repuesto?, ¿conviene cambiarla?, ¿hay que reprogramar?
7. **Cargarla desde el teléfono**: guía para sacar las fotos de las seis caras, de la etiqueta y de los dos lados de la placa, y marcar zonas. Todo sale en la exportación.

**CUIDADO CON:**
- No rellenes qué hace un integrado porque «suele ser». Si se lee el número, puedes citar su hoja de datos. Si no, es `no_encontrado`.
- Las pruebas de placa llevan su condición: en el banco, con fuente limitada en corriente.
- Dos computadoras con números casi iguales pueden no ser intercambiables. La app lo advierte.

**LISTO CUANDO:**
- [ ] `0009?6000X?` encuentra las dos de prueba. `000906000XY` encuentra una.
- [ ] Un código de barras de una computadora real se lee en modo avión.
- [ ] Con una etiqueta medio borrada, la app propone y él decide.
- [ ] Cargó una computadora suya completa desde el teléfono y volvió en un paquete.
- [ ] Puedo ir de un pin a su cable en el circuito, y volver.

**FUERA DE ESTA FASE:** modelos 3D reales y leer o grabar memorias.
