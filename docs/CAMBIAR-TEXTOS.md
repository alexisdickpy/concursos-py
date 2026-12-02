# Cómo cambiar los textos del bot

Todos los textos del bot (menú, descripción, bienvenida, ayuda, avisos y botones) están en [`src/textos.json`](../src/textos.json). Se editan con [Pages CMS](https://pagescms.org), en un formulario, sin tocar código. La primera vez, seguí los pasos de `docs/CAMBIAR-WEB.md`.

1. Entrá a https://app.pagescms.org y abrí **Textos del bot**.
2. Buscá el texto. Cada campo dice dónde aparece, por ejemplo **Mis avisos · Título**.
3. Cambiá lo que quieras y tocá **Save**.
4. Cloudflare revisa los textos y publica el cambio en uno o dos minutos.
5. Si cambiaste el menú o la descripción del bot, corré **Actions → Administrar → webhook** en GitHub.

## Reglas del formato

- `<b>texto</b>` pone el texto en negrita.
- `<a href="https://...">texto</a>` es un enlace.
- Lo que está entre llaves, como `{cantidad}`, lo completa el bot. Dejalo igual.
- Para un salto de línea, pasá a la línea siguiente.
- La descripción del bot no admite formato: escribí las direcciones completas. Hasta 512 caracteres; la descripción corta, hasta 120.

## Si algo queda mal

Antes de publicar, Cloudflare revisa que ningún texto quede vacío y que las etiquetas `<b>` y `<a>` estén cerradas. Si encuentra un problema, no publica y el bot sigue con los textos anteriores. Lo ves en Cloudflare → Workers → `concursos-py` → **Deployments** con una cruz roja. Corregí el texto en Pages CMS o pedile ayuda al agente.
