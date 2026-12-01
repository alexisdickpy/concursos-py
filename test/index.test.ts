import { describe, expect, it } from 'vitest';
import { isDryRun } from '../src/env';
import worker from '../src/index';

describe('worker', () => {
  it('responde en la raíz', async () => {
    const response = await worker.fetch(new Request('https://ejemplo.test/'));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('Servicio independiente');
  });

  it('devuelve 404 en rutas desconocidas', async () => {
    const response = await worker.fetch(new Request('https://ejemplo.test/nada'));
    expect(response.status).toBe(404);
  });
});

describe('isDryRun', () => {
  it('reconoce el valor true sin importar mayúsculas', () => {
    expect(isDryRun({ DRY_RUN: 'TRUE' })).toBe(true);
    expect(isDryRun({ DRY_RUN: 'false' })).toBe(false);
    expect(isDryRun({ DRY_RUN: '' })).toBe(false);
  });
});
