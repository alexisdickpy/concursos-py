// Revisa src/textos.json antes de publicar el Worker. Si algo está mal, corta la publicación
// y el bot sigue con la versión anterior. Uso: node scripts/validar-textos.mjs [textos.json]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = new URL('../', import.meta.url);
const ETIQUETAS = ['b', 'i', 'a', 'code'];
const LIMITES = { descripcion: 512, descripcionCorta: 120, menuAvisos: 256, menuSiguiendo: 256, menuAyuda: 256 };

/** Nombres de los campos del bot declarados en .pages.yml. */
export function camposDelBot(yaml) {
  const seccion = yaml.split(/\n  - name: /).find((s) => s.startsWith('bot\n'));
  if (!seccion) throw new Error('No encontré la sección "bot" en .pages.yml.');
  return [...seccion.matchAll(/^ {6}- name: (\w+)$/gm)].map((m) => m[1]);
}

/** Devuelve la lista de problemas; vacía si todo está bien. */
export function validarTextos(textos, campos) {
  const problemas = [];
  if (typeof textos !== 'object' || textos === null || Array.isArray(textos)) return ['El archivo no es un objeto JSON.'];
  for (const campo of campos) if (!(campo in textos)) problemas.push(`Falta el texto "${campo}".`);
  for (const clave of Object.keys(textos)) if (!campos.includes(clave)) problemas.push(`Sobra el texto "${clave}".`);
  for (const [clave, valor] of Object.entries(textos)) {
    if (typeof valor !== 'string' || valor.trim() === '') {
      problemas.push(`El texto "${clave}" está vacío.`);
      continue;
    }
    for (const etiqueta of ETIQUETAS) {
      const abiertas = (valor.match(new RegExp(`<${etiqueta}[\\s>]`, 'g')) ?? []).length;
      const cerradas = (valor.match(new RegExp(`</${etiqueta}>`, 'g')) ?? []).length;
      if (abiertas !== cerradas) problemas.push(`En "${clave}" la etiqueta <${etiqueta}> no está bien cerrada.`);
    }
    const limite = LIMITES[clave];
    if (limite && valor.length > limite) problemas.push(`"${clave}" tiene ${valor.length} caracteres; el máximo es ${limite}.`);
  }
  return problemas;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ruta = process.argv[2] ?? fileURLToPath(new URL('src/textos.json', raiz));
  let problemas;
  try {
    const campos = camposDelBot(readFileSync(new URL('.pages.yml', raiz), 'utf8'));
    problemas = validarTextos(JSON.parse(readFileSync(ruta, 'utf8')), campos);
  } catch (error) {
    problemas = [`No pude leer los textos: ${error.message}`];
  }
  if (problemas.length > 0) {
    console.error(`Los textos del bot tienen problemas y no se publican:\n- ${problemas.join('\n- ')}`);
    process.exit(1);
  }
  console.log('Textos del bot revisados.');
}
