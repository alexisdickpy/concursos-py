/**
 * API pública de datos abiertos (ver docs/PRD.md §2.4).
 *
 * - GET /api/concursos.json  ?etapa=ps|ev|fn  ?limite=1..2000
 * - GET /api/concursos.csv   mismos filtros
 * - GET /api/estado          última lectura y cantidades
 */

import { COLUMNAS_CONCURSO, type ConcursoGuardado, type FilaConcurso, desdeFila, leerMeta } from './db';
import { AVISO_INDEPENDENCIA } from './format';
import { ETAPAS, type Etapa, PORTAL_URL } from './source';

export const LIMITE_POR_DEFECTO = 500;
export const LIMITE_MAXIMO = 2000;

const FUENTE = {
  nombre: 'Paraguay Concursa',
  institucion: 'Ministerio de Economía y Finanzas',
  url: PORTAL_URL,
} as const;

const LICENCIA = {
  nombre: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/deed.es',
  alcance: 'Recopilación y formato de Concursos PY. Los concursos son información pública del Ministerio de Economía y Finanzas.',
  atribucion: 'Fuente Paraguay Concursa, Ministerio de Economía y Finanzas',
} as const;

const AVISO = `${AVISO_INDEPENDENCIA} Ante cualquier diferencia, vale lo publicado en Paraguay Concursa.`;

const CABECERAS_COMUNES: Readonly<Record<string, string>> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'public, max-age=300',
  'X-Content-Type-Options': 'nosniff',
};

export const ETIQUETA_ETAPA: Readonly<Record<Etapa, string>> = {
  ps: 'En postulación',
  ev: 'En evaluación',
  fn: 'Finalizado',
};

interface ConsultaConcursos {
  readonly etapa: Etapa | null;
  readonly limite: number;
}

export async function atenderApi(request: Request, db: D1Database): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS_COMUNES });
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return responderJson({ error: 'Método no permitido' }, 405, { Allow: 'GET, HEAD, OPTIONS' });
  }
  const url = new URL(request.url);
  const respuesta = await enrutar(url, db);
  return request.method === 'HEAD' ? new Response(null, respuesta) : respuesta;
}

async function enrutar(url: URL, db: D1Database): Promise<Response> {
  switch (url.pathname) {
    case '/api/estado':
      return responderJson(await estado(db));
    case '/api/concursos.json':
    case '/api/concursos.csv': {
      const consulta = leerConsulta(url.searchParams);
      if (typeof consulta === 'string') return responderJson({ error: consulta }, 400);
      const concursos = await buscarConcursos(db, consulta);
      if (url.pathname.endsWith('.csv')) return responderCsv(concursos);
      return responderJson({
        fuente: FUENTE,
        licencia: LICENCIA,
        aviso: AVISO,
        actualizado: await leerMeta(db, 'ultima_sincronizacion'),
        total: concursos.length,
        concursos: concursos.map(aJson),
      });
    }
    default:
      return responderJson({ error: 'No encontrado' }, 404);
  }
}

export function leerConsulta(parametros: URLSearchParams): ConsultaConcursos | string {
  const etapa = parametros.get('etapa');
  if (etapa !== null && !(ETAPAS as readonly string[]).includes(etapa)) {
    return 'El parámetro etapa acepta ps, ev o fn';
  }
  const limiteTexto = parametros.get('limite');
  const limite = limiteTexto === null ? LIMITE_POR_DEFECTO : Number(limiteTexto);
  if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO) {
    return `El parámetro limite acepta un número entre 1 y ${LIMITE_MAXIMO}`;
  }
  return { etapa: etapa as Etapa | null, limite };
}

async function buscarConcursos(db: D1Database, consulta: ConsultaConcursos): Promise<ConcursoGuardado[]> {
  const sentencia = consulta.etapa
    ? db
        .prepare(`SELECT ${COLUMNAS_CONCURSO} FROM concursos WHERE stage = ? ORDER BY id DESC LIMIT ?`)
        .bind(consulta.etapa, consulta.limite)
    : db.prepare(`SELECT ${COLUMNAS_CONCURSO} FROM concursos ORDER BY id DESC LIMIT ?`).bind(consulta.limite);
  const filas = await sentencia.all<FilaConcurso>();
  return filas.results.map(desdeFila);
}

async function estado(db: D1Database): Promise<Record<string, unknown>> {
  const filas = await db
    .prepare('SELECT stage, COUNT(*) AS cantidad FROM concursos GROUP BY stage')
    .all<{ stage: Etapa; cantidad: number }>();
  const porEtapa: Record<Etapa, number> = { ps: 0, ev: 0, fn: 0 };
  for (const fila of filas.results) porEtapa[fila.stage] = fila.cantidad;
  return {
    actualizado: await leerMeta(db, 'ultima_sincronizacion'),
    total: porEtapa.ps + porEtapa.ev + porEtapa.fn,
    por_etapa: porEtapa,
    fuente: FUENTE,
    licencia: LICENCIA,
    aviso: AVISO,
  };
}

function aJson(c: ConcursoGuardado): Record<string, unknown> {
  return {
    id: c.id,
    cargo: c.titulo,
    tipo: c.tipo,
    institucion: c.institucion,
    vacancias: c.vacancias,
    estado: c.estado,
    etiqueta: c.etiqueta,
    etapa: c.etapa,
    inicio_postulacion: c.inicioPostulacion,
    fin_postulacion: c.finPostulacion,
    url: c.url,
    visto_por_primera_vez: c.firstSeenAt,
  };
}

const COLUMNAS_CSV = [
  'id',
  'cargo',
  'tipo',
  'institucion',
  'vacancias',
  'estado',
  'etiqueta',
  'etapa',
  'inicio_postulacion',
  'fin_postulacion',
  'url',
  'visto_por_primera_vez',
] as const;

/** Escapa un valor según RFC 4180 y evita que una planilla lo interprete como fórmula. */
export function celdaCsv(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  let texto = String(valor);
  if (typeof valor === 'string' && /^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export function aCsv(concursos: readonly ConcursoGuardado[]): string {
  const filas = concursos.map((c) => {
    const datos = aJson(c);
    return COLUMNAS_CSV.map((columna) => celdaCsv(datos[columna])).join(',');
  });
  // La marca BOM ayuda a que las planillas muestren bien las tildes.
  return `﻿${[COLUMNAS_CSV.join(','), ...filas].join('\r\n')}\r\n`;
}

function responderCsv(concursos: readonly ConcursoGuardado[]): Response {
  return new Response(aCsv(concursos), {
    headers: {
      ...CABECERAS_COMUNES,
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'inline; filename="concursos-py.csv"',
      Link: `<${LICENCIA.url}>; rel="license", <${FUENTE.url}>; rel="via"`,
    },
  });
}

function responderJson(cuerpo: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...CABECERAS_COMUNES, 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });
}
