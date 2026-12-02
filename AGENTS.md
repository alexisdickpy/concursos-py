# AGENTS.md · Instrucciones para agentes de IA

Vale para Claude Code en la nube, Codex, Copilot o cualquier otro agente. Es la única fuente de reglas del repositorio. La continuidad entre sesiones y entre agentes vive en GitHub (issues, PRs, `docs/STATUS.md`, `docs/DECISIONES.md`), nunca en la memoria de una conversación.

## Qué es

Concursos PY: un servicio que lee el portal público Paraguay Concursa (Ministerio de Economía y Finanzas) y avisa en Telegram cada concurso público nuevo, con un canal, un bot con filtros opcionales y datos abiertos. Ver `docs/PRD.md`. Dueño y decisor: el mantenedor del repo (Alexis).

## Este repositorio es público

Escribí todo como si lo leyera cualquier persona, un periodista o un funcionario del Estado.

- Nunca subas secretos, tokens, IDs de cuentas, correos o teléfonos personales, ni datos de suscriptores. Los secretos van solo en `wrangler secret` y en `.dev.vars` (ignorado).
- Nada de notas internas, estrategia privada, insultos ni opiniones políticas. Tono sobrio e institucional.
- Código de nivel profesional: tipado estricto, funciones chicas, nombres claros, pruebas que cubran la lógica, manejo de errores explícito, sin código muerto ni comentarios obvios.
- Commits en español con formato `tipo(área): descripción`.
- Ser respetuosos con la fuente: consultas moderadas, `User-Agent` que identifique al proyecto con la URL del repo, sin saltear ninguna protección del portal.

## Cómo empezar cada sesión

1. Leé `AGENTS.md` y `docs/STATUS.md`.
2. `git fetch --all --prune`, revisá ramas y PRs abiertos. Si una issue tiene rama o PR, continuá ahí.
3. Tomá la issue que indique `docs/STATUS.md` y leé solo las secciones de docs que esa issue cite.

## Modo autónomo (regla principal de este proyecto)

El agente trabaja solo, sin esperar aprobaciones, hasta dejar terminado todo lo que no necesite una cuenta o una decisión del mantenedor. Puede trabajar de noche y varias sesiones seguidas.

- Toma las issues en el orden de `docs/ROADMAP.md`, una por rama (`issue-<n>-<slug>`), con `npm run check` en verde.
- Abre el PR con `Closes #<n>`, espera la revisión automática de GitHub en verde e **integra él mismo** (squash merge). Vuelve a `main` y sigue.
- Dudas menores: elige lo más razonable según el PRD, lo anota en `docs/DECISIONES.md` y sigue.
- Se detiene solo si hace falta pagar algo, crear o usar una cuenta (Telegram, Cloudflare, GitHub Pages), cargar secretos o publicar en producción. Esas tareas están marcadas **[Mantenedor]** en el roadmap: el agente deja todo preparado y las anota en `docs/PENDIENTES.md` con pasos simples.
- Antes de cortar una sesión, aunque quede a medias: commit, push y una línea en `docs/STATUS.md` con qué falta y en qué rama.
- Al terminar todo lo autónomo, deja en `docs/PENDIENTES.md` la lista final, ordenada, de lo que falta del mantenedor, y lo resume en el chat en castellano simple.

## Cómo hablarle al mantenedor

No programa. Castellano simple, frases cortas, sin jerga. Cuando tenga que hacer algo en un panel, guialo paso a paso, uno por acción, y esperá su confirmación. Respuestas cortas.

## Principios técnicos

- Costo cero: Cloudflare Workers, D1 y Cron Triggers en el plan gratuito; GitHub Pages para la web; Telegram Bot API.
- Respetar los límites del plan gratuito (ver `docs/ARQUITECTURA.md` §Límites).
- Datos personales mínimos: solo el `chat_id` de Telegram, filtros y seguimientos. `/baja` borra todo. Nunca registrar `chat_id` ni mensajes en los logs.
- Todo texto visible en español de Paraguay, claro y con voseo. Sin guiones largos ni dos puntos innecesarios.
- Cada aviso cita la fuente oficial. La aclaración de servicio independiente va en la ayuda del bot, la web y la API (D27).

## Comandos (los crea la issue F0-01)

```bash
npm ci
npm run check        # tipos + pruebas
npm run dev          # Worker local con crons de prueba
```

## Documentos

| Documento | Para qué |
|---|---|
| `docs/STATUS.md` | Estado, última tarea, siguiente issue |
| `docs/PRD.md` | Qué se construye y por qué |
| `docs/ARQUITECTURA.md` | Fuente de datos, stack, modelo de datos, límites, seguridad |
| `docs/ROADMAP.md` | Issues en orden, con criterios de aceptación |
| `docs/DECISIONES.md` | Decisiones tomadas. Prevalece sobre el resto |
| `docs/PENDIENTES.md` | Pasos que solo puede hacer el mantenedor |
| `docs/PROMPTS.md` | Prompts para arrancar o retomar |
| `docs/reference/` | Ejemplo real de la respuesta del portal (para las pruebas) |
