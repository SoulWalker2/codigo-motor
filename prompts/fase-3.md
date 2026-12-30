# Fase 3: el primer diagrama de verdad

**OBJETIVO:** pasar de un PDF o una foto a un paquete que el mecánico confirma en un auto.

**EMPIEZA CUANDO:** haya al menos un diagrama en `datos-privados/entrada/`. Si no hay, dímelo y para aquí.

**LEE:** `docs/3-datos.md` entero, `.claude/skills/cargar-diagrama/SKILL.md` y `.claude/agents/auditor-de-datos.md`.

**HAZ:**
1. Usa `/cargar-diagrama` con el primer circuito. Recomendado: el sensor de cigüeñal del Fox, porque el paquete `fox-16-2005` ya dice qué le falta.
2. Pasa el auditor con la imagen original y corrige lo que encuentre.
3. En la app, la **pantalla de revisión**: lámina a un lado, circuito al otro, y un cable por vez con «Coincide» o «Está mal». En el teléfono, uno arriba y otro abajo.
4. Cierra el ciclo completo: revisar, exportar, `/procesar-notas`, paquete nuevo, importar.
5. El pedido de un auto nuevo: `pedido_auto` sale de la app y vuelve como paquete con su lista `falta`.
6. Ajusta el comando con lo que aprendiste. Anota qué tipo de errores cometiste al leer.

**CUIDADO CON:**
- Un cruce de líneas sin punto no es una unión.
- Los números de pin se copian del conector correcto. En un conector de 80 vías es el error más fácil.
- Si dos lecturas tuyas no coinciden, el dato es `contradictorio`, no el que te parezca mejor.
- Los diagramas no salen de `datos-privados/`.

**LISTO CUANDO:**
- [ ] El paquete pasa el validador y el auditor no encuentra diferencias con la imagen.
- [ ] Todo lo que leíste quedó `sin_verificar`.
- [ ] El mecánico revisó el circuito en el teléfono y midió en un auto real.
- [ ] El paquete siguiente muestra esos datos como `con_fuente` o `medido`, con su nombre y la fecha.
- [ ] Sé cuánto tarda cargar un circuito, para decidir cuáles valen la pena.

**DESPUÉS:** carga láminas de todo el auto y circuitos solo de lo que él diga que más le hace perder tiempo.
