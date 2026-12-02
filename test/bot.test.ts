import { describe, expect, it } from 'vitest';
import { COMANDOS, MAX_INSTITUCIONES, POR_PAGINA, type Update, atenderUpdate, claveInstitucion, leerComando } from '../src/bot';
import { crearBase } from './helpers/d1';
import { concurso, guardarConcursos, suscribir } from './helpers/datos';
import { errorTelegram, telegramFalso } from './helpers/telegram';

const CHAT = 77;
let siguienteId = 1;

function texto(text: string, tipo = 'private'): Update {
  return { update_id: siguienteId++, message: { message_id: 1, chat: { id: CHAT, type: tipo }, text } };
}

function boton(data: string, tipo = 'private'): Update {
  return {
    update_id: siguienteId++,
    callback_query: { id: `cb${siguienteId}`, data, message: { message_id: 9, chat: { id: CHAT, type: tipo } } },
  };
}

type Botones = { text: string; callback_data?: string }[][];

function preparar(responder?: Parameters<typeof telegramFalso>[0]) {
  const { db, d1 } = crearBase();
  const telegram = telegramFalso(responder);
  const enviar = (update: Update) => atenderUpdate(update, { db, telegram, ahora: new Date('2026-12-01T12:00:00Z') });
  const mensajes = () => telegram.llamadas.filter((l) => l.metodo === 'sendMessage' || l.metodo === 'editMessageText');
  const ultimo = () => String(mensajes().at(-1)?.parametros['text'] ?? '');
  const ultimoMetodo = () => mensajes().at(-1)?.metodo;
  const ultimosBotones = (): Botones =>
    (mensajes().at(-1)?.parametros['reply_markup'] as { inline_keyboard: Botones } | undefined)?.inline_keyboard ?? [];
  const avisoBoton = () =>
    String(telegram.llamadas.filter((l) => l.metodo === 'answerCallbackQuery').at(-1)?.parametros['text'] ?? '');
  const estado = () => d1.filas<{ modo: string; pausado: number }>('SELECT modo, pausado FROM suscriptores')[0];
  return { db, d1, telegram, enviar, ultimo, ultimoMetodo, ultimosBotones, avisoBoton, estado };
}

const textos = (botones: Botones) => botones.flat().map((b) => b.text);

describe('leerComando', () => {
  it('separa comando y argumento, y quita el usuario del bot', () => {
    expect(leerComando('/start  seguir_1 ')).toEqual({ comando: 'start', argumento: 'seguir_1' });
    expect(leerComando('/Avisos@ConcursosPYBot')).toEqual({ comando: 'avisos', argumento: '' });
    expect(leerComando('hola')).toBeNull();
  });
});

describe('menú', () => {
  it('tiene pocas opciones', () => {
    expect(COMANDOS).toEqual([
      { command: 'avisos', description: 'Mis avisos' },
      { command: 'siguiendo', description: 'Concursos que sigo' },
      { command: 'ayuda', description: 'Ayuda' },
    ]);
  });
});

describe('/start', () => {
  it('suscribe, enlaza al portal y ofrece las tres opciones', async () => {
    const { enviar, ultimo, ultimosBotones, estado } = preparar();
    await enviar(texto('/start'));
    expect(ultimo()).toContain('Soy el bot de Concursos PY');
    expect(ultimo()).toContain('<a href="https://paraguayconcursa.mef.gov.py">Paraguay Concursa</a>');
    expect(ultimo()).not.toContain('Servicio independiente');
    expect(textos(ultimosBotones())).toEqual(['✅ Todos los concursos', 'Por institución', 'Ninguno']);
    expect(estado()).toEqual({ modo: 'todos', pausado: 0 });
  });

  it('si ya estaba suscripto muestra sus avisos', async () => {
    const { db, enviar, ultimo } = preparar();
    await suscribir(db, CHAT, { pausado: true });
    await enviar(texto('/start'));
    expect(ultimo()).toContain('no recibís ningún aviso');
  });
});

describe('chats que no son privados', () => {
  it('no responde en grupos', async () => {
    const { d1, telegram, enviar } = preparar();
    await enviar(texto('/start', 'group'));
    expect(telegram.llamadas).toHaveLength(0);
    expect(d1.filas('SELECT COUNT(*) AS n FROM suscriptores')).toEqual([{ n: 0 }]);
  });

  it('solo cierra la espera de botones fuera de chats privados', async () => {
    const { telegram, enviar } = preparar();
    await enviar(boton('modo:todos', 'channel'));
    expect(telegram.llamadas.map((l) => l.metodo)).toEqual(['answerCallbackQuery']);
  });
});

