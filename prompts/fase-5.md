# Fase 5: que ayude a encontrar la falla

**OBJETIVO:** que la app use lo que ya sabe para decir dónde medir ahora.

**EMPIEZA CUANDO:** haya al menos tres circuitos reales confirmados. Antes no tiene con qué trabajar.

**LEE:** `docs/6-mejoras.md`, puntos 8, 9 y 10.

**HAZ:**
1. **Búsqueda por mitades.** Él elige el síntoma, por ejemplo «no llega corriente a la bomba». La app toma el recorrido desde el positivo y pide medir en el punto del medio. Si hay tensión, la falla está después; si no, antes. Repite hasta dejar un tramo: un cable, un fusible o un relé.
2. **Autos sanos.** En cada prueba, junta las medidas marcadas `sano` del mismo auto y muestra: «En 3 autos sanos dio entre 4,95 y 5,04 V». No reemplaza al valor del manual: va al lado.
3. **Fallas que se repiten.** Desde `falla_resuelta`: por modelo y pieza, cuántas veces y cuál fue la causa.

**CUIDADO CON:**
- La búsqueda por mitades sirve en un camino en serie. Si hay un empalme, pregunta por qué rama seguir.
- Solo propone medir donde se puede apoyar una punta: conectores, fusibles, bases de relé.
- Cada paso repite su condición (contacto puesto, relé activado). Sin eso, la medida engaña.
- Con menos de tres autos sanos, dilo. No es una referencia.

**LISTO CUANDO:**
- [ ] En `demo-inventado`, simulando un corte en cada cable del camino de la bomba, llega al tramo correcto en tres medidas o menos.
- [ ] El mecánico lo usó en una falla real y dijo si le ahorró tiempo.
- [ ] Las medidas de autos con falla no entran en la referencia de autos sanos.

**DESPUÉS:** la lista de «Después de la fase 5» en `docs/6-mejoras.md`, ordenada por lo que él haya pedido en sus notas.
