import { RUTA_WEBHOOK } from './admin';
import { type Update, atenderUpdate } from './bot';
import type { Env } from './env';
import { igualSeguro } from './seguridad';
import { telegramPara } from './tareas';

export { RUTA_WEBHOOK };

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
