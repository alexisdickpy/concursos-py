import type { ConcursoGuardado } from '../../src/db';

export function concurso(id: number, cambios: Partial<ConcursoGuardado> = {}): ConcursoGuardado {
  return {
    id,
    titulo: `ANALISTA DE DATOS ${id}`,
    tipo: 'CONCURSO DE OPOSICIÓN',
    institucion: 'MINISTERIO DE ECONOMÍA Y FINANZAS (MEF)',
    vacancias: 2,
    estado: 'En Postulación',
    etiqueta: null,
    etapa: 'ps',
    inicioPostulacion: '2026-12-01T08:00:00-03:00',
    finPostulacion: '2026-12-07T16:00:00-03:00',
    url: `https://paraguayconcursa.mef.gov.py/publicaciones/info${id}/1/`,
    firstSeenAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
    ...cambios,
  };
}

/** Guarda concursos directamente en la base de prueba. */
export async function guardarConcursos(db: D1Database, concursos: readonly ConcursoGuardado[]): Promise<void> {
  await db.batch(
    concursos.map((c) =>
      db
        .prepare(
          `INSERT INTO concursos (id, titulo, tipo, institucion, vacancias, estado, etiqueta, stage, inicio_postulacion,
            fin_postulacion, url, first_seen_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(c.id, c.titulo, c.tipo, c.institucion, c.vacancias, c.estado, c.etiqueta, c.etapa, c.inicioPostulacion,
          c.finPostulacion, c.url, c.firstSeenAt, c.updatedAt),
    ),
  );
}

export async function suscribir(
  db: D1Database,
  chatId: number,
  opciones: { pausado?: boolean; filtros?: { tipo: 'palabra' | 'institucion'; valor: string }[] } = {},
): Promise<void> {
  const filtros = opciones.filtros ?? [];
  await db.batch([
    db
      .prepare('INSERT INTO suscriptores (chat_id, modo, pausado, created_at) VALUES (?, ?, ?, ?)')
      .bind(chatId, filtros.length > 0 ? 'filtros' : 'todos', opciones.pausado ? 1 : 0, '2026-12-01T00:00:00Z'),
    ...filtros.map((f) =>
      db.prepare('INSERT INTO filtros (chat_id, tipo, valor, etiqueta) VALUES (?, ?, ?, ?)').bind(chatId, f.tipo, f.valor, f.valor),
    ),
  ]);
}
