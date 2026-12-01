import { describe, expect, it } from 'vitest';
import {
  MAX_FILTROS,
  type Update,
  atenderUpdate,
  buscarInstituciones,
  claveInstitucion,
  leerComando,
} from '../src/bot';
import { crearBase } from './helpers/d1';
import { concurso, guardarConcursos, suscribir } from './helpers/datos';
import { telegramFalso } from './helpers/telegram';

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

function preparar() {
  const { db, d1 } = crearBase();
  const telegram = telegramFalso();
  const enviar = (update: Update) => atenderUpdate(update, { db, telegram, ahora: new Date('2026-12-01T12:00:00Z') });
  const ultimo = () => telegram.textos(CHAT).at(-1) ?? '';
  const ultimosBotones = () =>
    (telegram.llamadas.filter((l) => l.metodo === 'sendMessage').at(-1)?.parametros['reply_markup'] as
      | { inline_keyboard: { text: string; callback_data?: string }[][] }
      | undefined)?.inline_keyboard ?? [];
  const avisoBoton = () =>
    String(telegram.llamadas.filter((l) => l.metodo === 'answerCallbackQuery').at(-1)?.parametros['text'] ?? '');
  return { db, d1, telegram, enviar, ultimo, ultimosBotones, avisoBoton };
}

describe('leerComando', () => {
  it('separa comando y argumento, y quita el usuario del bot', () => {
    expect(leerComando('/palabra  Informática ')).toEqual({ comando: 'palabra', argumento: 'Informática' });
    expect(leerComando('/Start@ConcursosPYBot')).toEqual({ comando: 'start', argumento: '' });
    expect(leerComando('hola')).toBeNull();
  });
});

describe('/start', () => {
  it('suscribe y da la bienvenida', async () => {
    const { d1, enviar, ultimo } = preparar();
    await enviar(texto('/start'));
    expect(ultimo()).toContain('Soy el bot de Concursos PY');
    expect(ultimo()).toContain('Servicio independiente, no oficial.');
    expect(d1.filas('SELECT chat_id, modo, pausado FROM suscriptores')).toEqual([{ chat_id: CHAT, modo: 'todos', pausado: 0 }]);
  });

  it('si ya estaba suscripto, lo reactiva', async () => {
    const { db, d1, enviar, ultimo } = preparar();
    await suscribir(db, CHAT, { pausado: true });
    await enviar(texto('/start'));
    expect(ultimo()).toContain('Ya estás suscripto');
    expect(d1.filas('SELECT pausado FROM suscriptores')).toEqual([{ pausado: 0 }]);
  });
});

describe('chats que no son privados', () => {
  it('no responde en grupos ni canales', async () => {
    const { d1, telegram, enviar } = preparar();
    await enviar(texto('/start', 'group'));
    await enviar(texto('/start', 'supergroup'));
    expect(telegram.llamadas).toHaveLength(0);
    expect(d1.filas('SELECT COUNT(*) AS n FROM suscriptores')).toEqual([{ n: 0 }]);
  });

  it('solo cierra la espera de botones fuera de chats privados', async () => {
    const { telegram, enviar } = preparar();
    await enviar(boton('seguir:1', 'channel'));
    expect(telegram.llamadas.map((l) => l.metodo)).toEqual(['answerCallbackQuery']);
  });
});

