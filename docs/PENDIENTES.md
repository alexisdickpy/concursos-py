# Pasos del mantenedor

Lo que solo puede hacer quien administra el proyecto, porque usa cuentas propias. Todo el código ya está listo. Seguí los pasos en orden. Si preferís, abrí una sesión con el prompt 3 de `docs/PROMPTS.md` y el agente te guía de a un paso.

> Nunca pegues el token del bot ni los otros secretos en un chat, en una issue o en el repositorio. Solo van en los paneles indicados.

## 1. Telegram (issue #13) · hecho

Bot `@ConcursosPYBot` y canal `@ConcursosPY`, ya cargados en `wrangler.jsonc` y `web/config.js`.

1. En Telegram, abrí **@BotFather** y escribí `/newbot`.
2. Nombre `Concursos PY`. Usuario `ConcursosPYBot` (si está ocupado, otro que termine en `bot`).
3. BotFather te da un **token**. Guardalo en un lugar seguro, lo vas a usar en el paso 2.4.
4. En BotFather, `/setuserpic`, elegí el bot y subí el logo.
5. Creá un **canal nuevo**, nombre `Concursos PY`, tipo **público**, enlace por ejemplo `t.me/ConcursosPY`. Poné el logo y esta descripción.
   `Concursos públicos de Paraguay apenas se publican en Paraguay Concursa. Servicio independiente, no oficial.`
6. En el canal, **Configuración → Conversación (Discussion) → Crear grupo**. Nombre `Concursos PY · Conversación`.
7. En el canal, **Administradores → Agregar administrador**, buscá tu bot y dale el permiso **Publicar mensajes**.
8. En GitHub, editá `wrangler.jsonc` y en `"TELEGRAM_CHANNEL": ""` poné el usuario del canal, por ejemplo `"TELEGRAM_CHANNEL": "@ConcursosPY"`. (O pasale al agente el usuario del canal y del bot, que no son secretos.)

## 2. Cloudflare (issue #14) · hecho

1. Creá una cuenta gratuita en https://dash.cloudflare.com.
2. Menú **Storage & Databases → D1 → Create database**. Nombre `concursos-py`. Copiá el **Database ID**.
3. Hecho: el ID de la base ya está en `wrangler.jsonc`.
4. Menú **Workers & Pages → Create → Import a repository**. Conectá GitHub y elegí `concursos-py`.
   - **Build command**: vacío.
   - **Deploy command**: `npx wrangler d1 migrations apply concursos-py --remote && npx wrangler deploy`
   - **Enable Preview builds**: desmarcado.
   - Tocá **Deploy**. Cada cambio en `main` se publicará solo.
5. Abrí el Worker `concursos-py` → **Settings → Variables and Secrets → Add**, tipo **Secret**, y cargá tres secretos.
   - `TELEGRAM_BOT_TOKEN` con el token del paso 1.3.
   - `TELEGRAM_WEBHOOK_SECRET` con un texto al azar de 40 letras y números (sin espacios ni símbolos). Podés generarlo con cualquier generador de contraseñas.
   - `ADMIN_TOKEN` con otro texto al azar de 40 letras y números. Guardalo, lo usás en el paso 2.7.
6. Copiá la dirección del Worker, que termina en `.workers.dev` (aparece en la página del Worker).
7. En GitHub, **Settings → Secrets and variables → Actions**.
   - Pestaña **Secrets → New repository secret**. Nombre `ADMIN_TOKEN`, el mismo valor del paso 2.5.
   - Pestaña **Variables → New repository variable**. Nombre `WORKER_URL`, la dirección del paso 2.6 (por ejemplo `https://concursos-py.tu-cuenta.workers.dev`).
8. En GitHub, **Actions → Administrar → Run workflow**, elegí `webhook` y ejecutá. Tiene que terminar en verde y mostrar el usuario del bot.
9. Otra vez **Run workflow**, ahora con `sync`. Tiene que terminar en verde con `"inicial":true` y `"leidos"` mayor a cero. Es la primera lectura real del portal (los agentes no pudieron probarla porque su entorno no tiene salida a ese sitio).
10. Escribile `/start` a tu bot en Telegram. Tiene que responder la bienvenida.

## 3. GitHub Pages y lanzamiento (issue #15) · hecho

1. En GitHub, **Settings → Pages → Source: GitHub Actions**.
2. Listo: la dirección del Worker ya está en `web/config.js`. El logo y los textos se cambian con Pages CMS (ver `docs/CAMBIAR-WEB.md`).
3. **Actions → Publicar web → Run workflow**. La web queda en `https://alexisdickpy.github.io/concursospy/`.
4. **Actions → Administrar → Run workflow** con `publicar-abiertos`. Publica en el canal los concursos abiertos, de a 15 por minuto. Solo se puede hacer una vez.
5. Compartí los enlaces del canal, del bot y de la web. Pedile al agente que los agregue al README.

## Si algo falla

- Logs del Worker: Cloudflare → Workers → `concursos-py` → **Logs**.
- Para probar sin enviar mensajes, agregá en el Worker la variable `DRY_RUN` con valor `true`.
- Si el portal cambia su formato, la lectura falla con un error claro y no se envían avisos vacíos.
