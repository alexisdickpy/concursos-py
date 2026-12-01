/**
 * Comandos y botones del bot de Telegram. Solo atiende chats privados.
 * Las respuestas salen directo (no por la cola) porque son interactivas.
 */

import { darDeBaja } from './deliver';
import { AVISO_INDEPENDENCIA, CALLBACK_DEJAR, CALLBACK_SEGUIR, type Teclado, escapar, fechaLegible } from './format';
import { normalizar } from './match';
import { type Telegram, enviarMensaje } from './telegram';

export const MAX_FILTROS = 15;
export const MAX_SEGUIMIENTOS = 50;
export const MAX_INSTITUCIONES = 8;
const MIN_PALABRA = 2;
const MAX_PALABRA = 40;
const REPO_URL = 'https://github.com/alexisdickpy/concursos-py';

const CALLBACK_INSTITUCION = 'inst:';
const CALLBACK_QUITAR = 'quitar:';

export const COMANDOS: readonly { command: string; description: string }[] = [
  { command: 'start', description: 'Suscribirme a los avisos' },
  { command: 'palabra', description: 'Recibir solo concursos con una palabra' },
  { command: 'institucion', description: 'Elegir una institución' },
  { command: 'filtros', description: 'Ver y quitar mis filtros' },
  { command: 'todos', description: 'Volver a recibir todos los concursos' },
  { command: 'siguiendo', description: 'Concursos que sigo' },
  { command: 'pausa', description: 'Pausar los avisos' },
  { command: 'reanudar', description: 'Retomar los avisos' },
  { command: 'baja', description: 'Borrar todos mis datos' },
  { command: 'privacidad', description: 'Qué datos se guardan' },
  { command: 'ayuda', description: 'Cómo usar el bot' },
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
}

const TEXTOS = {
  bienvenida: [
    '<b>Hola. Soy el bot de Concursos PY.</b>',
    '',
    'Te aviso cada concurso público nuevo que se publica en Paraguay Concursa. Por ahora vas a recibir todos.',
    '',
    'Si preferís solo algunos, usá /palabra o /institucion. Con /ayuda ves todo lo que podés hacer.',
    '',
    AVISO_INDEPENDENCIA,
  ].join('\n'),
  yaSuscripto: 'Ya estás suscripto. Con /ayuda ves todo lo que podés hacer.',
  ayuda: [
    '<b>Concursos PY</b>',
    'Te aviso los concursos públicos nuevos de Paraguay Concursa.',
    '',
    '/palabra <i>texto</i> · recibir solo los que contengan esa palabra',
    '/institucion <i>nombre</i> · elegir una institución',
    '/filtros · ver y quitar tus filtros',
    '/todos · volver a recibir todo',
    '/siguiendo · concursos que seguís',
    '/pausa y /reanudar · pausar o retomar los avisos',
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
    'Guardo solo lo necesario para avisarte. El identificador de este chat, los filtros que elegís y los concursos que seguís. No guardo tu nombre, tu número ni tus mensajes.',
    '',
    'Con /baja borro todo al instante. Si bloqueás el bot, también borro todo.',
    '',
    `El código es abierto y se puede revisar en ${REPO_URL}`,
  ].join('\n'),
  noSuscripto: 'Todavía no estás suscripto. Escribí /start para empezar.',
  noEntendi: 'No entendí. Escribí /ayuda para ver los comandos.',
  usoPalabra: 'Escribí la palabra después del comando. Por ejemplo <code>/palabra informática</code>',
  usoInstitucion: 'Escribí parte del nombre o la sigla después del comando. Por ejemplo <code>/institucion salud</code>',
  palabraInvalida: `La palabra tiene que tener entre ${MIN_PALABRA} y ${MAX_PALABRA} letras o números.`,
  limiteFiltros: `Llegaste al máximo de ${MAX_FILTROS} filtros. Quitá alguno con /filtros.`,
  todos: 'Listo. Vas a recibir todos los concursos nuevos.',
  pausa: 'Pausé tus avisos. Escribí /reanudar cuando quieras volver a recibirlos.',
  reanudar: 'Listo. Vuelvo a enviarte avisos.',
  baja: 'Listo. Borré tu suscripción, tus filtros y tus seguimientos. Si querés volver, escribí /start.',
  sinSeguimientos: 'No seguís ningún concurso. En cada aviso podés tocar <b>Seguir este concurso</b>.',
  limiteSeguimientos: `Llegaste al máximo de ${MAX_SEGUIMIENTOS} concursos seguidos. Dejá alguno con /siguiendo.`,
  concursoInexistente: 'No encontré ese concurso.',
  seguir: 'Listo. Te aviso las prórrogas y los cambios de estado de este concurso.',
  dejar: 'Dejaste de seguir este concurso.',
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
    const chat = consulta.message?.chat;
    if (!chat || chat.type !== 'private') {
      await contexto.telegram.llamar('answerCallbackQuery', { callback_query_id: consulta.id });
      return;
    }
    await atenderBoton(conversacion(contexto, chat.id, ahora), consulta);
    return;
  }

  const mensaje = update.message;
  if (!mensaje || mensaje.chat.type !== 'private' || typeof mensaje.text !== 'string') return;
  await atenderTexto(conversacion(contexto, mensaje.chat.id, ahora), mensaje.text);
}

