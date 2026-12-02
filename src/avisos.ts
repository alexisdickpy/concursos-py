/** Arma la cola de envíos a partir de lo que detectó la sincronización. */

import { type ConcursoGuardado, ejecutarEnLotes, enGrupos, marcadores } from './db';
import { type Mensaje, mensajeCambios, mensajeConcurso } from './format';
import { coincideInstitucion } from './match';
import type { Cambio } from './sync';

export interface OpcionesAvisos {
  /** Usuario o ID del canal. Vacío desactiva los avisos al canal. */
  readonly canal: string;
  readonly botUsername: string | null;
  readonly ahora?: Date;
}

interface Suscriptor {
  readonly chatId: number;
  /** null: recibe todos. Con valor: solo las instituciones elegidas (normalizadas). */
  readonly instituciones: Set<string> | null;
}

export function insertarEnvio(
  db: D1Database,
  chatId: string | number,
  mensaje: Mensaje,
  concursoId: number | null,
  ahora: string,
): D1PreparedStatement {
  return db
    .prepare('INSERT INTO envios (chat_id, texto, concurso_id, botones, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(
      String(chatId),
      mensaje.texto,
      concursoId,
      mensaje.botones ? JSON.stringify(mensaje.botones) : null,
      ahora,
    );
}

/** Encola cada concurso nuevo al canal y a cada suscriptor activo que lo quiera recibir. */
export async function encolarNuevos(
  db: D1Database,
  nuevos: readonly ConcursoGuardado[],
  opciones: OpcionesAvisos,
): Promise<number> {
  if (nuevos.length === 0) return 0;
  const ahora = (opciones.ahora ?? new Date()).toISOString();
  const canal = opciones.canal.trim();
  const suscriptores = await suscriptoresActivos(db);
  const sentencias: D1PreparedStatement[] = [];

  for (const concurso of nuevos) {
    if (canal) {
      sentencias.push(insertarEnvio(db, canal, mensajeConcurso(concurso, 'canal', opciones.botUsername), concurso.id, ahora));
    }
    const privado = mensajeConcurso(concurso, 'privado', opciones.botUsername);
    for (const s of suscriptores) {
      if (s.instituciones === null || coincideInstitucion(s.instituciones, concurso)) {
        sentencias.push(insertarEnvio(db, s.chatId, privado, concurso.id, ahora));
      }
    }
  }

  await ejecutarEnLotes(db, sentencias);
  return sentencias.length;
}

async function suscriptoresActivos(db: D1Database): Promise<Suscriptor[]> {
  const [suscriptores, filtros] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT chat_id, modo FROM suscriptores WHERE pausado = 0'),
    db.prepare(
      `SELECT f.chat_id, f.valor FROM filtros f JOIN suscriptores s USING (chat_id)
       WHERE s.pausado = 0 AND s.modo = 'filtros' AND f.tipo = 'institucion'`,
    ),
  ]);
  const porChat = new Map<number, Suscriptor>();
  for (const fila of (suscriptores?.results ?? []) as { chat_id: number; modo: string }[]) {
    porChat.set(fila.chat_id, { chatId: fila.chat_id, instituciones: fila.modo === 'filtros' ? new Set() : null });
  }
  for (const fila of (filtros?.results ?? []) as { chat_id: number; valor: string }[]) {
    porChat.get(fila.chat_id)?.instituciones?.add(fila.valor);
  }
  // Sin instituciones marcadas recibe todos (la opción por defecto).
  return [...porChat.values()].map((s) =>
    s.instituciones !== null && s.instituciones.size === 0 ? { ...s, instituciones: null } : s,
  );
}

/** Encola, a quien sigue cada concurso y no pausó los avisos, un mensaje con sus cambios. */
export async function encolarCambios(
  db: D1Database,
  cambios: readonly Cambio[],
  opciones: { readonly ahora?: Date } = {},
): Promise<number> {
  if (cambios.length === 0) return 0;
  const ahora = (opciones.ahora ?? new Date()).toISOString();
  const porConcurso = new Map<number, Cambio[]>();
  for (const cambio of cambios) {
    const lista = porConcurso.get(cambio.concurso.id) ?? [];
    lista.push(cambio);
    porConcurso.set(cambio.concurso.id, lista);
  }

  const ids = [...porConcurso.keys()];
  const seguidores = new Map<number, number[]>();
  for (const grupo of enGrupos(ids)) {
    const filas = await db
      .prepare(
        `SELECT s.concurso_id, s.chat_id FROM seguimientos s JOIN suscriptores u USING (chat_id)
         WHERE u.pausado = 0 AND s.concurso_id IN (${marcadores(grupo.length)})`,
      )
      .bind(...grupo)
      .all<{ concurso_id: number; chat_id: number }>();
    for (const fila of filas.results) {
      seguidores.set(fila.concurso_id, [...(seguidores.get(fila.concurso_id) ?? []), fila.chat_id]);
    }
  }

  const sentencias: D1PreparedStatement[] = [];
  for (const [id, lista] of porConcurso) {
    const chats = seguidores.get(id) ?? [];
    const primero = lista[0];
    if (chats.length === 0 || !primero) continue;
    const mensaje = mensajeCambios(primero.concurso, lista);
    for (const chatId of chats) sentencias.push(insertarEnvio(db, chatId, mensaje, id, ahora));
  }
  await ejecutarEnLotes(db, sentencias);
  return sentencias.length;
}
