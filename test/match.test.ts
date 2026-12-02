import { describe, expect, it } from 'vitest';
import { coincideInstitucion, normalizar } from '../src/match';
import { concurso } from './helpers/datos';

describe('normalizar', () => {
  it('quita tildes, mayúsculas y signos', () => {
    expect(normalizar('  Técnico-en  INFORMÁTICA (MSPBS) ')).toBe('tecnico en informatica mspbs');
    expect(normalizar('Ñandutí')).toBe('nanduti');
  });
});

describe('coincideInstitucion', () => {
  const c = concurso(1, { institucion: 'MINISTERIO DE SALUD PÚBLICA (MSPBS)' });

  it('compara el nombre completo normalizado', () => {
    expect(coincideInstitucion(new Set(['ministerio de salud publica mspbs']), c)).toBe(true);
    expect(coincideInstitucion(new Set(['ministerio de salud']), c)).toBe(false);
    expect(coincideInstitucion(new Set(), c)).toBe(false);
  });
});
