# Arquitectura

## 1. Fuente de datos (relevada el 01/12/2026)

Portal: `https://paraguayconcursa.mef.gov.py` (Django, detrás de Cloudflare). No publica `robots.txt` (responde 404) ni API documentada. El propio portal pagina su listado con esta ruta, que devuelve JSON:

```
GET /publicaciones/filtrar-publicaciones/{etapa}?page={n}
Cabecera: X-Requested-With: XMLHttpRequest
Etapas: ps = en postulación, ev = en evaluación, fn = finalizados

Respuesta: { "html": "...", "total_count": 23, "has_next": true, "next_page": 2, "modo": "lista" }
```

- 4 concursos por página, del más nuevo al más viejo.
- `html` trae un `<article class="concurso-card">` por concurso. Ejemplo real en `docs/reference/portal-listado-ejemplo.html` (las dos primeras tarjetas son reales; la tercera, sin ID, sirve para probar que se descarta).
- Campos por tarjeta:

| Campo | Dónde está |
|---|---|
| ID | `span.concurso-id` ("ID 13567") |
| Cargo | `h3.concurso-titulo` |
| Tipo | `span.pill-tipo` |
| Institución | `span.info-label` "Institución:" seguido de `span.info-value` |
| Vacancias | `span.info-label` "Vacancias:" seguido de `span.info-value` |
| Estado | texto dentro de `span.pill-estado` (tiene un `span` vacío adentro) |
| Inicio y fin de postulación | texto "Inicio de Postulación: dd/mm/aaaa hh:mm" y "Fin de Postulación: ..." (hora de Paraguay) |
| Enlace | `a[href^="/publicaciones/info"]` ("Ver proceso"), por ejemplo `/publicaciones/info13567/4850/` |

- Etiqueta opcional `span.badge-new` (por ejemplo "Ad-Referéndum").
- La ficha `/publicaciones/info{ID}/{n}/` tiene convocatoria, fechas de publicación, postulación y prórrogas, y documentos. No hace falta para la v1.
- Si el portal cambia el formato, el lector debe fallar con un error claro (y no avisar datos vacíos).

## 2. Stack

- **Cloudflare Workers** en TypeScript estricto. Sin frameworks. Configuración en `wrangler.jsonc`.
- **D1** (SQLite) para concursos, suscriptores, filtros, seguimientos, cola de envíos y metadatos. Migraciones en `migrations/`.
- **Cron Triggers**: `*/30 * * * *` lee el portal; `* * * * *` despacha la cola de mensajes.
- **Telegram Bot API** por webhook (`POST /telegram/webhook`, validado con la cabecera `X-Telegram-Bot-Api-Secret-Token`).
- **GitHub Pages** para la web estática (`web/`), publicada con GitHub Actions.
- **Vitest** para pruebas. Para D1 en pruebas, usar `@cloudflare/vitest-pool-workers` o una base SQLite en memoria; las pruebas no deben depender de red.
- Parseo del HTML con expresiones acotadas o con un parser liviano compatible con Workers. Ojo con el límite de CPU (§5).

## 3. Componentes

```
src/
  index.ts      fetch (webhook, API, admin) y scheduled (crons)
  source.ts     lectura y parseo del portal
  sync.ts       compara con D1, guarda, detecta nuevos y cambios, encola avisos
  deliver.ts    despacha la cola respetando límites y reintentos
  bot.ts        comandos y botones del bot
  match.ts      filtro por institución (sin tildes ni mayúsculas)
  format.ts     textos y botones de los mensajes (HTML de Telegram, siempre escapado)
  api.ts        datos abiertos JSON y CSV
  telegram.ts   cliente mínimo de la Bot API
migrations/     esquema D1
web/            sitio de GitHub Pages
test/           pruebas
```

## 4. Modelo de datos (D1)

- `concursos(id PK, titulo, tipo, institucion, vacancias, estado, stage, inicio_postulacion, fin_postulacion, url, first_seen_at, updated_at)`
- `cambios(id, concurso_id, campo, antes, despues, created_at)` para estado y fechas de postulación.
- `suscriptores(chat_id PK, modo 'todos'|'filtros', pausado, created_at)`. "Ninguno" es `pausado = 1`; "Por institución" es `modo = 'filtros'`.
- `filtros(id, chat_id, tipo 'institucion', valor normalizado, etiqueta)` con máximo 30 por persona. (El tipo 'palabra' se dejó de usar, ver D23.)
- `seguimientos(chat_id, concurso_id)`
- `envios(id, chat_id, texto, concurso_id, botones JSON, intentos, created_at)`: cola.
- `meta(clave, valor)`: `inicializado`, `ultima_sincronizacion`, `bot_username`.

## 5. Límites del plan gratuito y cómo se respetan

- Workers gratis: 50 subpedidos y 10 ms de CPU por ejecución, 100.000 pedidos por día, hasta 5 crons. Por eso la lectura toma como máximo 10 páginas de `ps` y 3 de `ev` y `fn` por pasada, y los envíos salen por una **cola** de a 25 mensajes por minuto (el canal llega a todos con un solo mensaje, así que la cola solo pesa para avisos personales).
- D1 gratis: agrupar escrituras con `batch` y leer con `WHERE id IN (...)`.
- Telegram: respetar `retry_after`; ante 403 (bot bloqueado) borrar al suscriptor.
- Medir el CPU real en `wrangler dev` y en los logs. Si se pasa, reducir páginas por pasada o alternar etapas entre ejecuciones. Registrar la decisión.

## 6. Seguridad y privacidad

- Secretos: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `ADMIN_TOKEN` (con `wrangler secret put`). `.dev.vars.example` sin valores reales.
- Rutas `/admin/*` solo por POST con `Authorization: Bearer <ADMIN_TOKEN>`, comparación en tiempo constante: `/admin/sync`, `/admin/deliver`, `/admin/webhook` (registra webhook, comandos y guarda el usuario del bot), `/admin/publicar-abiertos` (encola al canal los concursos abiertos, para el lanzamiento).
- Variable `DRY_RUN=true` para probar sin enviar mensajes.
- Logs sin `chat_id` ni contenido de mensajes.
- Mensajes con `parse_mode: HTML` y todo texto del portal escapado.
