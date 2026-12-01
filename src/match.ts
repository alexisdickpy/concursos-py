/** Filtros por palabra e institución: sin tildes, sin mayúsculas y por comienzo de palabra. */

import type { Concurso } from './source';

export type TipoFiltro = 'palabra' | 'institucion';

export interface Filtro {
  readonly tipo: TipoFiltro;
  /** Valor ya normalizado con `normalizar`. */
  readonly valor: string;
}

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function palabras(texto: string): string[] {
  const normalizado = normalizar(texto);
  return normalizado === '' ? [] : normalizado.split(' ');
}

/** Cada palabra del filtro debe ser el comienzo de alguna palabra del cargo, el tipo o la institución. */
export function coincidePalabra(valor: string, concurso: Concurso): boolean {
  const buscadas = palabras(valor);
  if (buscadas.length === 0) return false;
  const disponibles = palabras(`${concurso.titulo} ${concurso.tipo} ${concurso.institucion}`);
  return buscadas.every((buscada) => disponibles.some((p) => p.startsWith(buscada)));
}

export function coincideInstitucion(valor: string, concurso: Concurso): boolean {
  return normalizar(concurso.institucion) === valor;
}

/** Con al menos un filtro, alcanza con que coincida uno. */
export function coincide(filtros: readonly Filtro[], concurso: Concurso): boolean {
  return filtros.some((f) =>
    f.tipo === 'palabra' ? coincidePalabra(f.valor, concurso) : coincideInstitucion(f.valor, concurso),
  );
}
