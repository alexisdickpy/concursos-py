# Estado

> Traspaso entre sesiones y agentes. Corto. Al cerrar cada issue: actualizar "Estado actual" y "Siguiente", y sumar una línea al registro (lo más nuevo arriba).

## Estado actual

- F0-01 y F0-02 listas: base del proyecto y revisión automática (GitHub Actions y Dependabot).
- F1-01 y F1-02 listas: lector del portal (`src/source.ts`), esquema D1 (`migrations/`) y sincronización (`src/sync.ts`) cada 30 minutos.
- F2-01 lista: textos (`src/format.ts`), filtros (`src/match.ts`), cliente de Telegram, cola (`src/avisos.ts`, `src/deliver.ts`) y cron de despacho cada minuto.
- F2-02 lista: bot (`src/bot.ts`) con todos los comandos, filtros, seguimientos y webhook validado en `POST /telegram/webhook`.
- F2-03 lista: prórrogas y cambios de estado se avisan solo a quien sigue el concurso; enlace profundo `t.me/<bot>?start=seguir_<id>`.
- F2-04 lista: rutas `/admin/sync`, `/admin/deliver`, `/admin/webhook` y `/admin/publicar-abiertos` (`src/admin.ts`), con token y `DRY_RUN`.
- F3-01 lista: API pública `/api/concursos.json`, `/api/concursos.csv` y `/api/estado` (`src/api.ts`).
- F3-02 lista: web en `web/` (enlaces en `web/config.js`) y workflow `pages.yml`, que publica solo cuando Pages esté activo.
- F3-03 lista: README final, `SECURITY.md` y `docs/PRIVACIDAD.md`.
- F4-01 lista: guía en `docs/PENDIENTES.md`, flujo `Administrar` en Actions y prueba local con `wrangler dev` y `DRY_RUN`. Corregido `src/index.ts`, que exportaba constantes que Cloudflare rechaza.
- Servicio en línea. #13, #14 y #15 hechos por el mantenedor: Worker y base en Cloudflare, web en GitHub Pages y canal estrenado.

## Siguiente

Nada pendiente. Mejoras nuevas, solo a pedido del mantenedor.

## Issues

| Código | Issue | Etiquetas |
|---|---|---|
| F0-01 · Proyecto y herramientas | #1 | fase-0 |
| F0-02 · Revisión automática | #2 | fase-0 |
| F1-01 · Lector del portal | #3 | fase-1 |
| F1-02 · Base de datos y sincronización | #4 | fase-1 |
| F2-01 · Mensajes y cola de envíos | #5 | fase-2 |
| F2-02 · Bot: comandos y filtros | #6 | fase-2 |
| F2-03 · Seguimiento de cambios | #7 | fase-2 |
| F2-04 · Rutas de administración | #8 | fase-2 |
| F3-01 · API pública | #9 | fase-3 |
| F3-02 · Web en GitHub Pages | #10 | fase-3 |
| F3-03 · Documentación pública | #11 | fase-3 |
| F4-01 · Guía de despliegue y verificación | #12 | fase-4 |
| F4-02 · Telegram | #13 | fase-4, mantenedor |
| F4-03 · Cloudflare | #14 | fase-4, mantenedor |
| F4-04 · GitHub Pages y lanzamiento | #15 | fase-4, mantenedor |

## Pendientes detectados

- El entorno de los agentes en la nube no tiene salida al portal (el proxy lo bloquea). La primera lectura real se verifica en el paso 2.9 de `docs/PENDIENTES.md`. Falta medir el CPU real en los logs de Cloudflare (ARQUITECTURA §5).

## Registro

- 03/12/2026 · Web en `concursospy.alexisdick.com` (D37). Después del cambio, correr Administrar → webhook para actualizar la descripción del bot.
- 03/12/2026 · Enlace a la web en la bienvenida, la ayuda y la descripción del bot.
- 03/12/2026 · Mudanza terminada: Cloudflare, Pages CMS y Administrar funcionan desde `alexisdickpy/concursospy`. Ramas viejas borradas y borrado automático de ramas activo. Nada pendiente.
- 03/12/2026 · Cloudflare reconectado a `alexisdickpy/concursospy`.
- 03/12/2026 · Repositorio en `alexisdickpy/concursospy` (D36). Enlaces actualizados. Falta: reconectar Cloudflare y Pages CMS y borrar las ramas viejas.
- 02/12/2026 · Revisión de la imagen pública: documentos al día, licencia de los datos aclarada (D35), Encuadramiento sin cambios (D34) y ramas viejas borradas.
- 02/12/2026 · Avisos con etiquetas y bloques (D33).
- 02/12/2026 · Lanzamiento: canal estrenado con los concursos abiertos y enlaces en el README.
- 02/12/2026 · Sin logo por ahora (D32). Falta: estrenar el canal y compartir los enlaces.
- 02/12/2026 · Textos del bot editables con Pages CMS, con revisión antes de publicar (D31).
- 02/12/2026 · Web editable con Pages CMS (D29) y listado por páginas de 20 (D30). Falta: estrenar el canal y decidir el logo (se sube desde Pages CMS).
- 02/12/2026 · Repositorio mudado a `concursospy/concursos-py` (D28). Enlaces actualizados en el código, la web y los docs. Falta: estrenar el canal y decidir el logo.
- 02/12/2026 · Textos del bot en `src/textos.ts` y menú simple (D26). Dirección del Worker cargada en `web/config.js`. Falta: activar GitHub Pages, publicar la web, estrenar el canal y decidir el logo.
- 02/12/2026 · Bot simplificado: todos, por institución (lista con botones) o ninguno; sin filtro por palabra; menú de 3 comandos (D23, D24). En producción: Worker, base D1, secretos y webhook listos; primera lectura real con 46 concursos.
- 02/12/2026 · Telegram creado por el mantenedor: bot `@ConcursosPYBot` y canal `@ConcursosPY`, cargados en `wrangler.jsonc` y `web/config.js`. Base D1 creada y su ID cargado en `wrangler.jsonc`.
- 01/12/2026 · F4-01 (#12): guía de despliegue, flujo Administrar y prueba local.
- 01/12/2026 · F3-03 (#11): documentación pública.
- 01/12/2026 · F3-02 (#10): web sobria y accesible con buscador, tabla, descargas y aviso legal.
- 01/12/2026 · F3-01 (#9): API de datos abiertos con CORS, caché de 5 minutos, fuente y licencia.
- 01/12/2026 · F2-04 (#8): rutas de administración con token en tiempo constante.
- 01/12/2026 · F2-03 (#7): avisos de cambios a seguidores y enlace profundo desde el canal.
- 01/12/2026 · F2-02 (#6): bot con comandos, búsqueda de institución con botones, seguimientos y `/baja`.
- 01/12/2026 · F2-01 (#5): mensajes, cola de envíos con lotes de 25, `retry_after`, baja ante 403 y 5 intentos.
- 01/12/2026 · F1-02 (#4): migración inicial y sincronización con pruebas sobre D1 en memoria.
- 01/12/2026 · F1-01 (#3): lector y parser del portal con pruebas sobre el ejemplo real.
- 01/12/2026 · F0-02 (#2): revisión automática con `npm run check` y Dependabot semanal.
- 01/12/2026 · F0-01 (#1): base del proyecto.
- 01/12/2026 · Issues #1 a #15 creadas desde `docs/ROADMAP.md`.
- 01/12/2026 · Documentación inicial (PRD, arquitectura con el relevamiento del portal, roadmap, decisiones).
