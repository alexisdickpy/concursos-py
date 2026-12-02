import { describe, expect, it } from 'vitest';
import { insertarEnvio } from '../src/avisos';
import { MAX_INTENTOS, despachar } from '../src/deliver';
import { crearBase } from './helpers/d1';
import { concurso, guardarConcursos, suscribir } from './helpers/datos';
import { errorTelegram, telegramFalso } from './helpers/telegram';

const CANAL = '@CanalPrueba';
const ahora = '2026-12-01T12:00:00Z';

async function encolar(db: D1Database, chatIds: (string | number)[]): Promise<void> {
  await db.batch(
    chatIds.map((chatId, i) => insertarEnvio(db, chatId, { texto: `mensaje ${i}`, botones: null }, null, ahora)),
  );
}

describe('despachar', () => {
  it('envía en orden y borra lo enviado', async () => {
    const { db, d1 } = crearBase();
    await encolar(db, [CANAL, 10, 11]);
    const telegram = telegramFalso();

    const resultado = await despachar(db, telegram, { canal: CANAL, dryRun: false });

    expect(resultado).toMatchObject({ enviados: 3, fallidos: 0, bajas: 0, pausado: false });
    expect(telegram.textos()).toEqual(['mensaje 0', 'mensaje 1', 'mensaje 2']);
    expect(d1.filas('SELECT COUNT(*) AS n FROM envios')).toEqual([{ n: 0 }]);
  });

  it('envía como máximo un lote por ejecución y respeta el tope por chat', async () => {
    const { db, d1 } = crearBase();
    await encolar(db, [...Array.from({ length: 20 }, () => CANAL), ...Array.from({ length: 30 }, (_, i) => 100 + i)]);
    const telegram = telegramFalso();

    const resultado = await despachar(db, telegram, { canal: CANAL, dryRun: false });

    expect(resultado.enviados).toBe(25);
    expect(telegram.textos(CANAL)).toHaveLength(15);
    expect(d1.filas('SELECT COUNT(*) AS n FROM envios')).toEqual([{ n: 25 }]);
  });

  it('corta ante retry_after y deja el resto en la cola', async () => {
    const { db, d1 } = crearBase();
    await encolar(db, [10, 11, 12]);
    let llamadas = 0;
    const telegram = telegramFalso(() => {
      llamadas++;
      if (llamadas === 2) throw errorTelegram(429, 'Too Many Requests', 5);
      return true;
    });

    const resultado = await despachar(db, telegram, { canal: CANAL, dryRun: false });

    expect(resultado).toMatchObject({ enviados: 1, pausado: true });
    expect(d1.filas('SELECT chat_id, intentos FROM envios ORDER BY id')).toEqual([
      { chat_id: '11', intentos: 0 },
      { chat_id: '12', intentos: 0 },
    ]);
  });

  it('da de baja al suscriptor que bloqueó al bot y borra todo lo suyo', async () => {
    const { db, d1 } = crearBase();
    await guardarConcursos(db, [concurso(1)]);
    await suscribir(db, 10, { filtros: [{ tipo: 'institucion', valor: 'analista' }] });
    await db.prepare('INSERT INTO seguimientos (chat_id, concurso_id, created_at) VALUES (10, 1, ?)').bind(ahora).run();
    await encolar(db, [10, 10, 11]);
    const telegram = telegramFalso(({ parametros }) => {
      if (parametros['chat_id'] === '10') throw errorTelegram(403, 'Forbidden: bot was blocked by the user');
      return true;
    });

    const resultado = await despachar(db, telegram, { canal: CANAL, dryRun: false });

    expect(resultado).toMatchObject({ enviados: 1, bajas: 1 });
    expect(telegram.llamadas.filter((l) => l.parametros['chat_id'] === '10')).toHaveLength(1);
    for (const tabla of ['suscriptores', 'filtros', 'seguimientos', 'envios']) {
      expect(d1.filas(`SELECT COUNT(*) AS n FROM ${tabla}`)).toEqual([{ n: 0 }]);
    }
  });

  it('no descarta los mensajes del canal si el bot no tiene permiso', async () => {
    const { db, d1 } = crearBase();
    await encolar(db, [CANAL]);
    const telegram = telegramFalso(() => {
      throw errorTelegram(403, 'Forbidden: bot is not a member of the channel chat');
    });

    const resultado = await despachar(db, telegram, { canal: CANAL, dryRun: false });

    expect(resultado).toMatchObject({ fallidos: 1, bajas: 0 });
    expect(d1.filas('SELECT intentos FROM envios')).toEqual([{ intentos: 1 }]);
  });

  it('descarta un mensaje tras el máximo de intentos', async () => {
    const { db, d1 } = crearBase();
    await encolar(db, [10]);
    await db.prepare('UPDATE envios SET intentos = ?').bind(MAX_INTENTOS - 1).run();
    const telegram = telegramFalso(() => {
      throw errorTelegram(400, 'Bad Request: can\'t parse entities');
    });

    const resultado = await despachar(db, telegram, { canal: CANAL, dryRun: false });

    expect(resultado).toMatchObject({ fallidos: 1, descartados: 1 });
    expect(d1.filas('SELECT COUNT(*) AS n FROM envios')).toEqual([{ n: 0 }]);
  });

  it('en modo de prueba no envía ni toca la cola', async () => {
    const { db, d1 } = crearBase();
    await encolar(db, [10, 11]);
    const telegram = telegramFalso();

    await despachar(db, telegram, { canal: CANAL, dryRun: true });

    expect(telegram.llamadas).toHaveLength(0);
    expect(d1.filas('SELECT COUNT(*) AS n FROM envios')).toEqual([{ n: 2 }]);
  });

  it('respeta los botones guardados', async () => {
    const { db } = crearBase();
    const botones = [[{ text: 'Ver', url: 'https://ejemplo.test' }]];
    await insertarEnvio(db, 10, { texto: 'hola', botones }, null, ahora).run();
    const telegram = telegramFalso();
    await despachar(db, telegram, { canal: CANAL, dryRun: false });
    expect(telegram.llamadas[0]?.parametros['reply_markup']).toEqual({ inline_keyboard: botones });
  });
});
