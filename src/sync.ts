/**
 * Sincronización del portal con D1.
 *
 * Recorre las etapas con un tope de páginas, guarda concursos nuevos, registra
 * cambios de estado y de fechas de postulación, y devuelve qué hay para avisar.
 * La primera vez solo guarda lo existente, sin informar novedades.
 */

import {
  COLUMNAS_CONCURSO,
  type ConcursoGuardado,
  type FilaConcurso,
  desdeFila,
  ejecutarEnLotes,
  enGrupos,
  guardarMeta,
  leerMeta,
  marcadores,
} from './db';
import { type Concurso, type Etapa, type Fetcher, fetchListado } from './source';

export const PAGINAS_POR_ETAPA: Readonly<Record<Etapa, number>> = { ps: 10, ev: 3, fn: 3 };

export type CampoSeguido = 'estado' | 'inicio_postulacion' | 'fin_postulacion';

export interface Cambio {
  readonly concurso: ConcursoGuardado;
  readonly campo: CampoSeguido;
  readonly antes: string | null;
  readonly despues: string | null;
}

export interface ResultadoSync {
  /** true en la primera sincronización: se guardó lo existente sin avisar. */
  readonly inicial: boolean;
  readonly leidos: number;
  /** Concursos vistos por primera vez en etapa de postulación, del más viejo al más nuevo. */
  readonly nuevos: readonly ConcursoGuardado[];
  readonly cambios: readonly Cambio[];
  readonly errores: readonly string[];
}

export interface OpcionesSync {
  readonly fetcher?: Fetcher;
  readonly ahora?: Date;
  readonly paginas?: Readonly<Record<Etapa, number>>;
}

interface Leido {
  readonly concurso: Concurso;
  readonly etapa: Etapa;
}

export class SyncError extends Error {
  override readonly name = 'SyncError';
}

export async function sincronizar(db: D1Database, opciones: OpcionesSync = {}): Promise<ResultadoSync> {
  const ahora = (opciones.ahora ?? new Date()).toISOString();
  const { leidos, errores } = await leerPortal(opciones.fetcher ?? fetch, opciones.paginas ?? PAGINAS_POR_ETAPA);
  if (leidos.length === 0 && errores.length > 0) {
    throw new SyncError(`No se pudo leer ninguna etapa del portal. ${errores.join(' | ')}`);
  }

  const inicial = (await leerMeta(db, 'inicializado')) === null;
  const existentes = await cargarExistentes(
    db,
    leidos.map((l) => l.concurso.id),
  );

  const sentencias: D1PreparedStatement[] = [];
  const nuevos: ConcursoGuardado[] = [];
  const cambios: Cambio[] = [];

  for (const { concurso, etapa } of leidos) {
    const previo = existentes.get(concurso.id);
    if (!previo) {
      const guardado: ConcursoGuardado = { ...concurso, etapa, firstSeenAt: ahora, updatedAt: ahora };
      sentencias.push(insertarConcurso(db, guardado));
      if (!inicial && etapa === 'ps') nuevos.push(guardado);
      continue;
    }
    // Un dato que falta en una lectura no borra el que ya se conocía.
    const actualizado: ConcursoGuardado = {
      ...concurso,
      estado: concurso.estado || previo.estado,
      inicioPostulacion: concurso.inicioPostulacion ?? previo.inicioPostulacion,
      finPostulacion: concurso.finPostulacion ?? previo.finPostulacion,
      etapa,
      firstSeenAt: previo.firstSeenAt,
      updatedAt: ahora,
    };
    if (!hayDiferencias(previo, actualizado)) continue;
    sentencias.push(actualizarConcurso(db, actualizado));
    for (const cambio of detectarCambios(previo, actualizado)) {
      sentencias.push(
        db
          .prepare('INSERT INTO cambios (concurso_id, campo, antes, despues, created_at) VALUES (?, ?, ?, ?, ?)')
          .bind(concurso.id, cambio.campo, cambio.antes, cambio.despues, ahora),
      );
      if (!inicial) cambios.push(cambio);
    }
  }

  if (inicial) sentencias.push(guardarMeta(db, 'inicializado', ahora));
  sentencias.push(guardarMeta(db, 'ultima_sincronizacion', ahora));
  await ejecutarEnLotes(db, sentencias);

  nuevos.sort((a, b) => a.id - b.id);
  return { inicial, leidos: leidos.length, nuevos, cambios, errores };
}

