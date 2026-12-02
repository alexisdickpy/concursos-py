# Cómo cambiar los textos del bot

Todos los textos del bot están en un solo archivo, [`src/textos.ts`](../src/textos.ts). Se editan desde la web de GitHub, sin instalar nada.

1. Abrí `src/textos.ts` en GitHub y tocá el lápiz (**Edit this file**).
2. Buscá el texto. Arriba de cada grupo hay una nota que dice dónde aparece, por ejemplo `// ─── Bienvenida (primer /start) ───`.
3. Cambiá solo lo que está entre las comillas invertidas `` ` ``. No borres las comillas ni la coma del final.
4. Tocá **Commit changes**, elegí **Create a new branch** y después **Propose changes** y **Create pull request**.
5. Esperá el resultado de la revisión automática (**Tipos y pruebas**). Si está en verde, tocá **Squash and merge**. Si está en rojo, algo quedó mal escrito: pedile ayuda al agente.
6. Cloudflare publica el cambio en uno o dos minutos.
7. Si cambiaste el menú o la descripción del bot, corré **Actions → Administrar → webhook**.

Reglas del formato

- `<b>texto</b>` pone el texto en negrita.
- `<a href="https://...">texto</a>` es un enlace.
- Lo que está entre llaves, como `{cantidad}`, lo completa el bot. Dejalo igual.
- Para un salto de línea, pasá a la línea siguiente dentro de las comillas.
- La descripción del bot no admite formato: escribí las direcciones completas.
