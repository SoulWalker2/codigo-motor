# Léeme primero

> **Actualización del 30/12/2026: la app ya está construida.** Para saber qué está probado y qué falta, abre [docs/8-estado.md](docs/8-estado.md). Lo de abajo explica cómo empezó el plan. Sigue sirviendo lo de los diagramas, las notas y lo que solo pueden hacer ustedes.

Este paquete tiene todo para que otro Claude construya la app del taller sin haber visto la conversación original.

## Mira esto antes de nada

Abre `diseno/maqueta.html` en el teléfono o en la PC. Es una maqueta que ya se puede tocar, con un auto inventado. **Muéstrasela al mecánico antes de construir**: cambiar algo ahora cuesta un mensaje, y después cuesta una fase entera.

## Qué tienes que hacer

1. En la PC, crea una carpeta nueva y vacía, por ejemplo `C:\Proyectos\punta-a-punta`, y pon adentro el .zip, sin descomprimir.
2. Abre la app de escritorio de Claude con la cuenta que va a construir la app. Entra en **Code**, elige **Local** y esa carpeta.
3. Pega el contenido de `PROMPT.md`.

Claude descomprime, crea los dos repositorios, sube cada cosa a su lugar y empieza. Cuando una fase esté terminada y la hayas probado, dile: «Aprobada, sigue con la que viene».

**Para seguir otro día:** abre la misma carpeta y dile en qué fase estás.

### Si prefieres la web

El mismo prompt sirve en [claude.ai/code](https://claude.ai/code), con el .zip adjunto. Si no lo acepta, súbelo al repositorio privado cuando lo crees. Cambian dos cosas: los repositorios los creas tú con dos enlaces que te da Claude, y puede que tengas que pegar a mano los archivos de compilación. Lo más cómodo es hacer el arranque y la fase 0 en la PC, y seguir después desde la web con los repositorios ya creados.

**Nunca arrastres esta carpeta a la página de GitHub.** Por ese camino no se respeta la lista de archivos excluidos, y los audios quedarían públicos.

## Lo que Claude no puede hacer por ustedes

| Qué | Cuándo | Dónde se explica |
|---|---|---|
| Entrar a GitHub en el navegador | Al empezar, una vez | Claude te da el comando |
| Inventar la contraseña de la clave de firma y guardar dos copias | Al empezar, una vez | `docs/5-construir-e-instalar.md`, paso 2 |
| La cuenta gratuita de Google para instalar fuera de la Play Store | Fase 0 | Ahí mismo, paso 4 |
| Decir que sí a lo que se publica | Todas | Claude te pregunta |
| Probar en el teléfono y en la PC del taller | Todas | Al final de cada fase |
| Conseguir los diagramas | Desde la fase 3 | Ver abajo |
| Confirmar los datos contra el auto | Desde la fase 3 | `docs/3-datos.md` |

## Cuando tengan los diagramas

1. En la PC, ponlos en `datos-privados/entrada/`. Desde la web o el teléfono, súbelos a la carpeta `entrada/` del repositorio `punta-a-punta-datos`, que es privado: la página de GitHub acepta hasta 25 MB por archivo. Nunca al repositorio público.
2. En Claude Code escribe `/cargar-diagrama` y di de qué auto es, de qué año y dónde se armó.
3. Sale un archivo `.vwpack`. Mándalo por WhatsApp y ábrelo desde la app con «Importar».

Si pueden elegir, consigan el **PDF original** y no una foto o un escaneo: del PDF se saca el texto exacto y Claude se equivoca mucho menos.

## Cuando el mecánico tenga notas

En la app: «Exportar para la IA». Manda el archivo `.vwnotas` por WhatsApp. En Claude Code: `/procesar-notas` con ese archivo.

## Qué hay en la carpeta

| Carpeta o archivo | Para qué |
|---|---|
| `PROMPT.md` | Lo que se pega para empezar |
| `CLAUDE.md` | Reglas que Claude Code lee solo |
| `prompts/` | El arranque y una orden por fase, con su prueba de «listo» |
| `docs/` | El plan: qué pide, tecnología, datos, diseño, instalación, mejoras, fuentes |
| `diseno/maqueta.html` | La maqueta que se toca |
| `datos/` | Formato de los datos, un validador que ya funciona y dos ejemplos |
| `.claude/` | Tres comandos (`/cargar-diagrama`, `/procesar-notas`, `/publicar-version`) y un revisor de datos |
| `herramientas/` | Un guion que frena la subida si hay algo privado y otro que crea la clave de firma |
| `datos-privados/` | Los audios transcritos y el lugar para los diagramas. Es el repositorio privado |

Las carpetas `.claude` y `.githooks` pueden estar ocultas. Si copias los archivos a mano, asegúrate de que vayan también.

## Las fases

| Fase | Al terminar tienes |
|---|---|
| 0 | Una app casi vacía, instalada en el teléfono y en la PC, que se actualiza sin perder notas |
| 1 | Fichas de piezas con qué medir y cuánto debe dar, y notas que se exportan |
| 2 | El circuito que se toca, con cada cable de punta a punta |
| 3 | El primer diagrama real cargado y confirmado en un auto |
| 4 | Las computadoras: pines, por dentro, girando, y buscador por etiqueta |
| 5 | Ayuda para encontrar la falla y memoria de autos sanos |

La fase 0 va primero porque instalar y actualizar es donde más fácil se traba una app casera. Conviene saberlo el primer día.
