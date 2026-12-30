# Fase 1: fichas, medidas y notas

**OBJETIVO:** que el mecánico abra un auto, encuentre una pieza, sepa qué medir y guarde lo que le dio.

**LEE:** `docs/3-datos.md` y `docs/4-diseno.md`. Mira en la maqueta la ficha de S1 y la pantalla Notas.

**HAZ:**
1. Importar un `.vwpack`: abrir, validar entero con el esquema de `datos/esquema/`, y guardar todo o nada.
2. Pantalla **Carros**, con lo que falta de cada auto.
3. Buscador por código, nombre, otros nombres, número de pin y color de cable.
4. **Ficha de pieza**: peligros, medir, qué es, pines y cables, fallas. Por ahora se llega desde el buscador y desde la lista de piezas.
5. **Medir**: guardar lo que dio, decir si está dentro o fuera y qué hacer. Preguntar si el auto anda bien (`sano`).
6. Las notas como registro que solo crece, con fotos: `nota`, `correccion`, `confirmacion`, `pedido_auto`, `falla_resuelta` y `mejora_app`.
7. **Exportar** `.vwnotas` y compartirlo. **Importar** el mismo archivo en otro aparato.
8. Copia de seguridad automática en archivo.

**CUIDADO CON:**
- Un paquete ficticio muestra su aviso siempre. Un auto sin nada confirmado, también.
- El estado del dato se ve al lado del valor, nunca escondido detrás de un toque.
- Un valor `no_encontrado` no se reemplaza por uno típico. La medida se guarda igual, «sin valor para comparar».
- Texto de paquetes y notas: mostrar como texto, nunca como HTML.

**LISTO CUANDO:**
- [ ] Los dos ejemplos se importan en modo avión, en el teléfono.
- [ ] Un paquete roto se rechaza, dice qué tiene mal y no toca lo que ya había. Usa los 10 casos de `datos/probar-validador.mjs`.
- [ ] «bulbo», «CKP», «rotação» y «G28» encuentran su pieza. Buscar sin acentos funciona.
- [ ] De abrir la app a ver cuánto debe dar una pieza hay tres toques o menos.
- [ ] En S1, escribir 3,1 dice que está fuera y qué revisar. 4,97 dice que está dentro. Se acepta coma y punto.
- [ ] El archivo exportado pasa `node datos/validar.mjs`.
- [ ] Importarlo dos veces en otro aparato no duplica nada.
- [ ] Desinstalé, instalé de nuevo, importé el respaldo y volvió todo, con fotos.
- [ ] El mecánico revisó los textos de advertencia.

**FUERA DE ESTA FASE:** el dibujo del circuito y la pantalla Computadora.
