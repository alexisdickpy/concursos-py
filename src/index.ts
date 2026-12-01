import { encolarCambios, encolarNuevos } from './avisos';
import { type Update, atenderUpdate } from './bot';
import { leerMeta } from './db';
import { despachar } from './deliver';
import { type Env, isDryRun } from './env';
import { igualSeguro } from './seguridad';
import type { Fetcher } from './source';
import { sincronizar } from './sync';
import { type Telegram, crearTelegram, crearTelegramSimulado } from './telegram';

export const CRON_SYNC = '*/30 * * * *';
export const CRON_DELIVER = '* * * * *';

export function telegramPara(env: Env): Telegram {
  return isDryRun(env) ? crearTelegramSimulado() : crearTelegram(env.TELEGRAM_BOT_TOKEN);
}

export async function tareaSync(env: Env, fetcher?: Fetcher): Promise<Record<string, unknown>> {
  const resultado = await sincronizar(env.DB, fetcher ? { fetcher } : {});
  const encolados =
    (await encolarNuevos(env.DB, resultado.nuevos, {
      canal: env.TELEGRAM_CHANNEL,
      botUsername: await leerMeta(env.DB, 'bot_username'),
    })) + (await encolarCambios(env.DB, resultado.cambios));
  const resumen = {
    evento: 'sync',
    inicial: resultado.inicial,
    leidos: resultado.leidos,
    nuevos: resultado.nuevos.length,
    cambios: resultado.cambios.length,
    encolados,
    errores: resultado.errores,
  };
  console.log(JSON.stringify(resumen));
  return resumen;
}

export async function tareaDeliver(env: Env): Promise<Record<string, unknown>> {
  const resultado = await despachar(env.DB, telegramPara(env), {
    canal: env.TELEGRAM_CHANNEL.trim(),
    dryRun: isDryRun(env),
  });
  const resumen = { evento: 'deliver', ...resultado };
  if (resultado.enviados + resultado.fallidos + resultado.bajas > 0) console.log(JSON.stringify(resumen));
  return resumen;
}

export const RUTA_WEBHOOK = '/telegram/webhook';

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
