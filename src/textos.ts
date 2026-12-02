/**
 * Textos del bot de Telegram. Se editan en src/textos.json, con Pages CMS o desde GitHub
 * (guía en docs/CAMBIAR-TEXTOS.md). Antes de publicar, scripts/validar-textos.mjs los revisa.
 */
import datos from './textos.json';

export type ClaveTexto = keyof typeof datos;

export const TEXTOS: Readonly<Record<ClaveTexto, string>> = datos;

/** Completa las llaves de un texto, por ejemplo {cantidad}. */
export function rellenar(texto: string, valores: Readonly<Record<string, string | number>>): string {
  return texto.replace(/\{(\w+)\}/g, (original, clave: string) =>
    clave in valores ? String(valores[clave]) : original,
  );
}