async function leerPortal(
  fetcher: Fetcher,
  paginas: Readonly<Record<Etapa, number>>,
): Promise<{ leidos: Leido[]; errores: string[] }> {
  // Si un concurso aparece en dos etapas durante una transición, gana la más avanzada.
  const porId = new Map<number, Leido>();
  const errores: string[] = [];
  for (const etapa of ['ps', 'ev', 'fn'] as const) {
    for (let pagina = 1; pagina <= paginas[etapa]; pagina++) {
      try {
        const resultado = await fetchListado(etapa, pagina, fetcher);
        for (const concurso of resultado.concursos) porId.set(concurso.id, { concurso, etapa });
        if (!resultado.hayMas) break;
      } catch (error) {
        errores.push(`${etapa} página ${pagina}: ${error instanceof Error ? error.message : String(error)}`);
        break;
      }
    }
  }
  return { leidos: [...porId.values()], errores };
}

async function cargarExistentes(db: D1Database, ids: readonly number[]): Promise<Map<number, ConcursoGuardado>> {
  const existentes = new Map<number, ConcursoGuardado>();
  const grupos = enGrupos(ids);
  if (grupos.length === 0) return existentes;
  const resultados = await db.batch<FilaConcurso>(
    grupos.map((grupo) =>
      db.prepare(`SELECT ${COLUMNAS_CONCURSO} FROM concursos WHERE id IN (${marcadores(grupo.length)})`).bind(...grupo),
    ),
  );
  for (const resultado of resultados) {
    for (const fila of resultado.results) existentes.set(fila.id, desdeFila(fila));
  }
  return existentes;
}

function valoresConcurso(c: ConcursoGuardado): (string | number | null)[] {
  return [
    c.titulo,
    c.tipo,
    c.institucion,
    c.vacancias,
    c.estado,
    c.etiqueta,
    c.etapa,
    c.inicioPostulacion,
    c.finPostulacion,
    c.url,
    c.updatedAt,
  ];
}

function insertarConcurso(db: D1Database, c: ConcursoGuardado): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO concursos (titulo, tipo, institucion, vacancias, estado, etiqueta, stage, inicio_postulacion,
        fin_postulacion, url, updated_at, id, first_seen_at) VALUES (${marcadores(13)})`,
    )
    .bind(...valoresConcurso(c), c.id, c.firstSeenAt);
}

function actualizarConcurso(db: D1Database, c: ConcursoGuardado): D1PreparedStatement {
  return db
    .prepare(
      `UPDATE concursos SET titulo = ?, tipo = ?, institucion = ?, vacancias = ?, estado = ?, etiqueta = ?, stage = ?,
        inicio_postulacion = ?, fin_postulacion = ?, url = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(...valoresConcurso(c), c.id);
}

const CAMPOS_COMPARADOS = [
  'titulo',
  'tipo',
  'institucion',
  'vacancias',
  'estado',
  'etiqueta',
  'etapa',
  'inicioPostulacion',
  'finPostulacion',
  'url',
] as const satisfies readonly (keyof ConcursoGuardado)[];

function hayDiferencias(previo: ConcursoGuardado, actual: ConcursoGuardado): boolean {
  return CAMPOS_COMPARADOS.some((campo) => previo[campo] !== actual[campo]);
}

const CAMPOS_SEGUIDOS: readonly [CampoSeguido, 'estado' | 'inicioPostulacion' | 'finPostulacion'][] = [
  ['estado', 'estado'],
  ['inicio_postulacion', 'inicioPostulacion'],
  ['fin_postulacion', 'finPostulacion'],
];

export function detectarCambios(previo: ConcursoGuardado, actual: ConcursoGuardado): Cambio[] {
  return CAMPOS_SEGUIDOS.filter(([, propiedad]) => previo[propiedad] !== actual[propiedad]).map(
    ([campo, propiedad]) => ({ concurso: actual, campo, antes: previo[propiedad], despues: actual[propiedad] }),
  );
}
