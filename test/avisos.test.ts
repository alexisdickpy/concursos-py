import { describe, expect, it } from 'vitest';
import { encolarNuevos } from '../src/avisos';
import { crearBase } from './helpers/d1';
import { concurso, guardarConcursos, suscribir } from './helpers/datos';

const opciones = { canal: '@CanalPrueba', botUsername: 'ConcursosPYBot', ahora: new Date('2026-12-01T12:00:00Z') };

describe('encolarNuevos', () => {
  it('encola al canal y a los suscriptores según sus filtros', async () => {
    const { db, d1 } = crearBase();
    const salud = concurso(1, { titulo: 'MÉDICO', institucion: 'MINISTERIO DE SALUD (MSPBS)' });
    const economia = concurso(2, { titulo: 'ANALISTA', institucion: 'MINISTERIO DE ECONOMÍA (MEF)' });
    await guardarConcursos(db, [salud, economia]);
    await suscribir(db, 10);
    await suscribir(db, 11, { filtros: [{ tipo: 'institucion', valor: 'ministerio de salud mspbs' }] });
    await suscribir(db, 12, { filtros: [{ tipo: 'institucion', valor: 'ministerio de economia mef' }] });
    await suscribir(db, 13, { pausado: true });

    const encolados = await encolarNuevos(db, [salud, economia], opciones);

    expect(encolados).toBe(6);
    expect(d1.filas('SELECT chat_id, concurso_id FROM envios ORDER BY id')).toEqual([
      { chat_id: '@CanalPrueba', concurso_id: 1 },
      { chat_id: '10', concurso_id: 1 },
      { chat_id: '11', concurso_id: 1 },
      { chat_id: '@CanalPrueba', concurso_id: 2 },
      { chat_id: '10', concurso_id: 2 },
      { chat_id: '12', concurso_id: 2 },
    ]);
    const [canal] = d1.filas<{ botones: string }>("SELECT botones FROM envios WHERE chat_id = '@CanalPrueba'");
    expect(canal?.botones).toContain('start=seguir_1');
  });

  it('sin canal configurado avisa solo a los suscriptores', async () => {
    const { db, d1 } = crearBase();
    await guardarConcursos(db, [concurso(1)]);
    await suscribir(db, 10);
    await encolarNuevos(db, [concurso(1)], { ...opciones, canal: '  ' });
    expect(d1.filas('SELECT chat_id FROM envios')).toEqual([{ chat_id: '10' }]);
  });

  it('no hace nada sin concursos nuevos', async () => {
    const { db } = crearBase();
    expect(await encolarNuevos(db, [], opciones)).toBe(0);
  });
});

describe('modo por institución sin instituciones marcadas', () => {
  it('recibe todos, que es la opción por defecto', async () => {
    const { db, d1 } = crearBase();
    await guardarConcursos(db, [concurso(1)]);
    await db.prepare("INSERT INTO suscriptores (chat_id, modo, pausado, created_at) VALUES (20, 'filtros', 0, 'x')").run();
    await encolarNuevos(db, [concurso(1)], { ...opciones, canal: '' });
    expect(d1.filas('SELECT chat_id FROM envios')).toEqual([{ chat_id: '20' }]);
  });
});
