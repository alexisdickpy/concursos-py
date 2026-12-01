/**
 * Lectura del portal público Paraguay Concursa.
 *
 * El portal pagina su listado con una ruta que devuelve JSON con un fragmento HTML
 * (ver docs/ARQUITECTURA.md §1). Este módulo pide esa ruta y convierte cada tarjeta
 * en un objeto `Concurso`. Si el formato cambia, falla con `PortalFormatError`
 * en lugar de devolver datos vacíos.
 */

export const PORTAL_URL = 'https://paraguayconcursa.mef.gov.py';
export const USER_AGENT =
  'ConcursosPY/1.0 (+https://github.com/alexisdickpy/concursos-py; servicio independiente de alertas)';

export const ETAPAS = ['ps', 'ev', 'fn'] as const;
export type Etapa = (typeof ETAPAS)[number];

export interface Concurso {
  readonly id: number;
  readonly titulo: string;
  readonly tipo: string;
  readonly institucion: string;
  readonly vacancias: number | null;
  readonly estado: string;
  readonly etiqueta: string | null;
  /** Fecha y hora ISO 8601 con zona de Paraguay (-03:00). */
  readonly inicioPostulacion: string | null;
  readonly finPostulacion: string | null;
  readonly url: string;
}

export interface PaginaListado {
  readonly concursos: readonly Concurso[];
  readonly hayMas: boolean;
  readonly total: number;
}

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/** El portal respondió con un error HTTP o no se pudo leer. */
export class PortalError extends Error {
  override readonly name: string = 'PortalError';
}

/** El portal respondió, pero con un formato distinto del esperado. */
export class PortalFormatError extends PortalError {
  override readonly name = 'PortalFormatError';
}

const TIMEOUT_MS = 15_000;

export function listadoUrl(etapa: Etapa, pagina: number): string {
  return `${PORTAL_URL}/publicaciones/filtrar-publicaciones/${etapa}?page=${pagina}`;
}

export async function fetchListado(
  etapa: Etapa,
  pagina: number,
  fetcher: Fetcher = fetch,
): Promise<PaginaListado> {
  const url = listadoUrl(etapa, pagina);
  let response: Response;
  try {
    response = await fetcher(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
        'X-Requested-With': 'XMLHttpRequest',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new PortalError(`No se pudo consultar ${url}: ${describir(error)}`);
  }
  if (!response.ok) {
    throw new PortalError(`El portal respondió ${response.status} en ${url}`);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new PortalFormatError(`La respuesta de ${url} no es JSON`);
  }
  return parseRespuesta(body);
}

export function parseRespuesta(body: unknown): PaginaListado {
  if (!esObjeto(body) || typeof body['html'] !== 'string' || typeof body['has_next'] !== 'boolean') {
    throw new PortalFormatError('La respuesta del portal no tiene los campos html y has_next');
  }
  const total = typeof body['total_count'] === 'number' ? body['total_count'] : 0;
  const concursos = parseTarjetas(body['html']);
  if (total > 0 && concursos.length === 0) {
    throw new PortalFormatError('El portal informa concursos pero no se reconoció ninguna tarjeta');
  }
  return { concursos, hayMas: body['has_next'], total };
}

export function parseTarjetas(html: string): Concurso[] {
  const concursos: Concurso[] = [];
  for (const tarjeta of separarTarjetas(html)) {
    const concurso = parseTarjeta(tarjeta);
    if (concurso) concursos.push(concurso);
  }
  return concursos;
}

function separarTarjetas(html: string): string[] {
  const inicio = new RegExp(`<article\\s+class="${conClase('concurso-card')}"[^>]*>`, 'g');
  const posiciones = [...html.matchAll(inicio)].map((m) => m.index);
  return posiciones.map((desde, i) => {
    const hasta = posiciones[i + 1] ?? html.length;
    const fin = html.indexOf('</article>', desde);
    return html.slice(desde, fin === -1 || fin > hasta ? hasta : fin);
  });
}

function parseTarjeta(html: string): Concurso | null {
  const idTexto = capturar(html, `<span\\s+class="${conClase('concurso-id')}"[^>]*>([\\s\\S]*?)</span>`);
  const id = idTexto ? Number(/\d+/.exec(idTexto)?.[0]) : NaN;
  if (!Number.isSafeInteger(id) || id <= 0) return null;

  const titulo = capturar(html, `<h3\\s+class="${conClase('concurso-titulo')}"[^>]*>([\\s\\S]*?)</h3>`);
  const institucion = valorInfo(html, 'Institución');
  const ruta = /<a\s+href="(\/publicaciones\/info[^"]*)"/.exec(html)?.[1];
  if (!titulo || !institucion || !ruta) {
    throw new PortalFormatError(`La tarjeta del concurso ${id} no tiene cargo, institución o enlace`);
  }

  const vacanciasTexto = valorInfo(html, 'Vacancias');
  const vacancias = vacanciasTexto && /^\d+$/.test(vacanciasTexto) ? Number(vacanciasTexto) : null;
  const estado = capturar(
    html,
    `<span\\s+class="${conClase('pill-estado')}"[^>]*>\\s*(?:<span[^>]*>\\s*</span>)?([\\s\\S]*?)</span>`,
  );

  return {
    id,
    titulo,
    tipo: capturar(html, `<span\\s+class="${conClase('pill-tipo')}"[^>]*>([\\s\\S]*?)</span>`) ?? '',
    institucion,
    vacancias,
    estado: estado ?? '',
    etiqueta: capturar(html, `<span\\s+class="${conClase('badge-new')}"[^>]*>([\\s\\S]*?)</span>`),
    inicioPostulacion: fechaTras(html, 'Inicio de Postulación'),
    finPostulacion: fechaTras(html, 'Fin de Postulación'),
    url: new URL(decodificarEntidades(ruta), PORTAL_URL).toString(),
  };
}

