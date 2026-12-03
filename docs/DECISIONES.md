# Decisiones

Prevalecen sobre el resto de los documentos. Las nuevas van arriba.

## 01/12/2026 · Desarrollo autónomo

| # | Tema | Decisión | Motivo |
|---|---|---|---|
| D37 | Dirección de la web | La web se publica en `https://concursospy.alexisdick.com/`, subdominio del mantenedor, con DNS en Cloudflare (registro CNAME a `alexisdickpy.github.io`, sin proxy) y dominio verificado en GitHub. La dirección `alexisdickpy.github.io/concursospy` redirige sola | Decisión del mantenedor: dirección propia sin costo extra |
| D36 | Repositorio | El repositorio vuelve a la cuenta personal del mantenedor y se llama `alexisdickpy/concursospy`. La web queda en `https://alexisdickpy.github.io/concursospy/`. El Worker y la base D1 conservan el nombre `concursos-py`. Reemplaza a D28 | Decisión del mantenedor: proyecto asociado a su cuenta, con dirección corta |
| D35 | Licencia de los datos | Se aclara que los concursos son información pública del MEF y que CC BY 4.0 cubre la recopilación y el formato de este proyecto | Precisión: el proyecto no es dueño de la información pública |
| D34 | Encuadramiento | Los concursos que el portal publica con el nombre "ENCUADRAMIENTO" se avisan igual que el resto, sin aclaración extra | Decisión del mantenedor (02/12/2026) |
| D33 | Formato de los avisos | Cada dato con su etiqueta y dos puntos (Institución, Tipo, Vacancias, Inicio y Cierre de postulación, Estado, ID), en bloques separados por líneas en blanco. El código del concurso se separa del cargo. Las etiquetas se editan en Pages CMS | Pedido del mantenedor: avisos más ordenados. Excepción pedida a la regla de evitar dos puntos |
| D32 | Logo | Por ahora sin logo: la web muestra solo el nombre. Si más adelante se suma uno, se sube desde Pages CMS. Reemplaza a D6 | Decisión del mantenedor (02/12/2026) |
| D31 | Textos del bot en Pages CMS | Los textos del bot pasan de `src/textos.ts` a `src/textos.json`, editables con Pages CMS. Antes de cada publicación, `wrangler` corre `scripts/validar-textos.mjs` y, si hay un texto vacío, una etiqueta sin cerrar o un campo de más o de menos, no publica. Completa a D26 | Pedido del mantenedor: editar todo el bot sin código. Pages CMS guarda directo en `main`, sin pasar por la revisión de GitHub |
| D30 | Listado por páginas | La web muestra 20 concursos por página, con botones Anterior, números y Siguiente. Buscar o cambiar la etapa vuelve a la página 1. La cantidad se cambia en `web/contenido.json` | Pedido del mantenedor: la lista larga cansa |
| D29 | Edición de la web | Textos y logo de la web en `web/contenido.json`, editables con Pages CMS (`.pages.yml`, guía en `docs/CAMBIAR-WEB.md`). Los enlaces se escriben `[texto](https://...)` y se arman sin interpretar HTML. Reemplaza a D20 | Pedido del mantenedor: editar la web sin código |
| D28 | Repositorio | El repositorio pasa de `alexisdickpy/concursos-py` a la organización `concursospy/concursos-py`. La web queda en `https://concursospy.github.io/concursos-py/` y el `User-Agent` cita la nueva dirección | Pedido del mantenedor: el proyecto tiene cuenta propia |
| D27 | Aviso de independencia | Los avisos de concursos citan la fuente pero ya no dicen "Servicio independiente, no oficial". La aclaración queda en la ayuda del bot, la web, la API y el README | Pedido del mantenedor: avisos más limpios |
| D26 | Textos y ayuda | Todos los textos del bot en `src/textos.ts`, editables desde GitHub (guía en `docs/CAMBIAR-TEXTOS.md`). Menú "Mis avisos", "Concursos que sigo" y "Ayuda". La ayuda es corta, con botones "Privacidad" y "Borrar mis datos", y borrar pide confirmación | Pedido del mantenedor: menú simple y textos fáciles de cambiar |
| D25 | Opción por defecto | "Todos los concursos" queda marcado por defecto. Elegir "Por institución" sin marcar ninguna sigue recibiendo todos | Pedido del mantenedor: que nadie quede sin avisos por error |
| D24 | Menú del bot | Solo `/avisos`, `/siguiendo` y `/ayuda` en el menú. `/instituciones`, `/privacidad` y `/baja` siguen funcionando y se explican en `/ayuda` | Pedido del mantenedor: menos opciones |
| D23 | Opciones de avisos | Tres opciones con botones: todos, por institución (lista paginada de a 10, varias, hasta 30) o ninguno (sin ningún aviso, igual que pausar). Se quita el filtro por palabra. La bienvenida enlaza al portal y no repite el aviso de independencia. Reemplaza en parte a D3 y D17 | Pedido del mantenedor (02/12/2026) |
| D22 | Despliegue | Cloudflare Workers Builds conectado al repositorio aplica migraciones y despliega en cada cambio de `main` | El mantenedor no usa la terminal |
| D21 | Administración | Flujo `Administrar` de GitHub Actions llama a las rutas `/admin/*` con el secreto `ADMIN_TOKEN` y la variable `WORKER_URL` | Acciones con un botón, sin terminal. El ID de la base D1 puede ir en `wrangler.jsonc`: no da acceso sin credenciales de la cuenta |
| D20 | Logo en la web | La web muestra `web/logo.png` si existe; si no, solo el nombre. El agente no descarga el logo del portal | El mantenedor decide qué archivo subir (D6) |
| D19 | CSV | UTF-8 con BOM, separador coma, fin de línea CRLF; los textos que empiezan con `=`, `+`, `-` o `@` llevan un apóstrofo delante. Fuente y licencia van en la cabecera `Link` y en la web | Que se abra bien en planillas y no ejecute fórmulas |
| D18 | Lanzamiento | `/admin/publicar-abiertos` se puede usar una vez; para repetir hace falta `?forzar=1`. `/admin/webhook` también carga la descripción del bot | Evitar publicar dos veces lo mismo en el canal por error |
| D17 | Límites del bot | Hasta 15 filtros y 50 concursos seguidos por persona. Palabras de 2 a 40 caracteres. `/todos` borra los filtros | Mantener la base chica y el uso simple |
| D16 | Botones de institución | El botón lleva una clave corta (hash del nombre normalizado) porque Telegram limita los datos a 64 bytes | Los nombres de instituciones son largos |
| D15 | Ritmo de envíos | Por minuto, hasta 25 mensajes, como máximo 15 al canal y 5 por chat privado | Telegram admite unos 20 mensajes por minuto en un canal y castiga ráfagas a un mismo chat |
| D14 | Modo de prueba | Con `DRY_RUN=true` el bot no envía nada y la cola no se toca (solo se registra cuántos mensajes saldrían) | Probar sin perder mensajes reales |
| D13 | Lecturas incompletas | Si una lectura trae un concurso sin fechas o sin estado, se conserva el dato anterior y no se avisa un cambio | Evitar avisos falsos por fallas momentáneas del portal |
| D12 | Pruebas de D1 | Las pruebas usan una D1 mínima sobre `node:sqlite` en memoria (`test/helpers/d1.ts`) con las migraciones reales | Rápidas, sin red y sin binarios extra |
| D11 | Esquema | `concursos` suma `etiqueta` (por ejemplo "Ad-Referéndum"); `filtros` suma `id` y `etiqueta` (el texto original para mostrar) | Mostrar los datos tal como los publica el portal y poder quitar filtros con un botón |
| D10 | Ramas | Cada issue en `issue-<n>-<slug>`, PR con squash merge integrado por el agente al quedar en verde | Pedido del mantenedor (modo autónomo) |

