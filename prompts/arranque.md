# Arranque: todo listo para construir

**OBJETIVO:** los dos repositorios creados, cada archivo en el suyo y comprobado que nada privado quedó en el público.

**PERMISO:** al pegar `PROMPT.md`, la persona te autorizó a crear `codigo-motor` (público) y `codigo-motor-datos` (privado) y a subir estos archivos. A nada más. Si un nombre ya existe o hace falta otra cosa, pregunta.

**¿PC O WEB?** Si existe la variable `CLAUDE_CODE_REMOTE_SESSION_ID`, estás en la web: ve a «En la web».

## En la PC

**1. Programas.** Comprueba `git --version`, `node -v` (24 o más) y `gh --version`. Propón en un solo mensaje todo lo que falte y, con un sí, instálalo. En Windows:

```
winget install -e --id Git.Git
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id GitHub.cli
```

Después hay que cerrar y abrir Claude para que los encuentre. Dile que al volver escriba: «Sigue con prompts/arranque.md».

**2. Entrar a GitHub.** Si `gh auth status` dice que no hay sesión, pídele que abra una terminal, pegue esto y entre en el navegador que se abre:

```
gh auth login --hostname github.com --git-protocol https --web --scopes workflow
```

**3. La cuenta.** Dile qué cuenta es (`gh api user --jq .login`) y espera un sí. Desde aquí, `CUENTA` es ese nombre.

**4. Nombres libres.** `gh repo view CUENTA/codigo-motor` y `gh repo view CUENTA/codigo-motor-datos` tienen que decir que no existen. Si alguno existe, para y pregunta: no lo uses, no lo cambies y no lo borres.

**5. El privado, primero.** Dentro de `datos-privados/`:

```
git init -b main
git config user.name CUENTA
git config user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"
git add -A
git commit -m "Primeros archivos"
gh repo create CUENTA/codigo-motor-datos --private --source=. --push
gh repo view CUENTA/codigo-motor-datos --json visibility --jq .visibility
```

La última línea tiene que decir `PRIVATE`. Ese correo es el que GitHub da para no mostrar el personal.

**6. El público.** En la carpeta del proyecto:

```
git init -b main
git config user.name CUENTA
git config user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"
git config core.hooksPath .githooks
git add -A
git update-index --chmod=+x .githooks/pre-push
node herramientas/revisar-publico.mjs
```

Si pasa sin avisos:

```
git commit -m "Plan, datos de ejemplo y maqueta"
gh repo create CUENTA/codigo-motor --public --source=. --push
```

**7. Comprobar.** Mira lo que quedó publicado y di cuántos archivos hay en cada repositorio. En esta lista no puede aparecer nada de `datos-privados/`:

```
gh api "repos/CUENTA/codigo-motor/git/trees/main?recursive=1" --jq ".tree[].path"
```

**8. La página web.** `gh api -X POST repos/CUENTA/codigo-motor/pages -f build_type=workflow`. Queda vacía hasta la fase 0.

**9. La clave de firma.** La crea la persona, porque pide una contraseña que tú no tienes que ver. Dile que abra una terminal en esta carpeta y escriba `node herramientas/crear-clave.mjs`. Cuando avise que está, sube `huella-firma.txt`.

**10.** Resume en cinco líneas qué quedó hecho y sigue con `prompts/fase-0.md`.

## En la web

Aquí no puedes crear repositorios. Pídele esto a la persona, todo junto, y espera:

1. Crear los dos con estos enlaces, que ya traen el nombre y la visibilidad. En cada uno hay que activar la opción de agregar un README:
   - https://github.com/new?name=codigo-motor&visibility=public
   - https://github.com/new?name=codigo-motor-datos&visibility=private
2. Darle acceso a Claude en los dos: https://github.com/apps/claude/installations/new
3. Agregarlos a esta sesión.

Después sigues tú:

1. Antes de copiar nada, comprueba que el de datos es privado: `gh api repos/CUENTA/codigo-motor-datos --jq .private` tiene que decir `true`.
2. Copia los archivos a `codigo-motor`, menos `datos-privados/` y el .zip. Copia el contenido de `datos-privados/` a `codigo-motor-datos`. Que no falten `.claude/`, `.githooks/`, `.gitignore` y `.gitattributes`.
3. En `codigo-motor`: `ln -s ../codigo-motor-datos datos-privados` y `git config core.hooksPath .githooks`.
4. `node herramientas/revisar-publico.mjs`. Si pasa, sube cada uno a una rama, abre los pull requests y pide un sí para pasarlos a `main`.
5. Pídele que active la página en *Settings, Pages, Source: GitHub Actions*, y que cree la clave en una PC con Node y Git: descomprime el .zip ahí y corre `node herramientas/crear-clave.mjs`. El guion le dice qué cargar en GitHub y le da la huella para pasarte. Guárdala en `huella-firma.txt`.
6. Resume y sigue con `prompts/fase-0.md`.
