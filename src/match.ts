/** Filtro por institución: compara el nombre completo sin tildes ni mayúsculas. */

import type { Concurso } from './source';

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** `instituciones` son nombres ya normalizados con `normalizar`. */
export function coincideInstitucion(instituciones: ReadonlySet<string>, concurso: Concurso): boolean {
  return instituciones.has(normalizar(concurso.institucion));
}
