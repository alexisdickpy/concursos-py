import { describe, expect, it, vi } from 'vitest';
import { TelegramError, crearTelegram, enviarMensaje } from '../src/telegram';

describe('crearTelegram', () => {
  it('llama a la Bot API y devuelve el resultado', async () => {
    const fetcher = vi.fn(async () => Response.json({ ok: true, result: { message_id: 1 } }));
    const telegram = crearTelegram('TOKEN', fetcher);
    await enviarMensaje(telegram, 123, 'hola', [[{ text: 'a', url: 'https://ejemplo.test' }]]);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.telegram.org/botTOKEN/sendMessage');
    expect(JSON.parse(String(init.body))).toEqual({
      chat_id: 123,
      text: 'hola',
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{ text: 'a', url: 'https://ejemplo.test' }]] },
    });
  });

  it('convierte los errores con retry_after', async () => {
    const fetcher = async () =>
      Response.json(
        { ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 7 } },
        { status: 429 },
      );
    const error = await crearTelegram('TOKEN', fetcher).llamar('sendMessage', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TelegramError);
    expect(error).toMatchObject({ codigo: 429, retryAfter: 7 });
    expect(String((error as Error).message)).not.toContain('TOKEN');
  });

  it('reconoce chats inaccesibles', () => {
    expect(new TelegramError('sendMessage', 403, 'Forbidden: bot was blocked by the user').chatInaccesible).toBe(true);
    expect(new TelegramError('sendMessage', 400, 'Bad Request: chat not found').chatInaccesible).toBe(true);
    expect(new TelegramError('sendMessage', 400, 'Bad Request: message is too long').chatInaccesible).toBe(false);
  });

  it('informa errores de red sin exponer el token', async () => {
    const fetcher = async () => {
      throw new TypeError('sin conexión');
    };
    const error = await crearTelegram('TOKEN', fetcher).llamar('getMe', {}).catch((e: unknown) => e);
    expect(error).toMatchObject({ codigo: 0 });
  });
});
