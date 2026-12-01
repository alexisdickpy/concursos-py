import type { Env } from './env';
import { sincronizar } from './sync';

export const CRON_SYNC = '*/30 * * * *';

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/') {
      return new Response('Concursos PY. Servicio independiente, no oficial.\n', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    return new Response('No encontrado\n', { status: 404 });
  },

  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    if (controller.cron === CRON_SYNC) {
      const resultado = await sincronizar(env.DB);
      console.log(
        JSON.stringify({
          evento: 'sync',
          inicial: resultado.inicial,
          leidos: resultado.leidos,
          nuevos: resultado.nuevos.length,
          cambios: resultado.cambios.length,
          errores: resultado.errores,
        }),
      );
    }
  },
} satisfies ExportedHandler<Env>;