## 01/12/2026 · Arranque

| # | Tema | Decisión | Motivo |
|---|---|---|---|
| D1 | Nombre | Concursos PY. Repositorio `concursos-py`. Bot sugerido `@ConcursosPYBot` (a confirmar disponibilidad) | Directo y con referencia a Paraguay |
| D2 | Canales | Canal público con todos los concursos, grupo de conversación vinculado y bot con avisos personales | Aprovechar Telegram al máximo |
| D3 | Perfil | Por defecto el bot envía todo. Filtros opcionales por palabra o institución (con búsqueda, sin listas largas) y seguimiento por concurso | Simple para la mayoría, útil para quien quiere filtrar |
| D4 | Plataforma | Cloudflare Workers + D1 + Cron (plan gratuito). Web en GitHub Pages | Costo cero y bot que responde al instante |
| D5 | Licencias | Código MIT; datos CC BY 4.0 citando a Paraguay Concursa (MEF) | Estándar de datos abiertos |
| D6 | Logo | Se usa el logo de Paraguay Concursa, siempre con "Servicio independiente, no oficial" y enlace a la fuente | Decisión del mantenedor, por la función social del proyecto |
| D7 | Autoría | Sin firma por ahora | Decisión del mantenedor |
| D8 | Fuente | Ruta paginada JSON del portal, cada 30 minutos, con `User-Agent` del proyecto | Es la misma que usa el portal; no hay API documentada ni `robots.txt` |
| D9 | Trabajo | Agentes en la nube en modo autónomo; solo se detienen en pasos con cuentas o secretos | Pedido del mantenedor |
