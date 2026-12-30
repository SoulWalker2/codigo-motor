# Fase 0: que la app llegue al teléfono y a la PC

**OBJETIVO:** una app casi vacía, instalada en los dos aparatos reales, que se actualiza sin perder lo guardado.

**POR QUÉ PRIMERO:** la firma, la regla nueva de Google y el bloqueo de Windows pueden tumbar el plan. Si algo falla, cambia la fase 1.

**ANTES:** tiene que estar hecho `prompts/arranque.md`.

**LEE:** `docs/2-arquitectura.md` y `docs/5-construir-e-instalar.md`.

**PREGÚNTAME, todo junto, antes de empezar:**
- El nombre definitivo y el `appId` (propón uno; no se puede cambiar después).
- La marca del teléfono y su versión de Android. La versión de Windows de la PC del taller.

**HAZ:**
1. El proyecto con las carpetas de `CLAUDE.md`, Vitest y Playwright.
2. Una sola pantalla: nombre, versión, un campo de nota que se guarda y la lista de notas.
3. La web instalable publicada en GitHub Pages, que abre sin internet después de la primera visita.
4. La compilación del APK firmado y del .exe cuando llega a `main` una versión nueva. La etiqueta la crea la compilación. Los archivos de `.github/workflows/` son cortos y llaman a guiones de `scripts/`.
5. `version.json` y el aviso «Hay una versión nueva», con botón al enlace.

**LO HAGO YO:** abrir la cuenta de distribución limitada, instalar en los aparatos y decirte que sí a cada versión. Si estás en la web y GitHub no te deja subir los archivos de compilación, también los creo yo. Dame cada paso cuando toque, de a uno.

**CUIDADO CON:**
- Comprobar las versiones actuales de Capacitor, Tauri y las acciones de GitHub. Las del plan son del 29/12/2026.
- Fijar desde ahora `server.hostname` y `androidScheme`, y no volver a tocarlos.
- Las acciones de terceros van fijadas a un commit.

**LISTO CUANDO:**
- [ ] La dirección web abre en el teléfono en modo avión.
- [ ] Instalé la `v0.0.1`, escribí una nota, instalé la `v0.0.2` encima y la nota sigue.
- [ ] Una prueba automática demuestra que el guion que compara la huella de la firma falla cuando no coincide, y la `v0.0.2` pasó esa comparación.
- [ ] El .exe abre en la PC del taller. Si Windows lo bloquea, quedó escrito cuál de los dos bloqueos es, y la web instalable funciona en su lugar.
- [ ] Ninguna clave aparece en el repositorio ni en los registros de las compilaciones.

**FUERA DE ESTA FASE:** paquetes, circuitos y cualquier diseño más allá de lo básico.
