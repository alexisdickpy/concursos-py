# PRD · Concursos PY

Versión 1 · 01/12/2026

## 1. Propósito

Difundir los concursos públicos de ingreso a la función pública de Paraguay apenas se publican, para que más personas se enteren a tiempo de postular. Contribuye a la transparencia y al acceso a la información pública, y ayuda a quienes buscan empleo.

Fuente única: el portal público **Paraguay Concursa**, a cargo del **Ministerio de Economía y Finanzas, Viceministerio de Capital Humano y Gestión Organizacional** (desde la Ley N.º 7445/2025, que reemplazó el esquema de la Secretaría de la Función Pública). Dirección actual: https://paraguayconcursa.mef.gov.py. El portal anterior (paraguayconcursa.gov.py/sicca) remite a este.

## 2. Productos

### 2.1 Canal de Telegram (público)
- Publica cada concurso nuevo en etapa de postulación, del más viejo al más nuevo.
- Cada mensaje lleva, con etiquetas y en bloques: cargo, código, institución, tipo de concurso, vacancias, inicio y cierre de postulación, estado, ID y fuente (ver D27 y D33).
- Botones "Ver en Paraguay Concursa" y "Seguir en el bot" (enlace profundo al bot que activa el seguimiento de ese concurso).
- El canal tiene un grupo de conversación vinculado (función nativa de Telegram) para comentar cada aviso. El bot no modera ni responde en grupos.

### 2.2 Bot de Telegram (avisos personales)
- `/start`: suscribe, enlaza a Paraguay Concursa y ofrece tres botones. **Por defecto la persona recibe todos los concursos nuevos.**
  - **Todos los concursos.**
  - **Por institución**: lista de instituciones con botones, en orden alfabético y de a 10 por página. Se marcan y desmarcan varias (hasta 30). Recibe solo los concursos de las marcadas; si no marca ninguna, sigue recibiendo todos.
  - **Ninguno**: no recibe ningún aviso, tampoco de los concursos que sigue.
- "Seguir este concurso" (botón en cada aviso): avisa prórrogas (cambio de fechas) y cambios de estado de ese concurso. `/siguiendo` lista y permite dejar de seguir.
- Menú corto: **Mis avisos**, **Concursos que sigo** y **Ayuda**. La ayuda es breve y tiene botones **Privacidad** y **Borrar mis datos** (pide confirmación y borra todo). Los textos están en `src/textos.json`, editables con Pages CMS.
- Solo responde en chats privados. En grupos y canales no lee mensajes.
- Si alguien bloquea el bot, se lo da de baja automáticamente.

### 2.3 Web y datos abiertos (GitHub Pages)
- Una sola página, sobria, sin texto de relleno: buscador y tabla de concursos (cargo, institución, cierre de postulación, estado, enlace oficial), botones al canal y al bot, enlaces de descarga CSV y JSON, aviso de independencia y licencia de los datos.
- Lee los datos de la API pública del Worker (§2.4). Funciona en el celular.
- Sin logo por ahora: el nombre "Concursos PY" con la aclaración "Servicio independiente, no oficial" (D32). Textos editables con Pages CMS (D29). Listado por páginas (D30).

### 2.4 API pública de datos abiertos (Worker)
- `GET /api/concursos.json` y `GET /api/concursos.csv`, con filtro opcional `?etapa=ps|ev|fn` y `?limite=`. Incluyen fuente, licencia de la recopilación (CC BY 4.0 citando la fuente) y aviso.
- `GET /api/estado`: hora de la última lectura y cantidad de concursos.
- CORS abierto, caché de 5 minutos.

## 3. Fuera de alcance (v1)

- Leer el PDF del perfil de cada cargo (salario, requisitos). Queda como mejora futura.
- WhatsApp, correo u otras redes.
- Cuentas de usuario en la web.

## 4. Requisitos no funcionales

- Costo cero (planes gratuitos).
- Consulta al portal cada 30 minutos como máximo, con `User-Agent` identificable.
- Avisos en menos de 1 hora desde la publicación en el portal.
- La primera lectura guarda los concursos existentes sin avisar (no inundar el canal). El lanzamiento del canal se hace con una acción explícita del mantenedor.
- Datos personales mínimos y política de privacidad visible (`/privacidad` y en la web).
- Código, pruebas y documentación de nivel profesional, aptos para un repositorio público.
