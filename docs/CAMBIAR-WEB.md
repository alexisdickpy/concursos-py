# Cómo cambiar los textos y el logo de la web

Los textos de la web y el logo están en [`web/contenido.json`](../web/contenido.json). Se editan con [Pages CMS](https://pagescms.org), un formulario simple sin tocar código. La lista de concursos no se edita: sale sola del portal.

## Primera vez

1. Entrá a https://app.pagescms.org y tocá **Sign in with GitHub**.
2. Autorizá el acceso y elegí la organización `concursospy`, con acceso al repositorio `concursos-py`.
3. Abrí el repositorio `concursospy/concursos-py`, rama `main`.

## Cada vez

1. Entrá a https://app.pagescms.org y abrí **Textos de la web**.
2. Cambiá lo que quieras y tocá **Save**.
3. La web se actualiza sola en uno o dos minutos.

## Reglas del formato

- Para un enlace escribí `[texto](https://dirección)`. Por ejemplo `[Paraguay Concursa](https://paraguayconcursa.mef.gov.py)`.
- No se puede usar HTML.
- El logo se sube en el campo **Logo**. Conviene una imagen cuadrada en PNG o SVG. Si queda vacío, se muestra solo el nombre.
- **Concursos por página** define cuántos concursos se ven antes de pasar a la página siguiente (entre 5 y 100).
- El aviso de servicio independiente y la cita de la fuente tienen que quedar (D27). Si se borran, la revisión automática lo marca en rojo.
