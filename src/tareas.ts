/** Tareas que corren por cron o se disparan desde las rutas de administración. */

import { encolarCambios, encolarNuevos } from './avisos';
import { leerMeta } from './db';
import { despachar } from './deliver';
import { type Env, isDryRun } from './env';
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

export async function tareaDeliver(env: Env, telegram: Telegram = telegramPara(env)): Promise<Record<string, unknown>> {
  const resultado = await despachar(env.DB, telegram, {
    canal: env.TELEGRAM_CHANNEL.trim(),
    dryRun: isDryRun(env),
  });
  const resumen = { evento: 'deliver', ...resultado };
  if (resultado.enviados + resultado.fallidos + resultado.bajas > 0) console.log(JSON.stringify(resumen));
  return resumen;
}
