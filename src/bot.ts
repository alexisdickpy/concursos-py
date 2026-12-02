/**
 * Comandos y botones del bot de Telegram. Solo atiende chats privados.
 * Las respuestas salen directo (no por la cola) porque son interactivas.
 *
 * Cada persona elige qué avisos recibe: todos los concursos nuevos, solo los de
 * las instituciones que marque, o ninguno. Además puede seguir concursos puntuales.
 */

import { darDeBaja } from './deliver';
import { AVISO_INDEPENDENCIA, CALLBACK_DEJAR, CALLBACK_SEGUIR, type Teclado, escapar, fechaLegible } from './format';
import { normalizar } from './match';
import { PORTAL_URL } from './source';
import { type Telegram, TelegramError, enviarMensaje } from './telegram';

export const MAX_INSTITUCIONES = 30;
export const MAX_SEGUIMIENTOS = 50;
export const POR_PAGINA = 10;
const REPO_URL = 'https://github.com/alexisdickpy/concursos-py';

const CALLBACK_MODO = 'modo:';
const CALLBACK_INSTITUCION = 'inst:';
const CALLBACK_PAGINA = 'pag:';
const CALLBACK_LISTO = 'listo';

export type Modo = 'todos' | 'instituciones' | 'ninguno';

/** Menú corto. /instituciones, /privacidad y /baja siguen funcionando y se explican en /ayuda. */
export const COMANDOS: readonly { command: string; description: string }[] = [
  { command: 'avisos', description: 'Elegir qué avisos recibir' },
  { command: 'siguiendo', description: 'Concursos que sigo' },
  { command: 'ayuda', description: 'Ayuda, privacidad y baja' },
];

// Tipos mínimos de la Bot API que usa el bot.
export interface Chat {
  readonly id: number;
  readonly type: string;
}
export interface MensajeEntrante {
  readonly message_id: number;
  readonly chat: Chat;
  readonly text?: string;
}
export interface CallbackQuery {
  readonly id: string;
  readonly data?: string;
  readonly message?: MensajeEntrante;
}
export interface Update {
  readonly update_id: number;
  readonly message?: MensajeEntrante;
  readonly callback_query?: CallbackQuery;
  readonly my_chat_member?: { readonly chat: Chat; readonly new_chat_member: { readonly status: string } };
}

export interface ContextoBot {
  readonly db: D1Database;
  readonly telegram: Telegram;
  readonly ahora?: Date;
}

export interface Conversacion {
  readonly db: D1Database;
  readonly telegram: Telegram;
  readonly chatId: number;
  readonly ahora: string;
  responder(texto: string, botones?: Teclado | null): Promise<void>;
  /** Reemplaza el mensaje del botón tocado; si no hay, envía uno nuevo. */
  actualizar(texto: string, botones?: Teclado | null): Promise<void>;
}

const ENLACE_PORTAL = `<a href="${PORTAL_URL}">Paraguay Concursa</a>`;

const TEXTOS = {
  bienvenida: [
    '<b>Hola. Soy el bot de Concursos PY.</b>',
    '',
    `Te aviso cada concurso público nuevo que se publica en ${ENLACE_PORTAL}. Por ahora vas a recibir todos.`,
    '',
    'Elegí abajo qué avisos querés recibir. Podés cambiarlo cuando quieras con /avisos.',
  ].join('\n'),
  ayuda: [
    '<b>Concursos PY</b>',
    `Te aviso los concursos públicos nuevos de ${ENLACE_PORTAL}.`,
    '',
    '/avisos · elegir entre todos, por institución o ninguno',
    '/instituciones · marcar las instituciones que te interesan',
    '/siguiendo · concursos que seguís',
    '/baja · borrar todos tus datos',
    '/privacidad · qué datos se guardan',
    '',
    'En cada aviso podés tocar <b>Seguir este concurso</b> para enterarte de prórrogas y cambios de estado.',
    '',
    `${AVISO_INDEPENDENCIA} Fuente Paraguay Concursa (MEF).`,
  ].join('\n'),
  privacidad: [
    '<b>Privacidad</b>',
    '',
    'Guardo solo lo necesario para avisarte. El identificador de este chat, las instituciones que elegís y los concursos que seguís. No guardo tu nombre, tu número ni tus mensajes.',
    '',
    'Con /baja borro todo al instante. Si bloqueás el bot, también borro todo.',
    '',
    `El código es abierto y se puede revisar en ${REPO_URL}`,
  ].join('\n'),
  noEntendi: 'No entendí. Escribí /ayuda para ver los comandos.',
  baja: 'Listo. Borré tu suscripción, tus instituciones y tus seguimientos. Si querés volver, escribí /start.',
  sinSeguimientos: 'No seguís ningún concurso. En cada aviso podés tocar <b>Seguir este concurso</b>.',
  limiteSeguimientos: `Llegaste al máximo de ${MAX_SEGUIMIENTOS} concursos seguidos. Dejá alguno con /siguiendo.`,
  limiteInstituciones: `Llegaste al máximo de ${MAX_INSTITUCIONES} instituciones`,
  concursoInexistente: 'No encontré ese concurso.',
  seguir: 'Listo. Te aviso las prórrogas y los cambios de estado de este concurso.',
  dejar: 'Dejaste de seguir este concurso.',
  sinInstituciones: 'Todavía no hay instituciones cargadas. Probá de nuevo más tarde.',
} as const;

