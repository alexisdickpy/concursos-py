import { describe, expect, it, vi } from 'vitest';
import {
  PortalError,
  PortalFormatError,
  USER_AGENT,
  decodificarEntidades,
  fechaIso,
  fetchListado,
  parseRespuesta,
  parseTarjetas,
} from '../src/source';
import { leerFixture } from './helpers/fixtures';

const html = leerFixture('portal-listado-ejemplo.html');

describe('parseTarjetas', () => {
  const concursos = parseTarjetas(html);

  it('reconoce las tarjetas con ID y descarta las demás', () => {
    expect(concursos.map((c) => c.id)).toEqual([13567, 13566]);
  });

  it('extrae todos los campos de una tarjeta', () => {
    expect(concursos[0]).toEqual({
      id: 13567,
      titulo: 'ASISTENTE DE COMUNICACIÓN Y RELACIONES PÚBLICAS - 848NA_CPIEP_MTESS-SINAFOCAL',
      tipo: 'CPIEP - CONCURSO PÚBLICO DE INGRESO DE EMPLEADOS PÚBLICOS',
      institucion: 'SISTEMA NACIONAL DE FORMACION Y CAPACITACION LABORAL (SINAFOCAL)',
      vacancias: 1,
      estado: 'En Postulación',
      etiqueta: 'Ad-Referéndum',
      inicioPostulacion: '2026-12-01T08:00:00-03:00',
      finPostulacion: '2026-12-07T16:00:00-03:00',
      url: 'https://paraguayconcursa.mef.gov.py/publicaciones/info13567/4850/',
    });
  });

  it('deja la etiqueta vacía cuando no existe', () => {
    expect(concursos[1]?.etiqueta).toBeNull();
    expect(concursos[1]?.vacancias).toBe(18);
  });

  it('decodifica entidades HTML del texto', () => {
    const tarjeta = html.replace('MINISTERIO DE JUSTICIA (MJ)', 'MINISTERIO &amp; JUSTICIA &#211;');
    expect(parseTarjetas(tarjeta)[1]?.institucion).toBe('MINISTERIO & JUSTICIA Ó');
  });

  it('falla con un error claro si una tarjeta con ID perdió campos', () => {
    const roto = html.replace(/<h3 class="concurso-titulo[^"]*">[^<]*<\/h3>/, '');
    expect(() => parseTarjetas(roto)).toThrow(PortalFormatError);
  });

  it('devuelve una lista vacía si no hay tarjetas', () => {
    expect(parseTarjetas('<div class="concurso-lista"></div>')).toEqual([]);
  });
});

describe('fechaIso', () => {
  it('convierte a ISO con la zona de Paraguay', () => {
    expect(fechaIso('07/12/2026 16:00')).toBe('2026-12-07T16:00:00-03:00');
  });

  it('rechaza fechas imposibles o mal formadas', () => {
    expect(fechaIso('31/02/2026 10:00')).toBeNull();
    expect(fechaIso('01/12/2026 25:00')).toBeNull();
    expect(fechaIso('2026-12-01')).toBeNull();
  });
});

describe('decodificarEntidades', () => {
  it('respeta las entidades desconocidas', () => {
    expect(decodificarEntidades('a &desconocida; b &#x41;')).toBe('a &desconocida; b A');
  });
});

describe('parseRespuesta', () => {
  it('lee la respuesta paginada', () => {
    const pagina = parseRespuesta({ html, total_count: 23, has_next: true, next_page: 2 });
    expect(pagina.hayMas).toBe(true);
    expect(pagina.total).toBe(23);
    expect(pagina.concursos).toHaveLength(2);
  });

  it('falla si faltan campos', () => {
    expect(() => parseRespuesta({ resultados: [] })).toThrow(PortalFormatError);
    expect(() => parseRespuesta(null)).toThrow(PortalFormatError);
  });

  it('falla si informa concursos pero no se reconoce ninguna tarjeta', () => {
    expect(() => parseRespuesta({ html: '<div>nuevo diseño</div>', total_count: 5, has_next: false })).toThrow(
      PortalFormatError,
    );
  });

  it('acepta una etapa sin concursos', () => {
    expect(parseRespuesta({ html: '', total_count: 0, has_next: false }).concursos).toEqual([]);
  });
});

describe('fetchListado', () => {
  it('pide la ruta paginada identificándose', async () => {
    const fetcher = vi.fn(async () => Response.json({ html, total_count: 2, has_next: false }));
    const pagina = await fetchListado('ps', 3, fetcher);
    expect(pagina.concursos).toHaveLength(2);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://paraguayconcursa.mef.gov.py/publicaciones/filtrar-publicaciones/ps?page=3');
    const headers = new Headers(init.headers);
    expect(headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    expect(headers.get('User-Agent')).toBe(USER_AGENT);
  });

  it('informa errores HTTP', async () => {
    const fetcher = async () => new Response('caído', { status: 503 });
    await expect(fetchListado('ev', 1, fetcher)).rejects.toThrow(/503/);
  });

  it('informa errores de red', async () => {
    const fetcher = async () => {
      throw new TypeError('sin conexión');
    };
    await expect(fetchListado('fn', 1, fetcher)).rejects.toBeInstanceOf(PortalError);
  });

  it('informa respuestas que no son JSON', async () => {
    const fetcher = async () => new Response('<html>mantenimiento</html>');
    await expect(fetchListado('ps', 1, fetcher)).rejects.toBeInstanceOf(PortalFormatError);
  });
});
