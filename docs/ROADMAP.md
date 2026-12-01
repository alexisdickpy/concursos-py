# Roadmap

Espejo de las issues de GitHub. En la primera sesión el agente crea una issue por fila (título, texto y criterios), con etiquetas por fase y `mantenedor` donde corresponda, y anota los números en `docs/STATUS.md`. Las marcadas **[Mantenedor]** no las hace el agente: las deja preparadas y explicadas en `docs/PENDIENTES.md`.

## Fase 0 · Base

**F0-01 · Proyecto y herramientas.** Leer ARQUITECTURA §2.
TypeScript estricto, Wrangler, Vitest, `.nvmrc`, `.gitignore`, `.dev.vars.example`, scripts `dev`, `check` (tipos + pruebas), `deploy`, migraciones. `wrangler.jsonc` con crons y D1 (ID de base de marcador). Licencia MIT en `LICENSE` y nota CC BY 4.0 para los datos.
*Hecho cuando* `npm run check` pasa.

**F0-02 · Revisión automática.** GitHub Actions con `npm ci` y `npm run check` en cada PR y en `main`. Dependabot semanal para npm y Actions.

## Fase 1 · Lectura del portal

**F1-01 · Lector del portal.** Leer ARQUITECTURA §1.
`source.ts`: pide la ruta paginada con `X-Requested-With` y `User-Agent` del proyecto, parsea tarjetas, convierte fechas a ISO con `-03:00`, descarta tarjetas sin ID, falla con mensaje claro si cambia el formato. Pruebas con `docs/reference/portal-listado-ejemplo.html` (copiarlo a `test/fixtures/`).

**F1-02 · Base de datos y sincronización.** Leer ARQUITECTURA §4 y §5.
Migración inicial. `sync.ts`: recorre etapas con tope de páginas, hace upsert, registra cambios de estado y fechas, y la primera vez no encola avisos. Pruebas con base en memoria y portal falso.

## Fase 2 · Telegram

**F2-01 · Mensajes y cola de envíos.** Leer PRD §2.1, ARQUITECTURA §5.
`format.ts` (escape, fuente, aviso de independencia, botones), `telegram.ts`, `deliver.ts` (lotes de 25, `retry_after`, baja automática ante 403, hasta 5 intentos). Encolar al canal y a suscriptores según filtros.

**F2-02 · Bot: comandos y filtros.** Leer PRD §2.2.
Webhook validado, todos los comandos, búsqueda de institución con botones, quitar filtros, seguir y dejar de seguir, `/baja` que borra todo, solo chats privados. Pruebas de cada comando.

**F2-03 · Seguimiento de cambios.** Avisar prórrogas y cambios de estado solo a quien sigue el concurso. Enlace profundo `t.me/<bot>?start=seguir_<id>` desde el canal.

**F2-04 · Rutas de administración.** `/admin/sync`, `/admin/deliver`, `/admin/webhook`, `/admin/publicar-abiertos`, con token y `DRY_RUN`.

## Fase 3 · Datos abiertos y web

**F3-01 · API pública.** Leer PRD §2.4. JSON, CSV y estado, con fuente, licencia y CORS. Pruebas.

**F3-02 · Web en GitHub Pages.** Leer PRD §2.3. `web/index.html` sobrio y accesible, buscador, tabla, descargas, enlaces al canal y al bot (configurables en un solo lugar), aviso legal y de privacidad. Workflow de Pages. Que funcione aunque la API todavía no esté publicada (mensaje amable).

**F3-03 · Documentación pública.** README final (qué es, cómo usarlo, cómo funciona, privacidad, licencias, cómo desplegar una copia), `SECURITY.md`, `docs/PRIVACIDAD.md`.

## Fase 4 · Puesta en marcha

**F4-01 · Guía de despliegue y verificación.** Dejar en `docs/PENDIENTES.md` los pasos exactos y en orden para el mantenedor. Probar con `wrangler dev` y `DRY_RUN` contra el portal real si el entorno tiene red; si no, anotarlo.

**F4-02 · [Mantenedor] Telegram.** Crear el bot con BotFather (nombre "Concursos PY", usuario sugerido `@ConcursosPYBot`), el canal público y su grupo de conversación, poner el logo, agregar el bot como administrador del canal.

**F4-03 · [Mantenedor] Cloudflare.** Crear la base D1, cargar los secretos, desplegar, aplicar migraciones, llamar a `/admin/webhook` y `/admin/sync`.

**F4-04 · [Mantenedor] GitHub Pages y lanzamiento.** Activar Pages, poner los enlaces finales, llamar a `/admin/publicar-abiertos` para estrenar el canal.

## Ideas posteriores (sin issue)

Leer el PDF del perfil (salario, requisitos, ciudad) para filtrar mejor; resumen semanal; aviso de cierre próximo de postulación; estadísticas públicas de concursos por institución.
