import { encolarNuevos } from './avisos';
import { leerMeta } from './db';
import { despachar } from './deliver';
import { type Env, isDryRun } from './env';
import { sincronizar } from './sync';
import { type Telegram, crearTelegram, crearTelegramSimulado } from './telegram';

export const CRON_SYNC = '*/30 * * * *';
export const CRON_DELIVER = '* * * * *';

export function telegramPara(env: Env): Telegram {
  return isDryRun(env) ? crearTelegramSimulado() : crearTelegram(env.TELEGRAM_BOT_TOKEN);
}

export async function tareaSync(env: Env): Promise<Record<string, unknown>> {
  const resultado = await sincronizar(env.DB);
  const encolados = await encolarNuevos(env.DB, resultado.nuevos, {
    canal: env.TELEGRAM_CHANNEL,
    botUsername: await leerMeta(env.DB, 'bot_username'),
  });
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
    if (controller.cron === CRON_SYNC) await tareaSync(env);
    if (controller.cron === CRON_DELIVER) await tareaDeliver(env);
  },
} satisfies ExportedHandler<Env>;