describe('elegir avisos', () => {
  it('Ninguno pausa todo y Todos lo reactiva, editando el mismo mensaje', async () => {
    const { enviar, ultimo, ultimoMetodo, ultimosBotones, avisoBoton, estado } = preparar();
    await enviar(texto('/start'));
    await enviar(boton('modo:ninguno'));
    expect(estado()).toEqual({ modo: 'todos', pausado: 1 });
    expect(ultimoMetodo()).toBe('editMessageText');
    expect(ultimo()).toContain('no recibís ningún aviso');
    expect(textos(ultimosBotones())).toContain('✅ Ninguno');
    expect(avisoBoton()).toBe('No vas a recibir avisos');

    await enviar(boton('modo:todos'));
    expect(estado()).toEqual({ modo: 'todos', pausado: 0 });
  });

  it('/avisos muestra el estado actual', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/avisos'));
    expect(ultimo()).toContain('recibís <b>todos</b>');
  });

  it('ignora el aviso de mensaje sin cambios de Telegram', async () => {
    const { enviar, estado } = preparar(({ metodo }) => {
      if (metodo === 'editMessageText') throw errorTelegram(400, 'Bad Request: message is not modified');
      return true;
    });
    await enviar(boton('modo:todos'));
    expect(estado()).toEqual({ modo: 'todos', pausado: 0 });
  });
});

describe('por institución', () => {
  const salud = 'MINISTERIO DE SALUD PÚBLICA (MSPBS)';
  const justicia = 'MINISTERIO DE JUSTICIA (MJ)';

  it('muestra la lista y permite marcar y desmarcar varias', async () => {
    const { db, d1, enviar, ultimo, ultimosBotones, avisoBoton, estado } = preparar();
    await guardarConcursos(db, [concurso(1, { institucion: salud }), concurso(2, { institucion: justicia })]);
    await enviar(texto('/start'));
    await enviar(boton('modo:instituciones'));
    expect(ultimo()).toContain('Elegí las instituciones');
    expect(textos(ultimosBotones())).toEqual([justicia, salud, 'Listo']);
    expect(estado()).toEqual({ modo: 'filtros', pausado: 0 });

    await enviar(boton(`inst:${claveInstitucion(salud)}:0`));
    await enviar(boton(`inst:${claveInstitucion(justicia)}:0`));
    expect(avisoBoton()).toBe('Institución agregada');
    expect(textos(ultimosBotones())).toEqual([`✅ ${justicia}`, `✅ ${salud}`, 'Listo']);
    expect(d1.filas('SELECT valor, etiqueta FROM filtros ORDER BY id')).toEqual([
      { valor: 'ministerio de salud publica mspbs', etiqueta: salud },
      { valor: 'ministerio de justicia mj', etiqueta: justicia },
    ]);

    await enviar(boton(`inst:${claveInstitucion(salud)}:0`));
    expect(avisoBoton()).toBe('Institución quitada');
    expect(d1.filas('SELECT COUNT(*) AS n FROM filtros')).toEqual([{ n: 1 }]);

    await enviar(boton('listo'));
    expect(ultimo()).toContain('solo los concursos de <b>1 institución</b>');
  });

  it('pagina de a 10 con Anterior y Siguiente', async () => {
    const { db, enviar, ultimo, ultimosBotones } = preparar();
    await guardarConcursos(db, Array.from({ length: 23 }, (_, i) => concurso(i + 1, { institucion: `INSTITUCIÓN ${String(i).padStart(2, '0')}` })));
    await enviar(texto('/instituciones'));
    expect(ultimosBotones()).toHaveLength(POR_PAGINA + 2);
    expect(textos(ultimosBotones())).toContain('Siguiente »');
    expect(ultimo()).toContain('Página 1 de 3');

    await enviar(boton('pag:2'));
    expect(ultimo()).toContain('Página 3 de 3');
    expect(textos(ultimosBotones())).toEqual(['INSTITUCIÓN 20', 'INSTITUCIÓN 21', 'INSTITUCIÓN 22', '« Anterior', 'Listo']);
  });

  it('si no marca ninguna institución, sigue marcado Todos', async () => {
    const { db, enviar, ultimo, ultimosBotones } = preparar();
    await guardarConcursos(db, [concurso(1)]);
    await enviar(boton('modo:instituciones'));
    await enviar(boton('listo'));
    expect(ultimo()).toContain('recibís <b>todos</b>');
    expect(textos(ultimosBotones())).toEqual(['✅ Todos los concursos', 'Por institución', 'Ninguno']);
  });

  it(`limita a ${MAX_INSTITUCIONES} instituciones`, async () => {
    const { db, enviar, avisoBoton } = preparar();
    const nombres = Array.from({ length: MAX_INSTITUCIONES + 1 }, (_, i) => `ENTE ${i}`);
    await guardarConcursos(db, nombres.map((institucion, i) => concurso(i + 1, { institucion })));
    for (const nombre of nombres) await enviar(boton(`inst:${claveInstitucion(nombre)}:0`));
    expect(avisoBoton()).toContain('máximo');
  });

  it('avisa si todavía no hay instituciones', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/instituciones'));
    expect(ultimo()).toContain('Todavía no hay instituciones');
  });
});

