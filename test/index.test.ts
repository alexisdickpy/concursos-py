import { describe, expect, it } from 'vitest';
import { isDryRun } from '../src/env';
import worker from '../src/index';
import { RUTA_WEBHOOK } from '../src/webhook';
import { crearEnv } from './helpers/env';

function pedidoWebhook(secreto: string, cuerpo: unknown): Request {
  return new Request(`https://ejemplo.test${RUTA_WEBHOOK}`, {
    method: 'POST',
    headers: { 'X-Telegram-Bot-Api-Secret-Token': secreto, 'Content-Type': 'application/json' },
    body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
  });
}

describe('worker', () => {
  it('responde en la raíz', async () => {
    const { env } = crearEnv();
    const response = await worker.fetch(new Request('https://ejemplo.test/'), env);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Servicio independiente');
  });

  it('devuelve 404 en rutas desconocidas', async () => {
    const { env } = crearEnv();
    const response = await worker.fetch(new Request('https://ejemplo.test/nada'), env);
    expect(response.status).toBe(404);
  });
});

describe('webhook de Telegram', () => {
  it('rechaza pedidos sin el secreto correcto', async () => {
    const { env } = crearEnv();
    expect((await worker.fetch(pedidoWebhook('otro', {}), env)).status).toBe(401);
    expect((await worker.fetch(pedidoWebhook('', {}), env)).status).toBe(401);
  });

  it('rechaza cuerpos que no son JSON', async () => {
    const { env } = crearEnv();
    expect((await worker.fetch(pedidoWebhook(env.TELEGRAM_WEBHOOK_SECRET, 'no-json'), env)).status).toBe(400);
  });

  it('atiende una actualización válida', async () => {
    const { env, d1 } = crearEnv();
    const update = { update_id: 1, message: { message_id: 1, chat: { id: 55, type: 'private' }, text: '/start' } };
    const response = await worker.fetch(pedidoWebhook(env.TELEGRAM_WEBHOOK_SECRET, update), env);
    expect(response.status).toBe(200);
    expect(d1.filas('SELECT chat_id FROM suscriptores')).toEqual([{ chat_id: 55 }]);
  });
});

describe('isDryRun', () => {
  it('reconoce el valor true sin importar mayúsculas', () => {
    expect(isDryRun({ DRY_RUN: 'TRUE' })).toBe(true);
    expect(isDryRun({ DRY_RUN: 'false' })).toBe(false);
    expect(isDryRun({ DRY_RUN: '' })).toBe(false);
  });
});

describe('enrutamiento', () => {
  it('deriva /admin/* a las rutas de administración', async () => {
    const { env } = crearEnv();
    const response = await worker.fetch(new Request('https://ejemplo.test/admin/sync', { method: 'POST' }), env);
    expect(response.status).toBe(401);
  });
});

describe('punto de entrada', () => {
  it('solo exporta el manejador por defecto (Cloudflare toma las demás exportaciones como entradas)', async () => {
    const modulo = await import('../src/index');
    expect(Object.keys(modulo)).toEqual(['default']);
  });

  it('el cron de despacho no envía nada en modo de prueba', async () => {
    const { env, d1 } = crearEnv();
    await env.DB.prepare("INSERT INTO envios (chat_id, texto, created_at) VALUES ('1', 'hola', 'x')").run();
    await worker.scheduled({ cron: '* * * * *', scheduledTime: 0, noRetry() {} } as ScheduledController, env);
    expect(d1.filas('SELECT COUNT(*) AS n FROM envios')).toEqual([{ n: 1 }]);
  });
});
