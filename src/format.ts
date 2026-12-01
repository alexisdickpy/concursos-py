/** Textos y botones de los mensajes de Telegram (HTML, siempre escapado). */

import type { ConcursoGuardado } from './db';
import { PORTAL_URL, type Concurso } from './source';
import type { Cambio } from './sync';

export interface Boton {
  readonly text: string;
  readonly url?: string;
  readonly callback_data?: string;
}

export type Teclado = readonly (readonly Boton[])[];

export interface Mensaje {
  readonly texto: string;
  readonly botones: Teclado | null;
}

export type Destino = 'canal' | 'privado';

export const AVISO_INDEPENDENCIA = 'Servicio independiente, no oficial.';
const MAX_CAMPO = 300;

export function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function campo(texto: string): string {
  const recortado = texto.length > MAX_CAMPO ? `${texto.slice(0, MAX_CAMPO - 1)}…` : texto;
  return escapar(recortado);
}

/** "2026-12-07T16:00:00-03:00" → "07/12/2026 16:00" (la hora ya está en hora de Paraguay). */
export function fechaLegible(iso: string | null): string {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso) : null;
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : 'sin dato';
}

export function lineaFuente(url: string = PORTAL_URL): string {
  return `Fuente <a href="${escapar(url)}">Paraguay Concursa</a> (MEF). ${AVISO_INDEPENDENCIA}`;
}

export function enlaceSeguir(botUsername: string, id: number): string {
  return `https://t.me/${encodeURIComponent(botUsername)}?start=seguir_${id}`;
}

export const CALLBACK_SEGUIR = 'seguir:';
export const CALLBACK_DEJAR = 'dejar:';

function datosConcurso(c: Concurso): string[] {
  const estado = c.etiqueta ? `${c.estado} · ${c.etiqueta}` : c.estado;
  return [
    `<b>${campo(c.titulo)}</b>`,
    campo(c.institucion),
    ...(c.tipo ? [`Tipo ${campo(c.tipo)}`] : []),
    `Vacancias ${c.vacancias ?? 'sin dato'}`,
    `Postulación del ${fechaLegible(c.inicioPostulacion)} al ${fechaLegible(c.finPostulacion)}`,
    ...(estado ? [`Estado ${campo(estado)}`] : []),
    `ID ${c.id}`,
  ];
}

export function mensajeConcurso(c: Concurso, destino: Destino, botUsername: string | null): Mensaje {
  const texto = ['<b>Nuevo concurso</b>', '', ...datosConcurso(c), '', lineaFuente(c.url)].join('\n');
  const botones: Boton[][] = [[{ text: 'Ver en Paraguay Concursa', url: c.url }]];
  if (destino === 'privado') {
    botones.push([{ text: 'Seguir este concurso', callback_data: `${CALLBACK_SEGUIR}${c.id}` }]);
  } else if (botUsername) {
    botones.push([{ text: 'Seguir en el bot', url: enlaceSeguir(botUsername, c.id) }]);
  }
  return { texto, botones };
}

const NOMBRE_CAMPO: Readonly<Record<Cambio['campo'], string>> = {
  estado: 'Estado',
  inicio_postulacion: 'Inicio de postulación',
  fin_postulacion: 'Fin de postulación',
};

function valorCambio(cambio: Cambio, valor: string | null): string {
  if (cambio.campo === 'estado') return valor ? campo(valor) : 'sin dato';
  return fechaLegible(valor);
}

/** Un mensaje con todos los cambios de un mismo concurso. */
export function mensajeCambios(concurso: ConcursoGuardado, cambios: readonly Cambio[]): Mensaje {
  const lineas = cambios.map(
    (c) => `${NOMBRE_CAMPO[c.campo]} antes ${valorCambio(c, c.antes)}, ahora <b>${valorCambio(c, c.despues)}</b>`,
  );
  const prorroga = cambios.some(
    (c) => c.campo === 'fin_postulacion' && c.antes !== null && c.despues !== null && c.despues > c.antes,
  );
  const texto = [
    `<b>${prorroga ? 'Prórroga de un concurso que seguís' : 'Novedad de un concurso que seguís'}</b>`,
    '',
    `<b>${campo(concurso.titulo)}</b>`,
    campo(concurso.institucion),
    `ID ${concurso.id}`,
    '',
    ...lineas,
    '',
    lineaFuente(concurso.url),
  ].join('\n');
  return {
    texto,
    botones: [
      [{ text: 'Ver en Paraguay Concursa', url: concurso.url }],
      [{ text: 'Dejar de seguir', callback_data: `${CALLBACK_DEJAR}${concurso.id}` }],
    ],
  };
}
