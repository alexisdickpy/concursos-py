import { describe, expect, it } from 'vitest';
import { coincide, coincideInstitucion, coincidePalabra, normalizar } from '../src/match';
import { concurso } from './helpers/datos';

const c = concurso(1, { titulo: 'TÉCNICO EN INFORMÁTICA', institucion: 'MINISTERIO DE SALUD PÚBLICA (MSPBS)' });

describe('normalizar', () => {
  it('quita tildes, mayúsculas y signos', () => {
    expect(normalizar('  Técnico-en  INFORMÁTICA (MSPBS) ')).toBe('tecnico en informatica mspbs');
    expect(normalizar('Ñandutí')).toBe('nanduti');
  });
});

describe('coincidePalabra', () => {
  it('coincide por comienzo de palabra sin importar tildes', () => {
    expect(coincidePalabra('informatica', c)).toBe(true);
    expect(coincidePalabra('infor', c)).toBe(true);
    expect(coincidePalabra('salud', c)).toBe(true);
  });

  it('exige todas las palabras del filtro', () => {
    expect(coincidePalabra('tecnico salud', c)).toBe(true);
    expect(coincidePalabra('tecnico educacion', c)).toBe(false);
  });

  it('no coincide en medio de una palabra', () => {
    expect(coincidePalabra('matica', c)).toBe(false);
  });

  it('un filtro vacío no coincide', () => {
    expect(coincidePalabra('  ¿? ', c)).toBe(false);
  });
});

describe('coincideInstitucion y coincide', () => {
  it('compara la institución completa normalizada', () => {
    expect(coincideInstitucion('ministerio de salud publica mspbs', c)).toBe(true);
    expect(coincideInstitucion('ministerio de salud', c)).toBe(false);
  });

  it('alcanza con que coincida un filtro', () => {
    expect(
      coincide(
        [
          { tipo: 'palabra', valor: 'abogado' },
          { tipo: 'institucion', valor: 'ministerio de salud publica mspbs' },
        ],
        c,
      ),
    ).toBe(true);
    expect(coincide([{ tipo: 'palabra', valor: 'abogado' }], c)).toBe(false);
    expect(coincide([], c)).toBe(false);
  });
});
