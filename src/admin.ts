/**
 * Rutas de administración. Solo POST con `Authorization: Bearer <ADMIN_TOKEN>`.
 *
 * - /admin/sync              lee el portal ahora
 * - /admin/deliver           despacha un lote de la cola
 * - /admin/webhook           registra webhook, comandos y descripción; guarda el usuario del bot
 * - /admin/publicar-abiertos encola al canal los concursos abiertos (lanzamiento, una sola vez)
 */

import { insertarEnvio } from './avisos';
import { COMANDOS } from './bot';
import { COLUMNAS_CONCURSO, type FilaConcurso, desdeFila, ejecutarEnLotes, guardarMeta, leerMeta } from './db';
import type { Env } from './env';
import { AVISO_INDEPENDENCIA, mensajeConcurso } from './format';
import { igualSeguro } from './seguridad';
import { type Fetcher, PORTAL_URL } from './source';
import { tareaDeliver, tareaSync, telegramPara } from './tareas';
import type { Telegram } from './telegram';

export const RUTA_WEBHOOK = '/telegram/webhook';

export interface DependenciasAdmin {
  readonly telegram?: Telegram;
  readonly fetcher?: Fetcher;
  readonly ahora?: Date;
}

export async function atenderAdmin(request: Request, env: Env, deps: DependenciasAdmin = {}): Promise<Response> {
  if (!env.ADMIN_TOKEN) return json({ error: 'ADMIN_TOKEN no configurado' }, 503);
  const autorizacion = request.headers.get('Authorization') ?? '';
  const token = autorizacion.startsWith('Bearer ') ? autorizacion.slice('Bearer '.length) : '';
  if (!igualSeguro(token, env.ADMIN_TOKEN)) return json({ error: 'No autorizado' }, 401);
  if (request.method !== 'POST') return json({ error: 'Usá POST' }, 405, { Allow: 'POST' });

  const url = new URL(request.url);
  const telegram = deps.telegram ?? telegramPara(env);
  try {
    switch (url.pathname) {
      case '/admin/sync':
        return json(await tareaSync(env, deps.fetcher));
      case '/admin/deliver':
        return json(await tareaDeliver(env, telegram));
      case '/admin/webhook':
        return json(await registrarWebhook(env, telegram, url.origin));
      case '/admin/publicar-abiertos':
        return await publicarAbiertos(env, url.searchParams.get('forzar') === '1', deps.ahora ?? new Date());
      default:
        return json({ error: 'No encontrado' }, 404);
    }
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : String(error);
    console.error(JSON.stringify({ evento: 'admin_error', ruta: url.pathname, error: mensaje }));
    return json({ error: mensaje }, 500);
  }
}

async function registrarWebhook(env: Env, telegram: Telegram, origen: string): Promise<Record<string, unknown>> {
  if (!env.TELEGRAM_WEBHOOK_SECRET) throw new Error('TELEGRAM_WEBHOOK_SECRET no configurado');
  const webhook = `${origen}${RUTA_WEBHOOK}`;
  await telegram.llamar('setWebhook', {
    url: webhook,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ['message', 'callback_query', 'my_chat_member'],
  });
  await telegram.llamar('setMyCommands', { commands: COMANDOS });
  await telegram.llamar('setMyShortDescription', {
    short_description: `Avisos de concursos públicos de Paraguay. ${AVISO_INDEPENDENCIA}`,
  });
  // La descripción no admite formato; Telegram vuelve clickeable la dirección escrita completa.
  await telegram.llamar('setMyDescription', {
    description:
      `Te aviso cada concurso público nuevo publicado en Paraguay Concursa (${PORTAL_URL}), ` +
      `con la opción de elegir instituciones. ${AVISO_INDEPENDENCIA}`,
  });
  const yo = await telegram.llamar<{ username?: string }>('getMe', {});
  if (yo.username) await env.DB.batch([guardarMeta(env.DB, 'bot_username', yo.username)]);
  return { evento: 'webhook', webhook, bot: yo.username ?? null };
}

async function publicarAbiertos(env: Env, forzar: boolean, ahora: Date): Promise<Response> {
  const canal = env.TELEGRAM_CHANNEL.trim();
  if (!canal) return json({ error: 'TELEGRAM_CHANNEL no configurado' }, 400);
  const anterior = await leerMeta(env.DB, 'lanzamiento');
  if (anterior && !forzar) {
    return json({ error: `Ya se publicó el ${anterior}. Agregá ?forzar=1 para repetir.` }, 409);
  }
  const filas = await env.DB
    .prepare(`SELECT ${COLUMNAS_CONCURSO} FROM concursos WHERE stage = 'ps' ORDER BY id`)
    .all<FilaConcurso>();
  const botUsername = await leerMeta(env.DB, 'bot_username');
  const fecha = ahora.toISOString();
  const sentencias = filas.results.map((fila) => {
    const concurso = desdeFila(fila);
    return insertarEnvio(env.DB, canal, mensajeConcurso(concurso, 'canal', botUsername), concurso.id, fecha);
  });
  sentencias.push(guardarMeta(env.DB, 'lanzamiento', fecha));
  await ejecutarEnLotes(env.DB, sentencias);
  return json({ evento: 'publicar_abiertos', encolados: filas.results.length });
}

function json(cuerpo: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}
