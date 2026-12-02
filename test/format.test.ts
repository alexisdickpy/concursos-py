import { describe, expect, it } from 'vitest';
import { enlaceSeguir, escapar, fechaLegible, mensajeCambios, mensajeConcurso, separarCodigo } from '../src/format';
import { concurso } from './helpers/datos';

describe('escapar', () => {
  it('escapa los caracteres especiales de HTML', () => {
    expect(escapar('<b>"A & B"</b>')).toBe('&lt;b&gt;&quot;A &amp; B&quot;&lt;/b&gt;');
  });
});

describe('fechaLegible', () => {
  it('muestra fecha y hora de Paraguay', () => {
    expect(fechaLegible('2026-12-07T16:00:00-03:00')).toBe('07/12/2026 16:00');
    expect(fechaLegible(null)).toBe('sin dato');
  });
});

describe('mensajeConcurso', () => {
  const c = concurso(42, { titulo: 'JEFE <DE> ÁREA & CO', etiqueta: 'Ad-Referéndum' });

  it('incluye los datos, la fuente y el aviso de independencia, escapados', () => {
    const { texto } = mensajeConcurso(c, 'canal', 'ConcursosPYBot');
    expect(texto).toContain('<b>JEFE &lt;DE&gt; ÁREA &amp; CO</b>');
    expect(texto).toContain('Institución: MINISTERIO DE ECONOMÍA Y FINANZAS (MEF)');
    expect(texto).toContain('Vacancias: 2');
    expect(texto).toContain('Inicio de postulación: 01/12/2026 08:00\nCierre de postulación: 07/12/2026 16:00');
    expect(texto).toContain('Estado: En Postulación · Ad-Referéndum');
    expect(texto).toContain('ID: 42');
    expect(texto).toContain(`Fuente <a href="${c.url}">Paraguay Concursa</a> (MEF).`);
    expect(texto).not.toContain('Servicio independiente');
  });

  it('en el canal enlaza al bot para seguir el concurso', () => {
    const { botones } = mensajeConcurso(c, 'canal', 'ConcursosPYBot');
    expect(botones).toEqual([
      [{ text: 'Ver en Paraguay Concursa', url: c.url }],
      [{ text: 'Seguir en el bot', url: 'https://t.me/ConcursosPYBot?start=seguir_42' }],
    ]);
  });

  it('en el canal omite el botón del bot si todavía no se conoce', () => {
    expect(mensajeConcurso(c, 'canal', null).botones).toHaveLength(1);
  });

  it('en privado ofrece seguir con un botón', () => {
    expect(mensajeConcurso(c, 'privado', null).botones?.[1]).toEqual([
      { text: 'Seguir este concurso', callback_data: 'seguir:42' },
    ]);
  });

  it('recorta campos excesivamente largos', () => {
    const largo = mensajeConcurso(concurso(1, { titulo: 'X'.repeat(1000) }), 'canal', null);
    expect(largo.texto.length).toBeLessThan(1000);
  });

  it('arma el enlace profundo', () => {
    expect(enlaceSeguir('ConcursosPYBot', 7)).toBe('https://t.me/ConcursosPYBot?start=seguir_7');
  });
});

describe('mensajeCambios', () => {
  it('avisa una prórroga', () => {
    const c = concurso(5, { finPostulacion: '2026-12-10T16:00:00-03:00' });
    const { texto, botones } = mensajeCambios(c, [
      { concurso: c, campo: 'fin_postulacion', antes: '2026-12-07T16:00:00-03:00', despues: '2026-12-10T16:00:00-03:00' },
    ]);
    expect(texto).toContain('Prórroga de un concurso que seguís');
    expect(texto).toContain('Cierre de postulación: antes 07/12/2026 16:00, ahora <b>10/12/2026 16:00</b>');
    expect(botones?.[1]).toEqual([{ text: 'Dejar de seguir', callback_data: 'dejar:5' }]);
  });

  it('avisa un cambio de estado', () => {
    const c = concurso(5, { estado: 'En Evaluación' });
    const { texto } = mensajeCambios(c, [{ concurso: c, campo: 'estado', antes: 'En Postulación', despues: 'En Evaluación' }]);
    expect(texto).toContain('Novedad de un concurso que seguís');
    expect(texto).toContain('Estado: antes En Postulación, ahora <b>En Evaluación</b>');
  });
});

describe('separarCodigo', () => {
  it('separa el código del final del título', () => {
    expect(separarCodigo('ASISTENTE DE COMUNICACIÓN - 848NA_CPIEP_MTESS-SINAFOCAL')).toEqual({
      cargo: 'ASISTENTE DE COMUNICACIÓN',
      codigo: '848NA_CPIEP_MTESS-SINAFOCAL',
    });
    expect(separarCodigo('JEFE DE ÁREA - ADMINISTRACIÓN')).toEqual({ cargo: 'JEFE DE ÁREA - ADMINISTRACIÓN', codigo: null });
    expect(separarCodigo('ENCUADRAMIENTO')).toEqual({ cargo: 'ENCUADRAMIENTO', codigo: null });
  });
});
