import type { Env } from './env';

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
} satisfies ExportedHandler<Env>;
