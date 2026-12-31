---
name: publicar-version
description: Publica una versión nueva de la app (APK, .exe y web) y comprueba que se instala encima de la anterior sin perder notas.
argument-hint: "[versión, por ejemplo 0.3.0]"
disable-model-invocation: true
---

# Publicar la versión $ARGUMENTS

1. Todo en verde: pruebas, tipos y `node datos/validar.mjs` con los ejemplos. Si algo falla, para.
2. `node herramientas/revisar-publico.mjs` sin avisos.
3. Sube la versión en un solo lugar y comprueba que `versionCode` es mayor que el anterior.
4. Escribe las novedades para el mecánico: qué puede hacer ahora, en tres líneas o menos.
5. Sube la rama, abre el pull request con las novedades y **pide un sí para publicar**. Con ese sí, acéptalo tú; si no puedes, que lo acepte la persona en GitHub. La compilación crea la etiqueta y la descarga.
6. Cuando termine la compilación:
   - La compilación terminó bien, incluida la comprobación de `huella-firma.txt`. Si falló ahí, no la desactives: la clave cambió, e instalar esa versión obligaría a desinstalar y perder las notas.
   - El SHA-256 de cada archivo coincide con `version.json`.
7. Dile a la persona cómo instalarla y qué probar. La versión queda aprobada cuando confirme que las notas siguen ahí.
