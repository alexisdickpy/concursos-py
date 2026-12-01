import { describe, expect, it } from 'vitest';
import { LIMITE_MAXIMO, aCsv, atenderApi, celdaCsv, leerConsulta } from '../src/api';
import { guardarMeta } from '../src/db';
import worker from '../src/index';
import { crearBase } from './helpers/d1';
import { concurso, guardarConcursos } from './helpers/datos';
import { crearEnv } from './helpers/env';

async function preparar() {
  const { db } = crearBase();
  await guardarConcursos(db, [
    concurso(1, { etapa: 'fn', estado: 'Finalizado' }),
    concurso(2, { titulo: 'JEFE, "ÁREA"', etiqueta: 'Ad-Referéndum' }),
    concurso(3),
  ]);
  await db.batch([guardarMeta(db, 'ultima_sincronizacion', '2026-12-01T12:00:00.000Z')]);
  const pedir = (ruta: string, metodo = 'GET') => atenderApi(new Request(`https://api.ejemplo.test${ruta}`, { method: metodo }), db);
  return { db, pedir };
}

describe('GET /api/concursos.json', () => {
  it('devuelve los concursos con fuente, licencia y aviso', async () => {
    const { pedir } = await preparar();
    const response = await pedir('/api/concursos.json');
    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=300');
    const cuerpo = (await response.json()) as Record<string, unknown> & { concursos: Record<string, unknown>[] };
    expect(cuerpo['fuente']).toMatchObject({ nombre: 'Paraguay Concursa', url: 'https://paraguayconcursa.mef.gov.py' });
    expect(cuerpo['licencia']).toMatchObject({ nombre: 'CC BY 4.0' });
    expect(String(cuerpo['aviso'])).toContain('Servicio independiente, no oficial.');
    expect(cuerpo['actualizado']).toBe('2026-12-01T12:00:00.000Z');
    expect(cuerpo['total']).toBe(3);
    expect(cuerpo.concursos.map((c) => c['id'])).toEqual([3, 2, 1]);
    expect(cuerpo.concursos[1]).toEqual({
      id: 2,
      cargo: 'JEFE, "ÁREA"',
      tipo: 'CONCURSO DE OPOSICIÓN',
      institucion: 'MINISTERIO DE ECONOMÍA Y FINANZAS (MEF)',
      vacancias: 2,
      estado: 'En Postulación',
      etiqueta: 'Ad-Referéndum',
      etapa: 'ps',
      inicio_postulacion: '2026-12-01T08:00:00-03:00',
      fin_postulacion: '2026-12-07T16:00:00-03:00',
      url: 'https://paraguayconcursa.mef.gov.py/publicaciones/info2/1/',
      visto_por_primera_vez: '2026-12-01T12:00:00.000Z',
    });
  });

  it('filtra por etapa y limita la cantidad', async () => {
    const { pedir } = await preparar();
    const porEtapa = (await (await pedir('/api/concursos.json?etapa=fn')).json()) as { concursos: { id: number }[] };
    expect(porEtapa.concursos.map((c) => c.id)).toEqual([1]);
    const limitado = (await (await pedir('/api/concursos.json?limite=1')).json()) as { concursos: { id: number }[] };
    expect(limitado.concursos.map((c) => c.id)).toEqual([3]);
  });

  it('rechaza parámetros inválidos', async () => {
    const { pedir } = await preparar();
    expect((await pedir('/api/concursos.json?etapa=xx')).status).toBe(400);
    expect((await pedir('/api/concursos.json?limite=0')).status).toBe(400);
    expect((await pedir(`/api/concursos.json?limite=${LIMITE_MAXIMO + 1}`)).status).toBe(400);
  });
});

describe('GET /api/concursos.csv', () => {
  it('devuelve CSV con encabezado y valores escapados', async () => {
    const { pedir } = await preparar();
    const response = await pedir('/api/concursos.csv?etapa=ps');
    expect(response.headers.get('Content-Type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('Link')).toContain('rel="license"');
    const texto = await response.text();
    const lineas = texto.replace(/^﻿/, '').trimEnd().split('\r\n');
    expect(lineas[0]).toBe(
      'id,cargo,tipo,institucion,vacancias,estado,etiqueta,etapa,inicio_postulacion,fin_postulacion,url,visto_por_primera_vez',
    );
    expect(lineas).toHaveLength(3);
    expect(lineas[2]).toContain('2,"JEFE, ""ÁREA""",CONCURSO DE OPOSICIÓN');
  });

  it('celdaCsv evita fórmulas y respeta vacíos', () => {
    expect(celdaCsv('=SUMA(A1)')).toBe("'=SUMA(A1)");
    expect(celdaCsv(null)).toBe('');
    expect(celdaCsv(-5)).toBe('-5');
    expect(celdaCsv('línea\nnueva')).toBe('"línea\nnueva"');
  });

  it('aCsv sin concursos deja solo el encabezado', () => {
    expect(aCsv([]).split('\r\n')).toHaveLength(2);
  });
});

describe('GET /api/estado', () => {
  it('informa la última lectura y las cantidades por etapa', async () => {
    const { pedir } = await preparar();
    const cuerpo = await (await pedir('/api/estado')).json();
    expect(cuerpo).toMatchObject({
      actualizado: '2026-12-01T12:00:00.000Z',
      total: 3,
      por_etapa: { ps: 2, ev: 0, fn: 1 },
    });
  });
});

describe('métodos y rutas', () => {
  it('responde OPTIONS para CORS y HEAD sin cuerpo', async () => {
    const { pedir } = await preparar();
    const opciones = await pedir('/api/estado', 'OPTIONS');
    expect(opciones.status).toBe(204);
    expect(opciones.headers.get('Access-Control-Allow-Methods')).toContain('GET');
    const head = await pedir('/api/estado', 'HEAD');
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });

  it('rechaza otros métodos y rutas', async () => {
    const { pedir } = await preparar();
    expect((await pedir('/api/estado', 'POST')).status).toBe(405);
    expect((await pedir('/api/otra')).status).toBe(404);
  });

  it('leerConsulta usa valores por defecto', () => {
    expect(leerConsulta(new URLSearchParams())).toEqual({ etapa: null, limite: 500 });
  });

  it('el worker deriva /api/* a la API', async () => {
    const { env } = crearEnv();
    const response = await worker.fetch(new Request('https://ejemplo.test/api/estado'), env);
    expect(response.status).toBe(200);
  });
});
