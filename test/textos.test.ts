import { describe, expect, it } from 'vitest';
import { TEXTOS, rellenar } from '../src/textos';

describe('textos', () => {
  it('rellena las llaves conocidas y deja las demás', () => {
    expect(rellenar('Marcadas {marcadas} de {total}', { marcadas: 3 })).toBe('Marcadas 3 de {total}');
  });

  it('ningún texto queda vacío', () => {
    for (const [clave, valor] of Object.entries(TEXTOS)) expect(valor.trim(), clave).not.toBe('');
  });

  it('las etiquetas HTML están cerradas', () => {
    for (const [clave, valor] of Object.entries(TEXTOS)) {
      for (const etiqueta of ['b', 'i', 'a', 'code']) {
        const abiertas = (valor.match(new RegExp(`<${etiqueta}[\\s>]`, 'g')) ?? []).length;
        const cerradas = (valor.match(new RegExp(`</${etiqueta}>`, 'g')) ?? []).length;
        expect(cerradas, `${clave} <${etiqueta}>`).toBe(abiertas);
      }
    }
  });

  it('respeta los límites de Telegram', () => {
    expect(TEXTOS.descripcion.length).toBeLessThanOrEqual(512);
    expect(TEXTOS.descripcionCorta.length).toBeLessThanOrEqual(120);
    for (const clave of ['menuAvisos', 'menuSiguiendo', 'menuAyuda'] as const) {
      expect(TEXTOS[clave].length, clave).toBeLessThanOrEqual(256);
    }
  });
});
