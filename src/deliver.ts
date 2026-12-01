/**
 * Despacho de la cola de envíos.
 *
 * Cada ejecución envía hasta 25 mensajes, con tope por chat para respetar los límites
 * de Telegram. Ante `retry_after` corta y deja el resto para la próxima. Si un chat
 * privado bloqueó al bot, lo da de baja y borra sus datos. Tras 5 intentos fallidos
 * descarta el mensaje.
 */

import { ejecutarEnLotes } from './db';
import type { Teclado } from './format';
import { TelegramError, type Telegram, enviarMensaje } from './telegram';

export const LOTE = 25;
export const MAX_INTENTOS = 5;
/** Telegram admite unos 20 mensajes por minuto en un mismo canal. */
const TOPE_CANAL = 15;
const TOPE_PRIVADO = 5;
const VENTANA = 200;

export interface OpcionesDespacho {
  readonly canal: string;
  readonly dryRun: boolean;
  readonly lote?: number;
}

export interface ResultadoDespacho {
  readonly enviados: number;
  readonly fallidos: number;
  readonly descartados: number;
  readonly bajas: number;
  readonly pausado: boolean;
}

interface FilaEnvio {
  id: number;
  chat_id: string;
  texto: string;
  botones: string | null;
  intentos: number;
}

export async function despachar(
  db: D1Database,
  telegram: Telegram,
  opciones: OpcionesDespacho,
): Promise<ResultadoDespacho> {
  const pendientes = await db
    .prepare('SELECT id, chat_id, texto, botones, intentos FROM envios ORDER BY id LIMIT ?')
    .bind(VENTANA)
    .all<FilaEnvio>();
  const lote = elegirLote(pendientes.results, opciones.canal, opciones.lote ?? LOTE);

  if (opciones.dryRun) {
    console.log(JSON.stringify({ evento: 'despacho_simulado', mensajes: lote.length }));
    return { enviados: 0, fallidos: 0, descartados: 0, bajas: 0, pausado: false };
  }

  const sentencias: D1PreparedStatement[] = [];
  const chatsDadosDeBaja = new Set<string>();
  let enviados = 0;
  let fallidos = 0;
  let descartados = 0;
  let pausado = false;

  for (const envio of lote) {
    if (chatsDadosDeBaja.has(envio.chat_id)) continue;
    try {
      await enviarMensaje(telegram, envio.chat_id, envio.texto, leerBotones(envio.botones));
      sentencias.push(db.prepare('DELETE FROM envios WHERE id = ?').bind(envio.id));
      enviados++;
    } catch (error) {
      if (error instanceof TelegramError && error.retryAfter !== null) {
        pausado = true;
        break;
      }
      if (error instanceof TelegramError && error.chatInaccesible && envio.chat_id !== opciones.canal) {
        chatsDadosDeBaja.add(envio.chat_id);
        sentencias.push(...darDeBaja(db, envio.chat_id));
        continue;
      }
      fallidos++;
      if (envio.intentos + 1 >= MAX_INTENTOS) {
        descartados++;
        sentencias.push(db.prepare('DELETE FROM envios WHERE id = ?').bind(envio.id));
      } else {
        sentencias.push(db.prepare('UPDATE envios SET intentos = intentos + 1 WHERE id = ?').bind(envio.id));
      }
      console.error(
        JSON.stringify({ evento: 'envio_fallido', error: error instanceof Error ? error.message : String(error) }),
      );
    }
  }

  await ejecutarEnLotes(db, sentencias);
  return { enviados, fallidos, descartados, bajas: chatsDadosDeBaja.size, pausado };
}

function elegirLote(filas: readonly FilaEnvio[], canal: string, tamano: number): FilaEnvio[] {
  const porChat = new Map<string, number>();
  const lote: FilaEnvio[] = [];
  for (const fila of filas) {
    if (lote.length >= tamano) break;
    const tope = fila.chat_id === canal ? TOPE_CANAL : TOPE_PRIVADO;
    const usados = porChat.get(fila.chat_id) ?? 0;
    if (usados >= tope) continue;
    porChat.set(fila.chat_id, usados + 1);
    lote.push(fila);
  }
  return lote;
}

function leerBotones(json: string | null): Teclado | null {
  return json ? (JSON.parse(json) as Teclado) : null;
}

/** Borra todo lo de un chat privado: suscripción, filtros, seguimientos y mensajes pendientes. */
export function darDeBaja(db: D1Database, chatId: string | number): D1PreparedStatement[] {
  const id = String(chatId);
  const sentencias = [db.prepare('DELETE FROM envios WHERE chat_id = ?').bind(id)];
  if (/^\d+$/.test(id)) {
    const numero = Number(id);
    sentencias.push(
      db.prepare('DELETE FROM seguimientos WHERE chat_id = ?').bind(numero),
      db.prepare('DELETE FROM filtros WHERE chat_id = ?').bind(numero),
      db.prepare('DELETE FROM suscriptores WHERE chat_id = ?').bind(numero),
    );
  }
  return sentencias;
}
