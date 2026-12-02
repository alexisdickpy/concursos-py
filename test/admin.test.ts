import { describe, expect, it } from 'vitest';
import { type DependenciasAdmin, atenderAdmin } from '../src/admin';
import { COMANDOS } from '../src/bot';
import { leerMeta } from '../src/db';
import type { Env } from '../src/env';
import { concurso, guardarConcursos } from './helpers/datos';
import { crearEnv } from './helpers/env';
import { concursoPortal, portalFalso } from './helpers/portal';
import { telegramFalso } from './helpers/telegram';

function pedido(ruta: string, token = 'admin-de-prueba', metodo = 'POST'): Request {
  return new Request(`https://concursos.ejemplo.test${ruta}`, {
    method: metodo,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

async function llamar(env: Env, ruta: string, deps: DependenciasAdmin = {}, token?: string, metodo?: string) {
  const response = await atenderAdmin(pedido(ruta, token, metodo), env, deps);
  return { status: response.status, cuerpo: (await response.json()) as Record<string, unknown> };
}

describe('autorización', () => {
  it('rechaza pedidos sin token o con token incorrecto', async () => {
    const { env } = crearEnv();
    expect((await llamar(env, '/admin/sync', {}, '')).status).toBe(401);
    expect((await llamar(env, '/admin/sync', {}, 'otro')).status).toBe(401);
  });

  it('solo acepta POST', async () => {
    const { env } = crearEnv();
    expect((await llamar(env, '/admin/sync', {}, undefined, 'GET')).status).toBe(405);
  });

  it('no funciona si el token no está configurado', async () => {
    const { env } = crearEnv({ ADMIN_TOKEN: '' });
    expect((await llamar(env, '/admin/sync', {}, '')).status).toBe(503);
  });

  it('devuelve 404 en rutas desconocidas', async () => {
    const { env } = crearEnv();
    expect((await llamar(env, '/admin/otra')).status).toBe(404);
  });
});

describe('/admin/sync y /admin/deliver', () => {
  it('sincroniza y despacha', async () => {
    const { env } = crearEnv({ DRY_RUN: 'false' });
    const telegram = telegramFalso();
    const sync = await llamar(env, '/admin/sync', { fetcher: portalFalso({ ps: [concursoPortal(1)] }).fetcher });
    expect(sync).toMatchObject({ status: 200, cuerpo: { inicial: true, leidos: 1 } });

    await llamar(env, '/admin/sync', { fetcher: portalFalso({ ps: [concursoPortal(2), concursoPortal(1)] }).fetcher });
    const deliver = await llamar(env, '/admin/deliver', { telegram });
    expect(deliver.cuerpo).toMatchObject({ enviados: 1 });
    expect(telegram.textos('@CanalPrueba')[0]).toContain('CARGO 2');
  });

  it('informa errores de lectura con 500', async () => {
    const { env } = crearEnv();
    const { status, cuerpo } = await llamar(env, '/admin/sync', { fetcher: portalFalso({}, ['ps', 'ev', 'fn']).fetcher });
    expect(status).toBe(500);
    expect(String(cuerpo['error'])).toContain('No se pudo leer');
  });
});

describe('/admin/webhook', () => {
  it('registra webhook, comandos y descripción, y guarda el usuario del bot', async () => {
    const { env } = crearEnv();
    const telegram = telegramFalso(({ metodo }) => (metodo === 'getMe' ? { username: 'ConcursosPYBot' } : true));

    const { status, cuerpo } = await llamar(env, '/admin/webhook', { telegram });

    expect(status).toBe(200);
    expect(cuerpo).toMatchObject({ webhook: 'https://concursos.ejemplo.test/telegram/webhook', bot: 'ConcursosPYBot' });
    expect(telegram.llamadas.map((l) => l.metodo)).toEqual([
      'setWebhook',
      'setMyCommands',
      'setMyShortDescription',
      'setMyDescription',
      'getMe',
    ]);
    expect(telegram.llamadas[0]?.parametros).toMatchObject({
      url: 'https://concursos.ejemplo.test/telegram/webhook',
      secret_token: 'secreto-de-prueba',
    });
    expect(telegram.llamadas[1]?.parametros['commands']).toEqual(COMANDOS);
    expect(telegram.llamadas[3]?.parametros['description']).toContain('(https://paraguayconcursa.mef.gov.py)');
    expect(await leerMeta(env.DB, 'bot_username')).toBe('ConcursosPYBot');
  });
});

describe('/admin/publicar-abiertos', () => {
  it('encola al canal los concursos abiertos una sola vez', async () => {
    const { env, d1 } = crearEnv();
    await guardarConcursos(env.DB, [concurso(5), concurso(3), concurso(4, { etapa: 'ev' })]);

    const primera = await llamar(env, '/admin/publicar-abiertos');
    expect(primera).toMatchObject({ status: 200, cuerpo: { encolados: 2 } });
    expect(d1.filas('SELECT chat_id, concurso_id FROM envios ORDER BY id')).toEqual([
      { chat_id: '@CanalPrueba', concurso_id: 3 },
      { chat_id: '@CanalPrueba', concurso_id: 5 },
    ]);

    expect((await llamar(env, '/admin/publicar-abiertos')).status).toBe(409);
    expect((await llamar(env, '/admin/publicar-abiertos?forzar=1')).cuerpo).toMatchObject({ encolados: 2 });
  });

  it('exige el canal configurado', async () => {
    const { env } = crearEnv({ TELEGRAM_CHANNEL: '' });
    expect((await llamar(env, '/admin/publicar-abiertos')).status).toBe(400);
  });
});