describe('/palabra', () => {
  it('agrega un filtro normalizado y pasa a modo filtros', async () => {
    const { d1, enviar, ultimo } = preparar();
    await enviar(texto('/palabra Informática'));
    expect(d1.filas('SELECT tipo, valor, etiqueta FROM filtros')).toEqual([
      { tipo: 'palabra', valor: 'informatica', etiqueta: 'Informática' },
    ]);
    expect(d1.filas('SELECT modo FROM suscriptores')).toEqual([{ modo: 'filtros' }]);
    expect(ultimo()).toContain('Palabra <b>Informática</b>');
  });

  it('explica el uso si falta la palabra', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/palabra'));
    expect(ultimo()).toContain('/palabra informática');
  });

  it('rechaza palabras demasiado cortas o largas', async () => {
    const { d1, enviar, ultimo } = preparar();
    await enviar(texto('/palabra a'));
    expect(ultimo()).toContain('tiene que tener entre');
    await enviar(texto(`/palabra ${'x'.repeat(50)}`));
    expect(d1.filas('SELECT COUNT(*) AS n FROM filtros')).toEqual([{ n: 0 }]);
  });

  it('no repite filtros iguales', async () => {
    const { d1, enviar } = preparar();
    await enviar(texto('/palabra salud'));
    await enviar(texto('/palabra SALÚD'));
    expect(d1.filas('SELECT COUNT(*) AS n FROM filtros')).toEqual([{ n: 1 }]);
  });

  it(`limita a ${MAX_FILTROS} filtros`, async () => {
    const { d1, enviar, ultimo } = preparar();
    for (let i = 0; i < MAX_FILTROS + 1; i++) await enviar(texto(`/palabra palabra${i}`));
    expect(d1.filas('SELECT COUNT(*) AS n FROM filtros')).toEqual([{ n: MAX_FILTROS }]);
    expect(ultimo()).toContain('máximo');
  });

  it('escapa lo que escribe la persona', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/palabra <b>hola</b>'));
    expect(ultimo()).toContain('&lt;b&gt;hola&lt;/b&gt;');
  });
});

describe('/institucion', () => {
  const salud = 'MINISTERIO DE SALUD PÚBLICA Y BIENESTAR SOCIAL (MSPBS)';

  it('busca sin tildes y muestra botones', async () => {
    const { db, enviar, ultimo, ultimosBotones } = preparar();
    await guardarConcursos(db, [concurso(1, { institucion: salud }), concurso(2, { institucion: 'MINISTERIO DE JUSTICIA (MJ)' })]);
    await enviar(texto('/institucion publica'));
    expect(ultimo()).toContain('Elegí la institución');
    expect(ultimosBotones()).toEqual([[{ text: salud, callback_data: `inst:${claveInstitucion(salud)}` }]]);
  });

  it('al elegir agrega el filtro con el nombre original', async () => {
    const { db, d1, enviar, avisoBoton } = preparar();
    await guardarConcursos(db, [concurso(1, { institucion: salud })]);
    await enviar(boton(`inst:${claveInstitucion(salud)}`));
    expect(d1.filas('SELECT tipo, valor, etiqueta FROM filtros')).toEqual([
      { tipo: 'institucion', valor: 'ministerio de salud publica y bienestar social mspbs', etiqueta: salud },
    ]);
    expect(avisoBoton()).toBe('Filtro agregado');
  });

  it('avisa si no encuentra nada', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/institucion inexistente'));
    expect(ultimo()).toContain('No encontré instituciones');
  });

  it('muestra como máximo 8 opciones', async () => {
    const { db, enviar, ultimo, ultimosBotones } = preparar();
    await guardarConcursos(db, Array.from({ length: 10 }, (_, i) => concurso(i + 1, { institucion: `MINISTERIO ${i}` })));
    await enviar(texto('/institucion ministerio'));
    expect(ultimosBotones()).toHaveLength(8);
    expect(ultimo()).toContain('Hay 10 resultados');
  });

  it('buscarInstituciones exige todas las palabras', () => {
    expect(buscarInstituciones([salud, 'MINISTERIO DE JUSTICIA (MJ)'], 'minist salud')).toEqual([salud]);
    expect(buscarInstituciones([salud], '   ')).toEqual([]);
  });
});

