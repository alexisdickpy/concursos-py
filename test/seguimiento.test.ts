import { describe, expect, it } from 'vitest';
import { encolarCambios } from '../src/avisos';
import { atenderUpdate } from '../src/bot';
import { tareaSync } from '../src/tareas';
import type { Cambio } from '../src/sync';
import { crearBase } from './helpers/d1';
import { concurso, guardarConcursos, suscribir } from './helpers/datos';
import { crearEnv } from './helpers/env';
import { concursoPortal, portalFalso } from './helpers/portal';
import { telegramFalso } from './helpers/telegram';

const ahora = new Date('2026-12-01T12:00:00Z');

async function seguir(db: D1Database, chatId: number, concursoId: number): Promise<void> {
  await db.prepare('INSERT INTO seguimientos (chat_id, concurso_id, created_at) VALUES (?, ?, ?)').bind(chatId, concursoId, 'x').run();
}

describe('encolarCambios', () => {
  it('avisa solo a quien sigue el concurso y no pausó, en un mensaje por concurso', async () => {
    const { db, d1 } = crearBase();
    const prorrogado = concurso(3, { estado: 'En Postulación', finPostulacion: '2026-12-10T16:00:00-03:00' });
    await guardarConcursos(db, [prorrogado, concurso(4)]);
    await suscribir(db, 10);
    await suscribir(db, 11, { pausado: true });
    await suscribir(db, 12);
    await seguir(db, 10, 3);
    await seguir(db, 11, 3);
    await seguir(db, 12, 4);

    const cambios: Cambio[] = [
      { concurso: prorrogado, campo: 'fin_postulacion', antes: '2026-12-07T16:00:00-03:00', despues: '2026-12-10T16:00:00-03:00' },
      { concurso: prorrogado, campo: 'inicio_postulacion', antes: null, despues: '2026-12-01T08:00:00-03:00' },
    ];
    const encolados = await encolarCambios(db, cambios, { ahora });

    expect(encolados).toBe(1);
    const filas = d1.filas<{ chat_id: string; concurso_id: number; texto: string }>('SELECT chat_id, concurso_id, texto FROM envios');
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ chat_id: '10', concurso_id: 3 });
    expect(filas[0]?.texto).toContain('Prórroga de un concurso que seguís');
    expect(filas[0]?.texto).toContain('Inicio de postulación: antes sin dato');
  });

  it('no hace nada sin cambios o sin seguidores', async () => {
    const { db } = crearBase();
    expect(await encolarCambios(db, [])).toBe(0);
    const c = concurso(1);
    await guardarConcursos(db, [c]);
    expect(await encolarCambios(db, [{ concurso: c, campo: 'estado', antes: 'A', despues: 'B' }])).toBe(0);
  });
});

describe('enlace profundo desde el canal', () => {
  it('/start seguir_<id> suscribe y sigue el concurso', async () => {
    const { db, d1 } = crearBase();
    await guardarConcursos(db, [concurso(9)]);
    const telegram = telegramFalso();
    await atenderUpdate(
      { update_id: 1, message: { message_id: 1, chat: { id: 50, type: 'private' }, text: '/start seguir_9' } },
      { db, telegram, ahora },
    );
    expect(d1.filas('SELECT chat_id FROM suscriptores')).toEqual([{ chat_id: 50 }]);
    expect(d1.filas('SELECT concurso_id FROM seguimientos')).toEqual([{ concurso_id: 9 }]);
    const [respuesta] = telegram.textos(50);
    expect(respuesta).toContain('Te aviso las prórrogas');
    expect(respuesta).toContain('ANALISTA DE DATOS 9');
    expect(respuesta).toContain('También te voy a avisar cada concurso nuevo');
  });

  it('con una carga desconocida da la bienvenida normal', async () => {
    const { db } = crearBase();
    const telegram = telegramFalso();
    await atenderUpdate(
      { update_id: 1, message: { message_id: 1, chat: { id: 50, type: 'private' }, text: '/start otra_cosa' } },
      { db, telegram, ahora },
    );
    expect(telegram.textos(50)[0]).toContain('Soy el bot de Concursos PY');
  });
});

describe('tareaSync', () => {
  it('encola concursos nuevos y cambios de concursos seguidos', async () => {
    const { env, d1 } = crearEnv();
    await tareaSync(env, portalFalso({ ps: [concursoPortal(1)] }).fetcher);
    await suscribir(env.DB, 10);
    await seguir(env.DB, 10, 1);

    const { fetcher } = portalFalso({ ps: [concursoPortal(2), concursoPortal(1, { fin: '15/12/2026 16:00' })] });
    const resumen = await tareaSync(env, fetcher);

    expect(resumen).toMatchObject({ nuevos: 1, cambios: 1, encolados: 3 });
    expect(d1.filas('SELECT chat_id, concurso_id FROM envios ORDER BY id')).toEqual([
      { chat_id: '@CanalPrueba', concurso_id: 2 },
      { chat_id: '10', concurso_id: 2 },
      { chat_id: '10', concurso_id: 1 },
    ]);
  });
});
