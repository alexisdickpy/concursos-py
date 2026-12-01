/** Portal falso: arma respuestas paginadas con tarjetas como las del sitio real. */
import type { Concurso, Etapa, Fetcher } from '../../src/source';

export type ConcursoPortal = Omit<Concurso, 'url' | 'inicioPostulacion' | 'finPostulacion'> & {
  inicio?: string;
  fin?: string;
};

export function concursoPortal(id: number, cambios: Partial<ConcursoPortal> = {}): ConcursoPortal {
  return {
    id,
    titulo: `CARGO ${id}`,
    tipo: 'CONCURSO DE OPOSICIÓN',
    institucion: 'MINISTERIO DE PRUEBA (MP)',
    vacancias: 1,
    estado: 'En Postulación',
    etiqueta: null,
    inicio: '01/12/2026 08:00',
    fin: '07/12/2026 16:00',
    ...cambios,
  };
}

export function tarjetaHtml(c: ConcursoPortal): string {
  const etiqueta = c.etiqueta ? `<span class="badge-new">${c.etiqueta}</span>` : '';
  return `<article class="concurso-card"><div class="pills-wrap"><span class="pill-tipo">${c.tipo}</span>${etiqueta}</div>
<h3 class="concurso-titulo mt-2">${c.titulo}</h3><span class="concurso-id">ID ${c.id}</span>
<span class="info-label">Institución:</span> <span class="info-value info-value-entidad">${c.institucion}</span>
<span class="info-label">Vacancias:</span> <span class="info-value">${c.vacancias ?? ''}</span>
<span class="pill-estado estado-activo"> <span class="pill-estado-dot"></span> ${c.estado} </span>
<span>Inicio de Postulación: ${c.inicio ?? ''} </span><span>Fin de Postulación: ${c.fin ?? ''} </span>
<a href="/publicaciones/info${c.id}/1/" class="concurso-ver-detalle">Ver proceso</a></article>`;
}

export const POR_PAGINA = 4;

/** Devuelve un fetcher que sirve las etapas indicadas, de a 4 concursos por página. */
export function portalFalso(etapas: Partial<Record<Etapa, ConcursoPortal[]>>, fallas: Etapa[] = []) {
  const pedidos: string[] = [];
  const fetcher: Fetcher = async (url) => {
    pedidos.push(url);
    const m = /filtrar-publicaciones\/(ps|ev|fn)\?page=(\d+)/.exec(url);
    if (!m) return new Response('no encontrado', { status: 404 });
    const etapa = m[1] as Etapa;
    if (fallas.includes(etapa)) return new Response('error', { status: 500 });
    const pagina = Number(m[2]);
    const lista = etapas[etapa] ?? [];
    const desde = (pagina - 1) * POR_PAGINA;
    const items = lista.slice(desde, desde + POR_PAGINA);
    return Response.json({
      html: `<div class="concurso-lista">${items.map(tarjetaHtml).join('\n')}</div>`,
      total_count: lista.length,
      has_next: desde + POR_PAGINA < lista.length,
      next_page: pagina + 1,
      modo: 'lista',
    });
  };
  return { fetcher, pedidos };
}