export async function atenderUpdate(update: Update, contexto: ContextoBot): Promise<void> {
  const ahora = (contexto.ahora ?? new Date()).toISOString();

  if (update.my_chat_member) {
    const { chat, new_chat_member } = update.my_chat_member;
    if (chat.type === 'private' && new_chat_member.status === 'kicked') {
      await contexto.db.batch(darDeBaja(contexto.db, chat.id));
    }
    return;
  }

  if (update.callback_query) {
    const consulta = update.callback_query;
    const mensaje = consulta.message;
    if (!mensaje || mensaje.chat.type !== 'private') {
      await contexto.telegram.llamar('answerCallbackQuery', { callback_query_id: consulta.id });
      return;
    }
    await atenderBoton(conversacion(contexto, mensaje.chat.id, ahora, mensaje.message_id), consulta);
    return;
  }

  const mensaje = update.message;
  if (!mensaje || mensaje.chat.type !== 'private' || typeof mensaje.text !== 'string') return;
  await atenderTexto(conversacion(contexto, mensaje.chat.id, ahora, null), mensaje.text);
}

function conversacion(contexto: ContextoBot, chatId: number, ahora: string, mensajeId: number | null): Conversacion {
  const responder = (texto: string, botones: Teclado | null = null) =>
    enviarMensaje(contexto.telegram, chatId, texto, botones);
  return {
    db: contexto.db,
    telegram: contexto.telegram,
    chatId,
    ahora,
    responder,
    async actualizar(texto, botones = null) {
      if (mensajeId === null) return responder(texto, botones);
      try {
        await contexto.telegram.llamar('editMessageText', {
          chat_id: chatId,
          message_id: mensajeId,
          text: texto,
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
          reply_markup: { inline_keyboard: botones ?? [] },
        });
      } catch (error) {
        // Tocar dos veces el mismo botón no cambia el mensaje; no es un error.
        if (error instanceof TelegramError && /message is not modified/i.test(error.descripcion)) return;
        throw error;
      }
    },
  };
}

