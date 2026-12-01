/** Ayudas de acceso a D1 compartidas por los módulos. */

import type { Concurso, Etapa } from './source';

/** D1 limita la cantidad de parámetros por consulta; se usan grupos más chicos. */
export const MAX_PARAMETROS = 90;

export type MetaClave = 'inicializado' | 'ultima_sincronizacion' | 'bot_username' | 'lanzamiento';

export interface ConcursoGuardado extends Concurso {
  readonly etapa: Etapa;
  readonly firstSeenAt: string;
  readonly updatedAt: string;
}

export interface FilaConcurso {
  id: number;
  titulo: string;
  tipo: string;
  institucion: string;
  vacancias: number | null;
  estado: string;
  etiqueta: string | null;
  stage: Etapa;
  inicio_postulacion: string | null;
  fin_postulacion: string | null;
  url: string;
  first_seen_at: string;
  updated_at: string;
}

export const COLUMNAS_CONCURSO =
  'id, titulo, tipo, institucion, vacancias, estado, etiqueta, stage, inicio_postulacion, fin_postulacion, url, first_seen_at, updated_at';

export function desdeFila(fila: FilaConcurso): ConcursoGuardado {
  return {
    id: fila.id,
    titulo: fila.titulo,
    tipo: fila.tipo,
    institucion: fila.institucion,
    vacancias: fila.vacancias,
    estado: fila.estado,
    etiqueta: fila.etiqueta,
    etapa: fila.stage,
    inicioPostulacion: fila.inicio_postulacion,
    finPostulacion: fila.fin_postulacion,
    url: fila.url,
    firstSeenAt: fila.first_seen_at,
    updatedAt: fila.updated_at,
  };
}

export function enGrupos<T>(items: readonly T[], tamano: number = MAX_PARAMETROS): T[][] {
  const grupos: T[][] = [];
  for (let i = 0; i < items.length; i += tamano) grupos.push(items.slice(i, i + tamano));
  return grupos;
}

export function marcadores(cantidad: number): string {
  return Array.from({ length: cantidad }, () => '?').join(', ');
}

export async function leerMeta(db: D1Database, clave: MetaClave): Promise<string | null> {
  return db.prepare('SELECT valor FROM meta WHERE clave = ?').bind(clave).first<string>('valor');
}

export function guardarMeta(db: D1Database, clave: MetaClave, valor: string): D1PreparedStatement {
  return db
    .prepare('INSERT INTO meta (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor')
    .bind(clave, valor);
}

/** Ejecuta sentencias en lotes, para no superar los límites de D1 en una sola llamada. */
export async function ejecutarEnLotes(
  db: D1Database,
  sentencias: readonly D1PreparedStatement[],
  tamano = 100,
): Promise<void> {
  for (const grupo of enGrupos(sentencias, tamano)) {
    if (grupo.length > 0) await db.batch(grupo);
  }
}
