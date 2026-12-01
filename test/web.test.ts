import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const leer = (archivo: string) => readFileSync(fileURLToPath(new URL(`../web/${archivo}`, import.meta.url)), 'utf8');

describe('web', () => {
  const html = leer('index.html');

  it('incluye el aviso de independencia, la fuente y la licencia', () => {
    expect(html).toContain('Servicio independiente, no oficial');
    expect(html).toContain('https://paraguayconcursa.mef.gov.py');
    expect(html).toContain('CC BY 4.0');
    expect(html).toContain('lang="es-PY"');
  });

  it('carga los archivos que existen', () => {
    for (const archivo of ['estilos.css', 'config.js', 'app.js']) {
      expect(html).toContain(archivo);
      expect(leer(archivo).length).toBeGreaterThan(0);
    }
  });

  it('concentra los enlaces configurables en config.js', () => {
    const config = leer('config.js');
    for (const clave of ['api:', 'canal:', 'bot:', 'logo:']) expect(config).toContain(clave);
  });

  it('no inserta HTML con datos externos', () => {
    expect(leer('app.js')).not.toMatch(/innerHTML|insertAdjacentHTML|document\.write/);
  });
});
