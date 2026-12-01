import { RUTA_WEBHOOK, atenderAdmin } from './admin';
import { atenderApi } from './api';
import { type Update, atenderUpdate } from './bot';
import type { Env } from './env';
import { igualSeguro } from './seguridad';
import { tareaDeliver, tareaSync, telegramPara } from './tareas';

export { RUTA_WEBHOOK };
export const CRON_SYNC = '*/30 * * * *';
export const CRON_DELIVER = '* * * * *';

/** Atiende una actualización de Telegram. Siempre responde 200 salvo que falle la validación. */
export async function webhook(request: Request, env: Env): Promise<Response> {
  const secreto = request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '';
  if (!igualSeguro(secreto, env.TELEGRAM_WEBHOOK_SECRET)) return new Response('No autorizado\n', { status: 401 });
  let update: Update;
  try {
    update = (await request.json()) as Update;
  } catch {
    return new Response('Solicitud inválida\n', { status: 400 });
  }
  try {
    await atenderUpdate(update, { db: env.DB, telegram: telegramPara(env) });
  } catch (error) {
    // Telegram reintenta si no recibe 200; se registra el error sin datos del chat.
    console.error(JSON.stringify({ evento: 'webhook_error', error: error instanceof Error ? error.message : String(error) }));
  }
  return new Response('ok');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === RUTA_WEBHOOK) return webhook(request, env);
    if (url.pathname.startsWith('/admin/')) return atenderAdmin(request, env);
    if (url.pathname.startsWith('/api/')) return atenderApi(request, env.DB);
    if (request.method === 'GET' && url.pathname === '/') {
      return new Response('Concursos PY. Servicio independiente, no oficial.\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    return new Response('No encontrado\n', { status: 404 });
  },

  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    if (controller.cron === CRON_SYNC) await tareaSync(env);
    if (controller.cron === CRON_DELIVER) await tareaDeliver(env);
  },
} satisfies ExportedHandler<Env>;