function conversacion(contexto: ContextoBot, chatId: number, ahora: string): Conversacion {
  return {
    db: contexto.db,
    telegram: contexto.telegram,
    chatId,
    ahora,
    responder: (texto, botones = null) => enviarMensaje(contexto.telegram, chatId, texto, botones),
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
    case 'palabra':
      return comandoPalabra(c, argumento);
    case 'institucion':
      return comandoInstitucion(c, argumento);
    case 'filtros':
      return comandoFiltros(c);
    case 'todos':
      return comandoTodos(c);
    case 'siguiendo':
      return comandoSiguiendo(c);
    case 'pausa':
      return cambiarPausa(c, true);
    case 'reanudar':
      return cambiarPausa(c, false);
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

async function estaSuscripto(c: Conversacion): Promise<boolean> {
  return (await c.db.prepare('SELECT 1 AS si FROM suscriptores WHERE chat_id = ?').bind(c.chatId).first('si')) !== null;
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
    const extra = nuevo ? '\n\nTambién te voy a avisar cada concurso nuevo. Con /ayuda ves cómo filtrar o pausar.' : '';
    return c.responder(`${resultado}${detalle}${extra}`);
  }
  if (nuevo) return c.responder(TEXTOS.bienvenida);
  await c.db.prepare('UPDATE suscriptores SET pausado = 0 WHERE chat_id = ?').bind(c.chatId).run();
  return c.responder(TEXTOS.yaSuscripto);
}

async function cambiarPausa(c: Conversacion, pausado: boolean): Promise<void> {
  if (!(await estaSuscripto(c))) return c.responder(TEXTOS.noSuscripto);
  await c.db.prepare('UPDATE suscriptores SET pausado = ? WHERE chat_id = ?').bind(pausado ? 1 : 0, c.chatId).run();
  return c.responder(pausado ? TEXTOS.pausa : TEXTOS.reanudar);
}

// Filtros

interface FilaFiltro {
  id: number;
  tipo: 'palabra' | 'institucion';
  etiqueta: string;
}

async function contarFiltros(c: Conversacion): Promise<number> {
  return (await c.db.prepare('SELECT COUNT(*) AS n FROM filtros WHERE chat_id = ?').bind(c.chatId).first<number>('n')) ?? 0;
}

async function agregarFiltro(c: Conversacion, tipo: FilaFiltro['tipo'], valor: string, etiqueta: string): Promise<void> {
  await asegurarSuscriptor(c);
  if ((await contarFiltros(c)) >= MAX_FILTROS) return c.responder(TEXTOS.limiteFiltros);
  await c.db.batch([
    c.db
      .prepare('INSERT OR IGNORE INTO filtros (chat_id, tipo, valor, etiqueta) VALUES (?, ?, ?, ?)')
      .bind(c.chatId, tipo, valor, etiqueta),
    c.db.prepare("UPDATE suscriptores SET modo = 'filtros' WHERE chat_id = ?").bind(c.chatId),
  ]);
  const { texto, botones } = await vistaFiltros(c);
  return c.responder(`Listo. Vas a recibir solo los concursos que coincidan con alguno de tus filtros.\n\n${texto}`, botones);
}

async function comandoPalabra(c: Conversacion, argumento: string): Promise<void> {
  if (!argumento) return c.responder(TEXTOS.usoPalabra);
  const valor = normalizar(argumento);
  if (valor.length < MIN_PALABRA || valor.length > MAX_PALABRA) return c.responder(TEXTOS.palabraInvalida);
  return agregarFiltro(c, 'palabra', valor, argumento.replace(/\s+/g, ' ').slice(0, MAX_PALABRA));
}

/** Identificador corto y estable de una institución para usar en botones (máximo 64 bytes). */
export function claveInstitucion(nombre: string): string {
  let hash = 0x811c9dc5;
  for (const caracter of normalizar(nombre)) {
    hash ^= caracter.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

async function instituciones(c: Conversacion): Promise<string[]> {
  const filas = await c.db.prepare('SELECT DISTINCT institucion FROM concursos ORDER BY institucion').all<{ institucion: string }>();
  return filas.results.map((f) => f.institucion);
}

export function buscarInstituciones(todas: readonly string[], consulta: string): string[] {
  const buscadas = normalizar(consulta).split(' ').filter(Boolean);
  if (buscadas.length === 0) return [];
  return todas.filter((nombre) => {
    const palabras = normalizar(nombre).split(' ');
    return buscadas.every((b) => palabras.some((p) => p.startsWith(b)));
  });
}

async function comandoInstitucion(c: Conversacion, argumento: string): Promise<void> {
  if (!argumento) return c.responder(TEXTOS.usoInstitucion);
  const encontradas = buscarInstituciones(await instituciones(c), argumento);
  if (encontradas.length === 0) {
    return c.responder(
      `No encontré instituciones con <b>${escapar(argumento)}</b> entre los concursos publicados. Probá con otra palabra o con la sigla.`,
    );
  }
  const botones = encontradas
    .slice(0, MAX_INSTITUCIONES)
    .map((nombre) => [{ text: nombre, callback_data: `${CALLBACK_INSTITUCION}${claveInstitucion(nombre)}` }]);
  const extra =
    encontradas.length > MAX_INSTITUCIONES
      ? `\n\nHay ${encontradas.length} resultados y muestro ${MAX_INSTITUCIONES}. Si no está la que buscás, escribí un nombre más preciso.`
      : '';
  return c.responder(`Elegí la institución.${extra}`, botones);
}

async function elegirInstitucion(c: Conversacion, clave: string): Promise<string> {
  const nombre = (await instituciones(c)).find((n) => claveInstitucion(n) === clave);
  if (!nombre) return 'No encontré esa institución. Buscala de nuevo con /institucion.';
  await agregarFiltro(c, 'institucion', normalizar(nombre), nombre);
  return 'Filtro agregado';
}

async function vistaFiltros(c: Conversacion): Promise<{ texto: string; botones: Teclado | null }> {
  const filtros = await c.db
    .prepare('SELECT id, tipo, etiqueta FROM filtros WHERE chat_id = ? ORDER BY id')
    .bind(c.chatId)
    .all<FilaFiltro>();
  if (filtros.results.length === 0) {
    return { texto: 'No tenés filtros. Recibís todos los concursos nuevos.', botones: null };
  }
  const lineas = filtros.results.map((f) => `• ${f.tipo === 'palabra' ? 'Palabra' : 'Institución'} <b>${escapar(f.etiqueta)}</b>`);
  const botones = filtros.results.map((f) => [
    { text: `Quitar ${f.etiqueta}`.slice(0, 60), callback_data: `${CALLBACK_QUITAR}${f.id}` },
  ]);
  return { texto: `<b>Tus filtros</b>\n${lineas.join('\n')}\n\nCon /todos volvés a recibir todo.`, botones };
}

async function comandoFiltros(c: Conversacion): Promise<void> {
  if (!(await estaSuscripto(c))) return c.responder(TEXTOS.noSuscripto);
  const { texto, botones } = await vistaFiltros(c);
  return c.responder(texto, botones);
}

async function comandoTodos(c: Conversacion): Promise<void> {
  await asegurarSuscriptor(c);
  await c.db.batch([
    c.db.prepare('DELETE FROM filtros WHERE chat_id = ?').bind(c.chatId),
    c.db.prepare("UPDATE suscriptores SET modo = 'todos' WHERE chat_id = ?").bind(c.chatId),
  ]);
  return c.responder(TEXTOS.todos);
}

async function quitarFiltro(c: Conversacion, id: number): Promise<string> {
  await c.db.prepare('DELETE FROM filtros WHERE id = ? AND chat_id = ?').bind(id, c.chatId).run();
  if ((await contarFiltros(c)) === 0) {
    await c.db.prepare("UPDATE suscriptores SET modo = 'todos' WHERE chat_id = ?").bind(c.chatId).run();
  }
  const { texto, botones } = await vistaFiltros(c);
  await c.responder(texto, botones);
  return 'Filtro quitado';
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
  } else if (datos.startsWith(CALLBACK_QUITAR)) {
    aviso = await conId(datos, CALLBACK_QUITAR, (id) => quitarFiltro(c, id));
  } else if (datos.startsWith(CALLBACK_INSTITUCION)) {
    aviso = await elegirInstitucion(c, datos.slice(CALLBACK_INSTITUCION.length));
  } else {
    aviso = 'Opción no disponible';
  }
  await c.telegram.llamar('answerCallbackQuery', { callback_query_id: consulta.id, text: quitarEtiquetas(aviso) });
}

async function conId(datos: string, prefijo: string, accion: (id: number) => Promise<string>): Promise<string> {
  const id = Number(datos.slice(prefijo.length));
  return Number.isSafeInteger(id) && id > 0 ? accion(id) : 'Opción no disponible';
}

function quitarEtiquetas(texto: string): string {
  return texto.replace(/<[^>]*>/g, '').slice(0, 190);
}
