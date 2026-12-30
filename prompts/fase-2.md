# Fase 2: el circuito que se toca

**OBJETIVO:** tocar un cable y verlo de punta a punta, con todo lo que hay en medio.

**LEE:** en `docs/3-datos.md`, «Lámina primero» y «Por dónde sigue un cable». En `docs/4-diseno.md`, «Tocar un cable». En la maqueta, las funciones `recorrido()` y `cableCercano()`: puedes partir de ellas.

**HAZ:**
1. **Láminas**: imagen grande con mover, ampliar y zonas tocables que abren la ficha.
2. **Marcar zonas desde la app**: dibujar un rectángulo y elegir la pieza. Se guarda como `correccion` y vuelve en el próximo paquete.
3. **Circuito** dibujado en SVG desde el paquete, con mover, ampliar y «Ver todo».
4. **Recorrido** en `src/dominio/`, con pruebas, y la ficha de cable con sus paradas.
5. **Dónde se armó**: cambia los colores. Si el auto tiene VIN, se elige solo por los tres primeros caracteres y se puede corregir a mano.

**PRUEBA OBLIGATORIA.** Recorrido de cada cable de `demo-inventado`. El corchete es lo que también sale del empalme:

| Cable | Recorrido |
|---|---|
| c1, c2, c3 | 30, F1, K1, M1 |
| c4 | M1, 31 |
| c5 | 15, K1 |
| c6 | U1, K1 |
| c7 | 15, U1 |
| c8, c9 | U1, S1 |
| c10, c11 | U1, E1 [S2], S1 |
| c12 | U1, E1 [S1], S2 |
| c13 | U1, S2 |
| c14 | U1, 31 |

Y una regla general, para cualquier paquete: dos paradas seguidas siempre están unidas por el cable que se muestra entre ellas.

**CUIDADO CON:**
- El recorrido no sigue de largo por los positivos ni por las masas.
- Un relé se cruza solo entre 30 y 87, y se dice «con el relé activado». La bobina es un final.
- Al abrir la ficha, lo elegido queda a la vista.

**LISTO CUANDO:**
- [ ] Pasa la tabla completa y la regla general.
- [ ] En el teléfono, con el dedo, acierto el cable que quiero al menos 9 de 10 veces en el circuito de prueba.
- [ ] Cambiar de Brasil a Argentina cambia c6, c8 y c9, y nada más.
- [ ] Una lámina de 4000 × 3000 px se mueve sin tirones en el teléfono real.
- [ ] Con los colores en escala de grises, cada cable se sigue distinguiendo por su etiqueta.
- [ ] En la PC, la ficha no tapa el dibujo.

**FUERA DE ESTA FASE:** convertir diagramas reales. Se trabaja con el ejemplo.
