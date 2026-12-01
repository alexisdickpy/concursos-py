/**
 * Punto de entrada del Worker. Solo exporta el manejador por defecto: Cloudflare
 * interpreta cualquier otra exportación como un punto de entrada adicional.
 */
import { atenderAdmin } from './admin';
import { atenderApi } from './api';
import type { Env } from './env';
import { CRON_DELIVER, CRON_SYNC, tareaDeliver, tareaSync } from './tareas';
import { RUTA_WEBHOOK, webhook } from './webhook';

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
