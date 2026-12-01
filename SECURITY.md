# Seguridad

## Cómo reportar una vulnerabilidad

Si encontrás un problema de seguridad, no abras una issue pública. Usá el reporte privado de GitHub en la pestaña **Security** del repositorio, opción **Report a vulnerability**.

Incluí una descripción del problema, los pasos para reproducirlo y su posible impacto. Vamos a responder lo antes posible.

## Alcance

- El Worker (`src/`), sus rutas públicas (`/api/*`), el webhook del bot y las rutas de administración.
- La web publicada en GitHub Pages (`web/`).

Quedan fuera los servicios de terceros (Paraguay Concursa, Telegram, Cloudflare y GitHub). Si el problema es de alguno de ellos, reportalo directamente a quien corresponda.

## Medidas actuales

- Secretos solo en `wrangler secret`, nunca en el repositorio.
- Webhook validado con la cabecera secreta de Telegram y rutas de administración con token, ambos comparados en tiempo constante.
- Todo texto del portal o de las personas se escapa antes de mostrarse.
- Logs sin identificadores de chat ni contenido de mensajes.
