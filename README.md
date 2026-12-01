# Concursos PY

Alertas de concursos públicos de Paraguay en Telegram, con datos abiertos.

Concursos PY revisa periódicamente el portal público [Paraguay Concursa](https://paraguayconcursa.mef.gov.py) del Ministerio de Economía y Finanzas y avisa cada vez que se publica un concurso nuevo para ingresar a la función pública. El objetivo es difundir información pública, facilitar la transparencia y ayudar a quienes buscan empleo.

> **Servicio independiente, no oficial.** La información proviene del portal oficial. Ante cualquier diferencia, vale lo publicado en Paraguay Concursa.

## Cómo usarlo

- **Canal de Telegram**: todos los concursos nuevos, apenas se publican.
- **Bot de Telegram**: avisos personales, con filtros opcionales por palabra o institución, y seguimiento de prórrogas y cambios de estado de cada concurso.
- **Web y datos abiertos**: listado consultable y descarga en CSV y JSON.

Los enlaces se publican aquí cuando el servicio esté en línea.

## Estado

En desarrollo. Ver [`docs/STATUS.md`](docs/STATUS.md).

## Datos y privacidad

- Fuente: portal público Paraguay Concursa. Se consulta con moderación (cada 30 minutos) e identificándose.
- El bot guarda solo el identificador de chat de Telegram, los filtros elegidos y los concursos seguidos. Nada más. Con `/baja` se borra todo.

## Licencias

- Código: MIT.
- Datos publicados por este proyecto: CC BY 4.0, citando como fuente a Paraguay Concursa (Ministerio de Economía y Finanzas).
- El nombre y el logo de Paraguay Concursa pertenecen a sus titulares y se usan solo para identificar la fuente.