export function leerComando(texto: string): { comando: string; argumento: string } | null {
  const m = /^\/([a-z_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(texto.trim());
  if (!m?.[1]) return null;
  return { comando: m[1].toLowerCase(), argumento: (m[2] ?? '').trim() };
}

async function atenderTexto(c: Conversacion, texto: string): Promise<void> {
  const leido = leerComando(texto);
  if (!leido) return c.responder(TEXTOS.noEntendi);
  const { comando, argumento } = leido;

  switch (comando) {
    case 'start':
      return comandoStart(c, argumento);
    case 'avisos':
      await asegurarSuscriptor(c);
      return mostrarAvisos(c, 'responder');
    case 'instituciones':
      await asegurarSuscriptor(c);
      return mostrarInstituciones(c, 0, 'responder');
    case 'siguiendo':
      return comandoSiguiendo(c);
    case 'baja':
      await c.db.batch(darDeBaja(c.db, c.chatId));
      return c.responder(TEXTOS.baja);
    case 'privacidad':
      return c.responder(TEXTOS.privacidad);
    case 'ayuda':
    case 'help':
      return c.responder(TEXTOS.ayuda);
    default:
      return c.responder(TEXTOS.noEntendi);
  }
}

/** Crea la suscripción si no existe. Devuelve true si era nueva. */
export async function asegurarSuscriptor(c: Conversacion): Promise<boolean> {
  const resultado = await c.db
    .prepare("INSERT OR IGNORE INTO suscriptores (chat_id, modo, pausado, created_at) VALUES (?, 'todos', 0, ?)")
    .bind(c.chatId, c.ahora)
    .run();
  return resultado.meta.changes > 0;
}

/** Enlace profundo desde el canal: `t.me/<bot>?start=seguir_<id>`. */
const CARGA_SEGUIR = /^seguir_(\d{1,12})$/;

async function comandoStart(c: Conversacion, carga: string): Promise<void> {
  const nuevo = await asegurarSuscriptor(c);
  const seguir = CARGA_SEGUIR.exec(carga);
  if (seguir?.[1]) {
    const id = Number(seguir[1]);
    const resultado = await seguirConcurso(c, id);
    const titulo = await c.db.prepare('SELECT titulo FROM concursos WHERE id = ?').bind(id).first<string>('titulo');
    const detalle = resultado === TEXTOS.seguir && titulo ? `\n\n<b>${escapar(titulo)}</b>\nID ${id}` : '';
    const extra = nuevo ? '\n\nTambién te voy a avisar cada concurso nuevo. Con /avisos elegís qué recibir.' : '';
    return c.responder(`${resultado}${detalle}${extra}`);
  }
  if (nuevo) return c.responder(TEXTOS.bienvenida, botonesModo('todos'));
  return mostrarAvisos(c, 'responder');
}

// Modo de avisos

interface EstadoSuscriptor {
  readonly modo: Modo;
  readonly instituciones: number;
}

async function leerEstado(c: Conversacion): Promise<EstadoSuscriptor> {
  const [suscriptor, cantidad] = await c.db.batch<Record<string, unknown>>([
    c.db.prepare('SELECT modo, pausado FROM suscriptores WHERE chat_id = ?').bind(c.chatId),
    c.db.prepare("SELECT COUNT(*) AS n FROM filtros WHERE chat_id = ? AND tipo = 'institucion'").bind(c.chatId),
  ]);
  const fila = suscriptor?.results[0] as { modo: string; pausado: number } | undefined;
  const instituciones = Number((cantidad?.results[0] as { n: number } | undefined)?.n ?? 0);
  if (!fila || fila.pausado === 1) return { modo: 'ninguno', instituciones };
  return { modo: fila.modo === 'filtros' ? 'instituciones' : 'todos', instituciones };
}

async function guardarModo(c: Conversacion, modo: Modo): Promise<void> {
  const columnas: Record<Modo, [string, number]> = {
    todos: ['todos', 0],
    instituciones: ['filtros', 0],
    ninguno: ['todos', 1],
  };
  const [valor, pausado] = columnas[modo];
  await c.db
    .prepare('UPDATE suscriptores SET modo = ?, pausado = ? WHERE chat_id = ?')
    .bind(valor, pausado, c.chatId)
    .run();
}

function botonesModo(actual: Modo): Teclado {
  const opcion = (modo: Modo, texto: string) => [
    { text: `${actual === modo ? '✅ ' : ''}${texto}`, callback_data: `${CALLBACK_MODO}${modo}` },
  ];
  return [opcion('todos', 'Todos los concursos'), opcion('instituciones', 'Por institución'), opcion('ninguno', 'Ninguno')];
}

function describirEstado(estado: EstadoSuscriptor): string {
  switch (estado.modo) {
    case 'todos':
      return 'Ahora recibís <b>todos</b> los concursos nuevos.';
    case 'ninguno':
      return 'Ahora <b>no recibís ningún aviso</b>.';
    case 'instituciones':
      if (estado.instituciones === 0) {
        return 'Elegiste recibir por institución, pero <b>no marcaste ninguna</b>. Usá /instituciones.';
      }
      return `Ahora recibís solo los concursos de <b>${estado.instituciones} ${
        estado.instituciones === 1 ? 'institución' : 'instituciones'
      }</b>. Las cambiás con /instituciones.`;
  }
}

async function mostrarAvisos(c: Conversacion, forma: 'responder' | 'actualizar'): Promise<void> {
  const estado = await leerEstado(c);
  const texto = `<b>Tus avisos</b>\n\n${describirEstado(estado)}\n\nElegí una opción.`;
  return c[forma](texto, botonesModo(estado.modo));
}

async function elegirModo(c: Conversacion, modo: string): Promise<string> {
  await asegurarSuscriptor(c);
  if (modo === 'todos' || modo === 'ninguno') {
    await guardarModo(c, modo);
    await mostrarAvisos(c, 'actualizar');
    return modo === 'todos' ? 'Vas a recibir todos los concursos' : 'No vas a recibir avisos';
  }
  if (modo === 'instituciones') {
    await guardarModo(c, 'instituciones');
    await mostrarInstituciones(c, 0, 'actualizar');
    return 'Marcá las instituciones que te interesan';
  }
  return 'Opción no disponible';
}

// Instituciones

/** Identificador corto y estable de una institución para usar en botones (máximo 64 bytes). */
export function claveInstitucion(nombre: string): string {
  let hash = 0x811c9dc5;
  for (const caracter of normalizar(nombre)) {
    hash ^= caracter.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

async function listaInstituciones(c: Conversacion): Promise<string[]> {
  const filas = await c.db
    .prepare('SELECT DISTINCT institucion FROM concursos ORDER BY institucion')
    .all<{ institucion: string }>();
  // Varios nombres pueden normalizarse igual (por ejemplo, con y sin tilde); se muestra uno.
  const vistos = new Set<string>();
  return filas.results
    .map((f) => f.institucion)
    .filter((nombre) => {
      const clave = normalizar(nombre);
      if (vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    });
}

async function elegidas(c: Conversacion): Promise<Set<string>> {
  const filas = await c.db
    .prepare("SELECT valor FROM filtros WHERE chat_id = ? AND tipo = 'institucion'")
    .bind(c.chatId)
    .all<{ valor: string }>();
  return new Set(filas.results.map((f) => f.valor));
}

export function totalPaginas(cantidad: number): number {
  return Math.max(1, Math.ceil(cantidad / POR_PAGINA));
}

async function mostrarInstituciones(c: Conversacion, pagina: number, forma: 'responder' | 'actualizar'): Promise<void> {
  const todas = await listaInstituciones(c);
  if (todas.length === 0) return c[forma](TEXTOS.sinInstituciones);
  const marcadas = await elegidas(c);
  const paginas = totalPaginas(todas.length);
  const actual = Math.min(Math.max(pagina, 0), paginas - 1);
  const visibles = todas.slice(actual * POR_PAGINA, (actual + 1) * POR_PAGINA);

  const botones: { text: string; callback_data: string }[][] = visibles.map((nombre) => [
    {
      text: `${marcadas.has(normalizar(nombre)) ? '✅ ' : ''}${nombre}`,
      callback_data: `${CALLBACK_INSTITUCION}${claveInstitucion(nombre)}:${actual}`,
    },
  ]);
  const navegacion: { text: string; callback_data: string }[] = [];
  if (actual > 0) navegacion.push({ text: '« Anterior', callback_data: `${CALLBACK_PAGINA}${actual - 1}` });
  if (actual < paginas - 1) navegacion.push({ text: 'Siguiente »', callback_data: `${CALLBACK_PAGINA}${actual + 1}` });
  if (navegacion.length > 0) botones.push(navegacion);
  botones.push([{ text: 'Listo', callback_data: CALLBACK_LISTO }]);

  const texto = [
    '<b>Elegí las instituciones</b>',
    '',
    'Tocá una para marcarla o desmarcarla. Vas a recibir los concursos de las que tengan ✅.',
    '',
    `Marcadas ${marcadas.size} · Página ${actual + 1} de ${paginas}`,
  ].join('\n');
  return c[forma](texto, botones);
}

async function alternarInstitucion(c: Conversacion, datos: string): Promise<string> {
  const [clave, paginaTexto] = datos.split(':');
  const pagina = Number(paginaTexto) || 0;
  const nombre = (await listaInstituciones(c)).find((n) => claveInstitucion(n) === clave);
  if (!nombre) return 'No encontré esa institución';
  await asegurarSuscriptor(c);
  const valor = normalizar(nombre);
  const marcadas = await elegidas(c);

  let aviso: string;
  if (marcadas.has(valor)) {
    await c.db
      .prepare("DELETE FROM filtros WHERE chat_id = ? AND tipo = 'institucion' AND valor = ?")
      .bind(c.chatId, valor)
      .run();
    aviso = 'Institución quitada';
  } else {
    if (marcadas.size >= MAX_INSTITUCIONES) return TEXTOS.limiteInstituciones;
    await c.db
      .prepare("INSERT OR IGNORE INTO filtros (chat_id, tipo, valor, etiqueta) VALUES (?, 'institucion', ?, ?)")
      .bind(c.chatId, valor, nombre)
      .run();
    aviso = 'Institución agregada';
  }
  await guardarModo(c, 'instituciones');
  await mostrarInstituciones(c, pagina, 'actualizar');
  return aviso;
}

// Seguimientos

export async function seguirConcurso(c: Conversacion, concursoId: number): Promise<string> {
  const titulo = await c.db.prepare('SELECT titulo FROM concursos WHERE id = ?').bind(concursoId).first<string>('titulo');
  if (titulo === null) return TEXTOS.concursoInexistente;
  await asegurarSuscriptor(c);
  const cantidad =
    (await c.db.prepare('SELECT COUNT(*) AS n FROM seguimientos WHERE chat_id = ?').bind(c.chatId).first<number>('n')) ?? 0;
  if (cantidad >= MAX_SEGUIMIENTOS) return TEXTOS.limiteSeguimientos;
  await c.db
    .prepare('INSERT OR IGNORE INTO seguimientos (chat_id, concurso_id, created_at) VALUES (?, ?, ?)')
    .bind(c.chatId, concursoId, c.ahora)
    .run();
  return TEXTOS.seguir;
}

async function dejarDeSeguir(c: Conversacion, concursoId: number): Promise<string> {
  await c.db.prepare('DELETE FROM seguimientos WHERE chat_id = ? AND concurso_id = ?').bind(c.chatId, concursoId).run();
  return TEXTOS.dejar;
}

async function comandoSiguiendo(c: Conversacion): Promise<void> {
  const filas = await c.db
    .prepare(
      `SELECT c.id, c.titulo, c.estado, c.fin_postulacion FROM seguimientos s JOIN concursos c ON c.id = s.concurso_id
       WHERE s.chat_id = ? ORDER BY c.id`,
    )
    .bind(c.chatId)
    .all<{ id: number; titulo: string; estado: string; fin_postulacion: string | null }>();
  if (filas.results.length === 0) return c.responder(TEXTOS.sinSeguimientos);
  const lineas = filas.results.map(
    (f) => `• <b>${escapar(f.titulo)}</b>\nID ${f.id} · ${escapar(f.estado)} · cierra ${fechaLegible(f.fin_postulacion)}`,
  );
  const botones = filas.results.map((f) => [{ text: `Dejar de seguir ID ${f.id}`, callback_data: `${CALLBACK_DEJAR}${f.id}` }]);
  return c.responder(`<b>Concursos que seguís</b>\n\n${lineas.join('\n\n')}`, botones);
}

// Botones

async function atenderBoton(c: Conversacion, consulta: CallbackQuery): Promise<void> {
  const datos = consulta.data ?? '';
  let aviso: string;
  if (datos.startsWith(CALLBACK_SEGUIR)) {
    aviso = await conId(datos, CALLBACK_SEGUIR, (id) => seguirConcurso(c, id));
  } else if (datos.startsWith(CALLBACK_DEJAR)) {
    aviso = await conId(datos, CALLBACK_DEJAR, (id) => dejarDeSeguir(c, id));
  } else if (datos.startsWith(CALLBACK_MODO)) {
    aviso = await elegirModo(c, datos.slice(CALLBACK_MODO.length));
  } else if (datos.startsWith(CALLBACK_INSTITUCION)) {
    aviso = await alternarInstitucion(c, datos.slice(CALLBACK_INSTITUCION.length));
  } else if (datos.startsWith(CALLBACK_PAGINA)) {
    await mostrarInstituciones(c, Number(datos.slice(CALLBACK_PAGINA.length)) || 0, 'actualizar');
    aviso = '';
  } else if (datos === CALLBACK_LISTO) {
    await mostrarAvisos(c, 'actualizar');
    aviso = 'Listo';
  } else {
    aviso = 'Opción no disponible';
  }
  await c.telegram.llamar('answerCallbackQuery', {
    callback_query_id: consulta.id,
    ...(aviso ? { text: quitarEtiquetas(aviso) } : {}),
  });
}

async function conId(datos: string, prefijo: string, accion: (id: number) => Promise<string>): Promise<string> {
  const id = Number(datos.slice(prefijo.length));
  return Number.isSafeInteger(id) && id > 0 ? accion(id) : 'Opción no disponible';
}

function quitarEtiquetas(texto: string): string {
  return texto.replace(/<[^>]*>/g, '').slice(0, 190);
}