describe('/filtros y /todos', () => {
  it('lista los filtros y permite quitarlos', async () => {
    const { d1, enviar, ultimo, ultimosBotones, avisoBoton } = preparar();
    await enviar(texto('/palabra salud'));
    await enviar(texto('/filtros'));
    expect(ultimo()).toContain('Tus filtros');
    const [id] = d1.filas<{ id: number }>('SELECT id FROM filtros');
    expect(ultimosBotones()).toEqual([[{ text: 'Quitar salud', callback_data: `quitar:${id?.id}` }]]);

    await enviar(boton(`quitar:${id?.id}`));
    expect(avisoBoton()).toBe('Filtro quitado');
    expect(ultimo()).toContain('No tenés filtros');
    expect(d1.filas('SELECT modo FROM suscriptores')).toEqual([{ modo: 'todos' }]);
  });

  it('no permite quitar filtros de otra persona', async () => {
    const { db, d1, enviar } = preparar();
    await suscribir(db, 999, { filtros: [{ tipo: 'palabra', valor: 'ajeno' }] });
    const [ajeno] = d1.filas<{ id: number }>('SELECT id FROM filtros');
    await enviar(texto('/start'));
    await enviar(boton(`quitar:${ajeno?.id}`));
    expect(d1.filas('SELECT COUNT(*) AS n FROM filtros')).toEqual([{ n: 1 }]);
  });

  it('/todos borra los filtros', async () => {
    const { d1, enviar, ultimo } = preparar();
    await enviar(texto('/palabra salud'));
    await enviar(texto('/todos'));
    expect(ultimo()).toContain('todos los concursos');
    expect(d1.filas('SELECT COUNT(*) AS n FROM filtros')).toEqual([{ n: 0 }]);
    expect(d1.filas('SELECT modo FROM suscriptores')).toEqual([{ modo: 'todos' }]);
  });

  it('/filtros pide suscribirse primero', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/filtros'));
    expect(ultimo()).toContain('/start');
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

  it('avisa si el concurso no existe', async () => {
    const { enviar, avisoBoton } = preparar();
    await enviar(boton('seguir:12345'));
    expect(avisoBoton()).toBe('No encontré ese concurso.');
  });

  it('ignora botones con datos inválidos', async () => {
    const { enviar, avisoBoton } = preparar();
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

describe('/pausa, /reanudar y /baja', () => {
  it('pausa y reanuda', async () => {
    const { d1, enviar, ultimo } = preparar();
    await enviar(texto('/start'));
    await enviar(texto('/pausa'));
    expect(ultimo()).toContain('Pausé tus avisos');
    expect(d1.filas('SELECT pausado FROM suscriptores')).toEqual([{ pausado: 1 }]);
    await enviar(texto('/reanudar'));
    expect(d1.filas('SELECT pausado FROM suscriptores')).toEqual([{ pausado: 0 }]);
  });

  it('/pausa pide suscribirse primero', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/pausa'));
    expect(ultimo()).toContain('/start');
  });

  it('/baja borra todo', async () => {
    const { db, d1, enviar, ultimo } = preparar();
    await guardarConcursos(db, [concurso(8)]);
    await enviar(texto('/palabra salud'));
    await enviar(boton('seguir:8'));
    await enviar(texto('/baja'));
    expect(ultimo()).toContain('Borré tu suscripción');
    for (const tabla of ['suscriptores', 'filtros', 'seguimientos']) {
      expect(d1.filas(`SELECT COUNT(*) AS n FROM ${tabla}`)).toEqual([{ n: 0 }]);
    }
  });

  it('si bloquean el bot, borra todo', async () => {
    const { db, d1, enviar } = preparar();
    await suscribir(db, CHAT, { filtros: [{ tipo: 'palabra', valor: 'x' }] });
    await enviar({
      update_id: 1,
      my_chat_member: { chat: { id: CHAT, type: 'private' }, new_chat_member: { status: 'kicked' } },
    });
    expect(d1.filas('SELECT COUNT(*) AS n FROM suscriptores')).toEqual([{ n: 0 }]);
  });
});

describe('textos informativos', () => {
  it('/ayuda, /privacidad y mensajes desconocidos', async () => {
    const { enviar, ultimo } = preparar();
    await enviar(texto('/ayuda'));
    expect(ultimo()).toContain('/institucion');
    await enviar(texto('/privacidad'));
    expect(ultimo()).toContain('No guardo tu nombre');
    await enviar(texto('hola'));
    expect(ultimo()).toContain('/ayuda');
    await enviar(texto('/inventado'));
    expect(ultimo()).toContain('No entendí');
  });
});