describe('seguimientos', () => {
  it('seguir, listar y dejar de seguir', async () => {
    const { db, d1, enviar, ultimo, ultimosBotones, avisoBoton } = preparar();
    await guardarConcursos(db, [concurso(8)]);

    await enviar(boton('seguir:8'));
    expect(avisoBoton()).toContain('Te aviso las prórrogas');
    expect(d1.filas('SELECT chat_id, concurso_id FROM seguimientos')).toEqual([{ chat_id: CHAT, concurso_id: 8 }]);

    await enviar(texto('/siguiendo'));
    expect(ultimo()).toContain('ANALISTA DE DATOS 8');
    expect(ultimo()).toContain('cierra 07/12/2026 16:00');
    expect(ultimosBotones()).toEqual([[{ text: 'Dejar de seguir ID 8', callback_data: 'dejar:8' }]]);

    await enviar(boton('dejar:8'));
    expect(avisoBoton()).toBe('Dejaste de seguir este concurso.');
    expect(d1.filas('SELECT COUNT(*) AS n FROM seguimientos')).toEqual([{ n: 0 }]);
  });

  it('avisa si el concurso no existe o el botón es inválido', async () => {
    const { enviar, avisoBoton } = preparar();
    await enviar(boton('seguir:12345'));
    expect(avisoBoton()).toBe('No encontré ese concurso.');
    await enviar(boton('seguir:abc'));
    expect(avisoBoton()).toBe('Opción no disponible');
    await enviar(boton('otra-cosa'));
    expect(avisoBoton()).toBe('Opción no disponible');
  });

  it('/siguiendo sin seguimientos', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/siguiendo'));
    expect(ultimo()).toContain('No seguís ningún concurso');
  });
});

describe('/baja y bloqueo', () => {
  it('Borrar mis datos pide confirmación y borra todo', async () => {
    const { db, d1, enviar, ultimo, ultimosBotones } = preparar();
    await guardarConcursos(db, [concurso(8)]);
    await enviar(boton(`inst:${claveInstitucion(concurso(8).institucion)}:0`));
    await enviar(boton('seguir:8'));
    await enviar(boton('baja'));
    expect(ultimo()).toContain('¿Seguro');
    expect(textos(ultimosBotones())).toEqual(['Sí, borrar todo', 'Cancelar']);
    expect(d1.filas('SELECT COUNT(*) AS n FROM suscriptores')).toEqual([{ n: 1 }]);
    await enviar(boton('baja:si'));
    expect(ultimo()).toContain('Borré tu suscripción');
    for (const tabla of ['suscriptores', 'filtros', 'seguimientos']) {
      expect(d1.filas(`SELECT COUNT(*) AS n FROM ${tabla}`)).toEqual([{ n: 0 }]);
    }
  });

  it('cancelar no borra nada, y /baja también pide confirmación', async () => {
    const { d1, enviar, ultimo } = preparar();
    await enviar(texto('/start'));
    await enviar(texto('/baja'));
    expect(ultimo()).toContain('¿Seguro');
    await enviar(boton('baja:no'));
    expect(ultimo()).toBe('No se borró nada.');
    expect(d1.filas('SELECT COUNT(*) AS n FROM suscriptores')).toEqual([{ n: 1 }]);
  });

  it('si bloquean el bot, borra todo', async () => {
    const { db, d1, enviar } = preparar();
    await suscribir(db, CHAT, { filtros: [{ tipo: 'institucion', valor: 'x' }] });
    await enviar({
      update_id: 1,
      my_chat_member: { chat: { id: CHAT, type: 'private' }, new_chat_member: { status: 'kicked' } },
    });
    expect(d1.filas('SELECT COUNT(*) AS n FROM suscriptores')).toEqual([{ n: 0 }]);
  });
});

describe('textos informativos', () => {
  it('/ayuda es corta y ofrece Privacidad y Borrar mis datos', async () => {
    const { enviar, ultimo, ultimosBotones } = preparar();
    await enviar(texto('/ayuda'));
    expect(ultimo()).toContain('Seguir este concurso');
    expect(ultimo()).not.toContain('/instituciones');
    expect(ultimo()).toContain('Servicio independiente, no oficial.');
    expect(textos(ultimosBotones())).toEqual(['Privacidad', 'Borrar mis datos']);
    await enviar(boton('privacidad'));
    expect(ultimo()).toContain('No guardo tu nombre');
  });

  it('responde a comandos desconocidos', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/palabra salud'));
    expect(ultimo()).toContain('No entendí');
  });
});
