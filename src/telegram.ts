/** Cliente mínimo de la Bot API de Telegram. Nunca registra el token ni los chats. */

import type { Teclado } from './format';
import type { Fetcher } from './source';

const API_URL = 'https://api.telegram.org';
const TIMEOUT_MS = 10_000;

export class TelegramError extends Error {
  override readonly name = 'TelegramError';

  constructor(
    readonly metodo: string,
    readonly codigo: number,
    readonly descripcion: string,
    readonly retryAfter: number | null = null,
  ) {
    super(`Telegram ${metodo}: ${codigo} ${descripcion}`);
  }

  /** El chat ya no acepta mensajes del bot (bloqueado, borrado o inexistente). */
  get chatInaccesible(): boolean {
    if (this.codigo === 403) return true;
    return this.codigo === 400 && /chat not found|user is deactivated|bot was kicked/i.test(this.descripcion);
  }
}

export interface Telegram {
  llamar<T>(metodo: string, parametros: Readonly<Record<string, unknown>>): Promise<T>;
}

interface RespuestaApi<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
  parameters?: { retry_after?: number };
}

export function crearTelegram(token: string, fetcher: Fetcher = fetch): Telegram {
  return {
    async llamar<T>(metodo: string, parametros: Readonly<Record<string, unknown>>): Promise<T> {
      let response: Response;
      try {
        response = await fetcher(`${API_URL}/bot${token}/${metodo}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parametros),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (error) {
        throw new TelegramError(metodo, 0, error instanceof Error ? error.message : 'error de red');
      }
      let cuerpo: RespuestaApi<T>;
      try {
        cuerpo = (await response.json()) as RespuestaApi<T>;
      } catch {
        throw new TelegramError(metodo, response.status, 'respuesta no válida');
      }
      if (!cuerpo.ok || cuerpo.result === undefined) {
        throw new TelegramError(
          metodo,
          cuerpo.error_code ?? response.status,
          cuerpo.description ?? 'error desconocido',
          cuerpo.parameters?.retry_after ?? null,
        );
      }
      return cuerpo.result;
    },
  };
}

/** Cliente que no envía nada: para `DRY_RUN=true`. Registra solo el método. */
export function crearTelegramSimulado(): Telegram {
  return {
    async llamar<T>(metodo: string): Promise<T> {
      console.log(JSON.stringify({ evento: 'telegram_simulado', metodo }));
      return (metodo === 'getMe' ? { username: 'bot_simulado' } : true) as T;
    },
  };
}

export async function enviarMensaje(
  telegram: Telegram,
  chatId: string | number,
  texto: string,
  botones: Teclado | null,
): Promise<void> {
  await telegram.llamar('sendMessage', {
    chat_id: chatId,
    text: texto,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...(botones ? { reply_markup: { inline_keyboard: botones } } : {}),
  });
}
