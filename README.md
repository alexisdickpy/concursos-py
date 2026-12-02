# Concursos PY

Alertas de concursos públicos de Paraguay en Telegram, con datos abiertos.

Concursos PY revisa periódicamente el portal público [Paraguay Concursa](https://paraguayconcursa.mef.gov.py) del Ministerio de Economía y Finanzas y avisa cada vez que se publica un concurso nuevo para ingresar a la función pública. El objetivo es difundir información pública, facilitar la transparencia y ayudar a quienes buscan empleo.

> **Servicio independiente, no oficial.** La información proviene del portal oficial. Ante cualquier diferencia, vale lo publicado en Paraguay Concursa.

## Cómo usarlo

- **Canal de Telegram.** Todos los concursos nuevos en etapa de postulación, apenas se publican. Cada aviso tiene un botón para ver el concurso en el portal oficial y otro para seguirlo en el bot.
- **Bot de Telegram.** Avisos personales. Al empezar se elige con botones qué recibir.

  | Opción | Qué recibe |
  |---|---|
  | Todos los concursos | Cada concurso nuevo (opción por defecto) |
  | Por institución | Solo los concursos de las instituciones marcadas en una lista |
  | Ninguno | Ningún aviso |

  El menú tiene **Mis avisos**, **Concursos que sigo** y **Ayuda**. Desde la ayuda se ve la política de privacidad y se pueden borrar todos los datos. Los textos del bot se cambian en `src/textos.json` con Pages CMS (ver [`docs/CAMBIAR-TEXTOS.md`](docs/CAMBIAR-TEXTOS.md)).

  El botón **Seguir este concurso** avisa las prórrogas y los cambios de estado de ese concurso.
- **Web y datos abiertos.** Listado consultable y descargas en CSV y JSON.

## Enlaces

- Canal: [t.me/ConcursosPY](https://t.me/ConcursosPY)
- Bot: [t.me/ConcursosPYBot](https://t.me/ConcursosPYBot)
- Web: [concursospy.github.io/concursos-py](https://concursospy.github.io/concursos-py/)
- API: [concursos-py.alexis-dick7.workers.dev/api/concursos.json](https://concursos-py.alexis-dick7.workers.dev/api/concursos.json)

## Datos abiertos

| Ruta | Contenido |
|---|---|
| `GET /api/concursos.json` | Concursos, del más nuevo al más viejo, con fuente, licencia y aviso |
| `GET /api/concursos.csv` | Lo mismo en CSV (UTF-8) |
| `GET /api/estado` | Hora de la última lectura y cantidades por etapa |

Parámetros opcionales: `etapa=ps` (en postulación), `ev` (en evaluación) o `fn` (finalizados), y `limite` (de 1 a 2000, por defecto 500). CORS abierto y caché de 5 minutos.

Campos: `id`, `cargo`, `tipo`, `institucion`, `vacancias`, `estado`, `etiqueta`, `etapa`, `inicio_postulacion`, `fin_postulacion` (ISO 8601, hora de Paraguay), `url` (ficha oficial) y `visto_por_primera_vez`.

## Cómo funciona

```
Paraguay Concursa ──(cada 30 min)──> Worker de Cloudflare ──> D1 (SQLite)
                                          │
                                          ├──> cola de envíos ──(cada minuto)──> Telegram (canal y bot)
                                          └──> API pública ──> web en GitHub Pages
```

- El Worker lee la misma ruta paginada que usa el portal para su listado, identificándose con un `User-Agent` propio y sin saltear ninguna protección. Lee como máximo 16 páginas por pasada.
- La primera lectura guarda lo existente sin avisar. Después, cada concurso nuevo en postulación se avisa al canal y a quienes correspondan según su elección.
- Los mensajes salen por una cola que respeta los límites de Telegram.
- Todo corre en planes gratuitos: Cloudflare Workers, D1 y Cron Triggers, GitHub Pages y la Bot API de Telegram.

Más detalle en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) y [`docs/PRD.md`](docs/PRD.md).

## Privacidad

El bot guarda solo el identificador de chat de Telegram, las instituciones elegidas y los concursos seguidos. No guarda nombres, números ni mensajes, y no los registra en los logs. Con `/baja` se borra todo al instante; si alguien bloquea el bot, también. La web no usa cookies ni rastreadores. Ver [`docs/PRIVACIDAD.md`](docs/PRIVACIDAD.md).

## Desarrollo

Requisitos: Node.js 22 (ver `.nvmrc`).

```bash
npm ci
npm run check   # tipos y pruebas, sin red
npm run dev     # Worker local; los crons se prueban en /__scheduled
```

Para desarrollo local, copiá `.dev.vars.example` como `.dev.vars` y dejá `DRY_RUN=true`, que no envía mensajes.

## Desplegar una copia

Hace falta una cuenta de Cloudflare (plan gratuito) y un bot de Telegram creado con @BotFather.

1. `npx wrangler login`
2. `npx wrangler d1 create concursos-py` y copiar el `database_id` en `wrangler.jsonc`.
3. En `wrangler.jsonc`, poner el usuario del canal en `TELEGRAM_CHANNEL` (por ejemplo `@MiCanal`). El bot tiene que ser administrador del canal.
4. Cargar los secretos con `npx wrangler secret put` para `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` y `ADMIN_TOKEN` (los dos últimos, textos largos al azar).
5. `npm run db:migrate:remote` y `npm run deploy`.
6. Registrar el webhook y hacer la primera lectura:
   ```bash
   curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" https://<worker>/admin/webhook
   ```
   ```bash
   curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" https://<worker>/admin/sync
   ```
7. Opcional: `POST /admin/publicar-abiertos` publica en el canal los concursos abiertos (una sola vez).
8. Para la web, activar GitHub Pages con origen "GitHub Actions" y completar `web/config.js`. Textos y logo (opcional) en `web/contenido.json`, editables con Pages CMS (`docs/CAMBIAR-WEB.md`).

La guía paso a paso del despliegue de este proyecto está en [`docs/PENDIENTES.md`](docs/PENDIENTES.md).

## Estado

Ver [`docs/STATUS.md`](docs/STATUS.md).

## Seguridad

Para reportar una vulnerabilidad, ver [`SECURITY.md`](SECURITY.md).

## Licencias

- Código: [MIT](LICENSE).
- Datos: son información pública del Ministerio de Economía y Finanzas, publicada en Paraguay Concursa. La recopilación y el formato de este proyecto se ofrecen bajo [CC BY 4.0](LICENSE-DATOS.md), citando esa fuente.
- El nombre Paraguay Concursa pertenece a sus titulares y se usa solo para identificar la fuente.
