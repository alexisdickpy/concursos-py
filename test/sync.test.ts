import { describe, expect, it } from 'vitest';
import { leerMeta } from '../src/db';
import { SyncError, sincronizar } from '../src/sync';
import { crearBase } from './helpers/d1';
import { concursoPortal, portalFalso } from './helpers/portal';

const ahora = new Date('2026-12-01T12:00:00Z');
const despues = new Date('2026-12-01T12:30:00Z');

describe('sincronizar', () => {
  it('la primera vez guarda todo sin informar novedades', async () => {
    const { db, d1 } = crearBase();
    const { fetcher } = portalFalso({ ps: [concursoPortal(3), concursoPortal(2)], fn: [concursoPortal(1)] });

    const resultado = await sincronizar(db, { fetcher, ahora });

    expect(resultado).toMatchObject({ inicial: true, leidos: 3, nuevos: [], cambios: [], errores: [] });
    expect(d1.filas('SELECT id, stage FROM concursos ORDER BY id')).toEqual([
      { id: 1, stage: 'fn' },
      { id: 2, stage: 'ps' },
      { id: 3, stage: 'ps' },
    ]);
    expect(await leerMeta(db, 'inicializado')).toBe(ahora.toISOString());
    expect(await leerMeta(db, 'ultima_sincronizacion')).toBe(ahora.toISOString());
  });

  it('informa los concursos nuevos en postulación, del más viejo al más nuevo', async () => {
    const { db } = crearBase();
    await sincronizar(db, { fetcher: portalFalso({ ps: [concursoPortal(1)] }).fetcher, ahora });

    const { fetcher } = portalFalso({
      ps: [concursoPortal(5), concursoPortal(4), concursoPortal(1)],
      ev: [concursoPortal(9)],
    });
    const resultado = await sincronizar(db, { fetcher, ahora: despues });

    expect(resultado.inicial).toBe(false);
    expect(resultado.nuevos.map((c) => c.id)).toEqual([4, 5]);
    expect(resultado.nuevos[0]).toMatchObject({ etapa: 'ps', firstSeenAt: despues.toISOString() });
  });

  it('registra cambios de estado y prórrogas', async () => {
    const { db, d1 } = crearBase();
    await sincronizar(db, { fetcher: portalFalso({ ps: [concursoPortal(7)] }).fetcher, ahora });

    const prorrogado = concursoPortal(7, { estado: 'En Evaluación', fin: '10/12/2026 16:00' });
    const resultado = await sincronizar(db, { fetcher: portalFalso({ ev: [prorrogado] }).fetcher, ahora: despues });

    expect(resultado.nuevos).toEqual([]);
    expect(resultado.cambios.map(({ campo, antes, despues: d }) => ({ campo, antes, despues: d }))).toEqual([
      { campo: 'estado', antes: 'En Postulación', despues: 'En Evaluación' },
      { campo: 'fin_postulacion', antes: '2026-12-07T16:00:00-03:00', despues: '2026-12-10T16:00:00-03:00' },
    ]);
    expect(d1.filas('SELECT campo FROM cambios ORDER BY id')).toEqual([
      { campo: 'estado' },
      { campo: 'fin_postulacion' },
    ]);
    expect(d1.filas('SELECT stage, updated_at FROM concursos')).toEqual([
      { stage: 'ev', updated_at: despues.toISOString() },
    ]);
  });

  it('no escribe nada si el concurso no cambió', async () => {
    const { db, d1 } = crearBase();
    const { fetcher } = portalFalso({ ps: [concursoPortal(7)] });
    await sincronizar(db, { fetcher, ahora });
    await sincronizar(db, { fetcher, ahora: despues });
    expect(d1.filas('SELECT updated_at FROM concursos')).toEqual([{ updated_at: ahora.toISOString() }]);
  });

  it('no borra fechas conocidas si una lectura viene incompleta', async () => {
    const { db, d1 } = crearBase();
    await sincronizar(db, { fetcher: portalFalso({ ps: [concursoPortal(7)] }).fetcher, ahora });
    const incompleto = concursoPortal(7, { fin: '', titulo: 'CARGO NUEVO' });
    const resultado = await sincronizar(db, { fetcher: portalFalso({ ps: [incompleto] }).fetcher, ahora: despues });
    expect(resultado.cambios).toEqual([]);
    expect(d1.filas('SELECT titulo, fin_postulacion FROM concursos')).toEqual([
      { titulo: 'CARGO NUEVO', fin_postulacion: '2026-12-07T16:00:00-03:00' },
    ]);
  });

  it('respeta el tope de páginas por etapa', async () => {
    const { db } = crearBase();
    const muchos = Array.from({ length: 30 }, (_, i) => concursoPortal(100 - i));
    const { fetcher, pedidos } = portalFalso({ ps: muchos, ev: muchos.map((c) => ({ ...c, id: c.id + 1000 })) });

    const resultado = await sincronizar(db, { fetcher, ahora, paginas: { ps: 2, ev: 1, fn: 1 } });

    expect(pedidos.filter((p) => p.includes('/ps?')).length).toBe(2);
    expect(pedidos.filter((p) => p.includes('/ev?')).length).toBe(1);
    expect(resultado.leidos).toBe(12);
  });

  it('prefiere la etapa más avanzada si un concurso aparece en dos', async () => {
    const { db, d1 } = crearBase();
    await sincronizar(db, {
      fetcher: portalFalso({ ps: [concursoPortal(4)], ev: [concursoPortal(4, { estado: 'En Evaluación' })] }).fetcher,
      ahora,
    });
    expect(d1.filas('SELECT stage FROM concursos')).toEqual([{ stage: 'ev' }]);
  });

  it('sigue con las otras etapas si una falla', async () => {
    const { db } = crearBase();
    const { fetcher } = portalFalso({ ps: [concursoPortal(1)] }, ['ev']);
    const resultado = await sincronizar(db, { fetcher, ahora });
    expect(resultado.leidos).toBe(1);
    expect(resultado.errores).toHaveLength(1);
    expect(resultado.errores[0]).toContain('ev página 1');
  });

  it('falla si no pudo leer ninguna etapa', async () => {
    const { db } = crearBase();
    const { fetcher } = portalFalso({}, ['ps', 'ev', 'fn']);
    await expect(sincronizar(db, { fetcher, ahora })).rejects.toBeInstanceOf(SyncError);
    expect(await leerMeta(db, 'inicializado')).toBeNull();
  });
});
