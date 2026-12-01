/** Telegram falso: registra llamadas y permite simular errores por chat. */
import { TelegramError, type Telegram } from '../../src/telegram';

export interface Llamada {
  readonly metodo: string;
  readonly parametros: Record<string, unknown>;
}

export function telegramFalso(
  responder: (llamada: Llamada) => unknown = () => true,
): Telegram & { llamadas: Llamada[]; textos: (chatId?: string | number) => string[] } {
  const llamadas: Llamada[] = [];
  return {
    llamadas,
    async llamar<T>(metodo: string, parametros: Readonly<Record<string, unknown>>): Promise<T> {
      const llamada = { metodo, parametros: { ...parametros } };
      llamadas.push(llamada);
      return responder(llamada) as T;
    },
    textos(chatId) {
      return llamadas
        .filter((l) => l.metodo === 'sendMessage' && (chatId === undefined || String(l.parametros['chat_id']) === String(chatId)))
        .map((l) => String(l.parametros['text']));
    },
  };
}

export function errorTelegram(codigo: number, descripcion: string, retryAfter: number | null = null): TelegramError {
  return new TelegramError('sendMessage', codigo, descripcion, retryAfter);
}