/** Convierte "dd/mm/aaaa hh:mm" (hora de Paraguay, UTC-3) a ISO 8601. */
export function fechaIso(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  const [, dd, mm, aaaa, hh, min] = m as unknown as [string, string, string, string, string, string];
  const fecha = new Date(Date.UTC(Number(aaaa), Number(mm) - 1, Number(dd), Number(hh), Number(min)));
  const valida =
    fecha.getUTCFullYear() === Number(aaaa) &&
    fecha.getUTCMonth() === Number(mm) - 1 &&
    fecha.getUTCDate() === Number(dd) &&
    Number(hh) < 24 &&
    Number(min) < 60;
  return valida ? `${aaaa}-${mm}-${dd}T${hh}:${min}:00-03:00` : null;
}

function fechaTras(html: string, etiqueta: string): string | null {
  const m = new RegExp(`${etiqueta}:\\s*(\\d{2}/\\d{2}/\\d{4}\\s+\\d{2}:\\d{2})`).exec(html);
  return m?.[1] ? fechaIso(m[1]) : null;
}

function valorInfo(html: string, etiqueta: string): string | null {
  return capturar(
    html,
    `<span\\s+class="${conClase('info-label')}"[^>]*>\\s*${etiqueta}:\\s*</span>\\s*` +
      `<span\\s+class="${conClase('info-value')}"[^>]*>([\\s\\S]*?)</span>`,
  );
}

function capturar(html: string, patron: string): string | null {
  const crudo = new RegExp(patron).exec(html)?.[1];
  if (crudo === undefined) return null;
  const texto = limpiarTexto(crudo);
  return texto === '' ? null : texto;
}

function conClase(nombre: string): string {
  return `(?:[^"]*\\s)?${nombre}(?:\\s[^"]*)?`;
}

export function limpiarTexto(html: string): string {
  return decodificarEntidades(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

const ENTIDADES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entidad, cuerpo: string) => {
    if (cuerpo.startsWith('#')) {
      const hex = cuerpo[1] === 'x' || cuerpo[1] === 'X';
      const codigo = Number.parseInt(cuerpo.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isInteger(codigo) && codigo > 0 && codigo <= 0x10ffff ? String.fromCodePoint(codigo) : entidad;
    }
    return ENTIDADES[cuerpo.toLowerCase()] ?? entidad;
  });
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function describir(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
