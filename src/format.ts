/** Textos y botones de los mensajes de Telegram (HTML, siempre escapado). */

import type { ConcursoGuardado } from './db';
import { PORTAL_URL, type Concurso } from './source';
import type { Cambio } from './sync';
import { TEXTOS, rellenar } from './textos';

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

export const AVISO_INDEPENDENCIA: string = TEXTOS.avisoIndependencia;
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
  return rellenar(TEXTOS.fuenteAviso, { url: escapar(url) });
}

export function enlaceSeguir(botUsername: string, id: number): string {
  return `https://t.me/${encodeURIComponent(botUsername)}?start=seguir_${id}`;
}

export const CALLBACK_SEGUIR = 'seguir:';
export const CALLBACK_DEJAR = 'dejar:';

/** Separa el código del final del título, por ejemplo "ASISTENTE - 848NA_CPIEP_MTESS". */
export function separarCodigo(titulo: string): { cargo: string; codigo: string | null } {
  const corte = titulo.lastIndexOf(' - ');
  const codigo = corte > 0 ? titulo.slice(corte + 3).trim() : '';
  if (/^[\p{L}\p{N}._/-]+$/u.test(codigo) && /[_\d]/.test(codigo)) {
    return { cargo: titulo.slice(0, corte).trim(), codigo };
  }
  return { cargo: titulo, codigo: null };
}

function linea(etiqueta: string, valor: string): string {
  return `${etiqueta}: ${valor}`;
}

function encabezado(titulo: string): string[] {
  const { cargo, codigo } = separarCodigo(titulo);
  return [`<b>${campo(cargo)}</b>`, ...(codigo ? [linea(TEXTOS.etiquetaCodigo, campo(codigo))] : [])];
}

function datosConcurso(c: Concurso): string[] {
  const estado = c.etiqueta ? `${c.estado} · ${c.etiqueta}` : c.estado;
  return [
    ...encabezado(c.titulo),
    '',
    linea(TEXTOS.etiquetaInstitucion, campo(c.institucion)),
    ...(c.tipo ? [linea(TEXTOS.etiquetaTipo, campo(c.tipo))] : []),
    linea(TEXTOS.etiquetaVacancias, String(c.vacancias ?? 'sin dato')),
    '',
    linea(TEXTOS.etiquetaInicio, fechaLegible(c.inicioPostulacion)),
    linea(TEXTOS.etiquetaCierre, fechaLegible(c.finPostulacion)),
    ...(estado ? [linea(TEXTOS.etiquetaEstado, campo(estado))] : []),
    linea(TEXTOS.etiquetaId, String(c.id)),
  ];
}

export function mensajeConcurso(c: Concurso, destino: Destino, botUsername: string | null): Mensaje {
  const texto = [TEXTOS.nuevoConcurso, '', ...datosConcurso(c), '', lineaFuente(c.url)].join('\n');
  const botones: Boton[][] = [[{ text: TEXTOS.botonVerEnPortal, url: c.url }]];
  if (destino === 'privado') {
    botones.push([{ text: TEXTOS.botonSeguirConcurso, callback_data: `${CALLBACK_SEGUIR}${c.id}` }]);
  } else if (botUsername) {
    botones.push([{ text: TEXTOS.botonSeguirEnBot, url: enlaceSeguir(botUsername, c.id) }]);
  }
  return { texto, botones };
}

const NOMBRE_CAMPO: Readonly<Record<Cambio['campo'], string>> = {
  estado: TEXTOS.etiquetaEstado,
  inicio_postulacion: TEXTOS.etiquetaInicio,
  fin_postulacion: TEXTOS.etiquetaCierre,
};

function valorCambio(cambio: Cambio, valor: string | null): string {
  if (cambio.campo === 'estado') return valor ? campo(valor) : 'sin dato';
  return fechaLegible(valor);
}

/** Un mensaje con todos los cambios de un mismo concurso. */
export function mensajeCambios(concurso: ConcursoGuardado, cambios: readonly Cambio[]): Mensaje {
  const lineas = cambios.map(
    (c) => linea(NOMBRE_CAMPO[c.campo], `antes ${valorCambio(c, c.antes)}, ahora <b>${valorCambio(c, c.despues)}</b>`),
  );
  const prorroga = cambios.some(
    (c) => c.campo === 'fin_postulacion' && c.antes !== null && c.despues !== null && c.despues > c.antes,
  );
  const texto = [
    prorroga ? TEXTOS.prorroga : TEXTOS.novedad,
    '',
    ...encabezado(concurso.titulo),
    linea(TEXTOS.etiquetaInstitucion, campo(concurso.institucion)),
    linea(TEXTOS.etiquetaId, String(concurso.id)),
    '',
    ...lineas,
    '',
    lineaFuente(concurso.url),
  ].join('\n');
  return {
    texto,
    botones: [
      [{ text: TEXTOS.botonVerEnPortal, url: concurso.url }],
      [{ text: TEXTOS.botonDejarSeguirConcurso, callback_data: `${CALLBACK_DEJAR}${concurso.id}` }],
    ],
  };
}
