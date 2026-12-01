'use strict';

(function () {
  const config = window.CONCURSOS_PY || {};
  const api = String(config.api || '').replace(/\/+$/, '');
  const $ = (id) => document.getElementById(id);
  let concursos = [];

  function normalizar(texto) {
    return String(texto || '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
  }

  function fecha(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : 'Sin dato';
  }

  function mostrarEnlace(id, url) {
    const enlace = $(id);
    if (url) {
      enlace.href = url;
      enlace.hidden = false;
    }
  }

  function celda(fila, texto, etiqueta) {
    const td = document.createElement('td');
    td.textContent = texto;
    if (etiqueta) td.dataset.etiqueta = etiqueta;
    fila.appendChild(td);
    return td;
  }

  function dibujar() {
    const buscado = normalizar($('buscar').value).trim().split(/\s+/).filter(Boolean);
    const etapa = $('etapa').value;
    const visibles = concursos.filter((c) => {
      if (etapa && c.etapa !== etapa) return false;
      const texto = normalizar(`${c.cargo} ${c.institucion} ${c.tipo}`);
      return buscado.every((palabra) => texto.includes(palabra));
    });

    const cuerpo = $('tabla').querySelector('tbody');
    cuerpo.replaceChildren();
    for (const c of visibles) {
      const fila = document.createElement('tr');
      const cargo = celda(fila, c.cargo);
      const id = document.createElement('span');
      id.className = 'id';
      id.textContent = `ID ${c.id}`;
      cargo.appendChild(id);
      celda(fila, c.institucion, 'Institución');
      celda(fila, fecha(c.fin_postulacion), 'Cierre');
      celda(fila, c.estado, 'Estado');
      const enlace = document.createElement('a');
      enlace.href = c.url;
      enlace.rel = 'noopener';
      enlace.textContent = 'Ver en Paraguay Concursa';
      celda(fila, '').appendChild(enlace);
      cuerpo.appendChild(fila);
    }
    $('tabla').hidden = visibles.length === 0;
    $('estado').textContent =
      visibles.length === 0
        ? 'No hay concursos que coincidan con la búsqueda.'
        : `${visibles.length} ${visibles.length === 1 ? 'concurso' : 'concursos'}.`;
  }

  function sinDatos(mensaje) {
    $('estado').textContent = mensaje;
    $('tabla').hidden = true;
  }

  async function cargar() {
    if (!api) {
      sinDatos('El listado estará disponible muy pronto. Mientras tanto, consultá Paraguay Concursa.');
      return;
    }
    try {
      const respuesta = await fetch(`${api}/api/concursos.json?limite=2000`);
      if (!respuesta.ok) throw new Error(String(respuesta.status));
      const datos = await respuesta.json();
      concursos = Array.isArray(datos.concursos) ? datos.concursos : [];
      dibujar();
    } catch {
      sinDatos('No pudimos cargar el listado en este momento. Probá de nuevo en unos minutos o consultá Paraguay Concursa.');
    }
  }

  function iniciar() {
    mostrarEnlace('enlace-canal', config.canal);
    mostrarEnlace('enlace-bot', config.bot);
    if (api) {
      $('descarga-csv').href = `${api}/api/concursos.csv`;
      $('descarga-json').href = `${api}/api/concursos.json`;
      $('descargas').hidden = false;
    }
    if (config.logo) {
      const logo = $('logo');
      logo.addEventListener('load', () => { logo.hidden = false; });
      logo.src = config.logo;
    }
    $('buscar').addEventListener('input', dibujar);
    $('etapa').addEventListener('change', dibujar);
    cargar();
  }

  iniciar();
})();
