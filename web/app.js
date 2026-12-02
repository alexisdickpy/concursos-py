'use strict';

(function () {
  const config = window.CONCURSOS_PY || {};
  const api = String(config.api || '').replace(/\/+$/, '');
  const $ = (id) => document.getElementById(id);
  const ENLACE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let concursos = [];
  let porPagina = 20;
  let pagina = 1;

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

  // Escribe un texto con enlaces del tipo [texto](https://...) sin interpretar HTML.
  function escribir(elemento, texto) {
    const partes = [];
    let desde = 0;
    for (const m of texto.matchAll(ENLACE)) {
      partes.push(document.createTextNode(texto.slice(desde, m.index)));
      const a = document.createElement('a');
      a.href = m[2];
      a.rel = 'noopener';
      a.textContent = m[1];
      partes.push(a);
      desde = m.index + m[0].length;
    }
    partes.push(document.createTextNode(texto.slice(desde)));
    elemento.replaceChildren(...partes);
  }

  function aplicarContenido(contenido) {
    for (const elemento of document.querySelectorAll('[data-texto]')) {
      const texto = contenido[elemento.dataset.texto];
      if (typeof texto === 'string' && texto.trim()) escribir(elemento, texto.trim());
    }
    for (const contenedor of document.querySelectorAll('[data-parrafos]')) {
      const lista = contenido[contenedor.dataset.parrafos];
      if (!Array.isArray(lista)) continue;
      const parrafos = lista.filter((t) => typeof t === 'string' && t.trim()).map((t) => {
        const p = document.createElement('p');
        escribir(p, t.trim());
        return p;
      });
      if (parrafos.length) contenedor.replaceChildren(...parrafos);
    }
    if (Number.isInteger(contenido.por_pagina) && contenido.por_pagina >= 5) {
      porPagina = Math.min(contenido.por_pagina, 100);
    }
    if (typeof contenido.logo === 'string' && contenido.logo.trim()) {
      const logo = $('logo');
      if (contenido.logo_descripcion) logo.alt = contenido.logo_descripcion;
      logo.addEventListener('load', () => { logo.hidden = false; });
      logo.src = contenido.logo.trim().replace(/^\/+/, '');
    }
  }

  async function cargarContenido() {
    try {
      const respuesta = await fetch('contenido.json', { cache: 'no-cache' });
      if (respuesta.ok) aplicarContenido(await respuesta.json());
    } catch {
      // Si falla, quedan los textos escritos en index.html.
    }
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

  function filtrados() {
    const buscado = normalizar($('buscar').value).trim().split(/\s+/).filter(Boolean);
    const etapa = $('etapa').value;
    return concursos.filter((c) => {
      if (etapa && c.etapa !== etapa) return false;
      const texto = normalizar(`${c.cargo} ${c.institucion} ${c.tipo}`);
      return buscado.every((palabra) => texto.includes(palabra));
    });
  }

  // Números de página a mostrar: la primera, la última y las vecinas de la actual.
  function numerosDePagina(total, actual) {
    const numeros = [];
    for (let n = 1; n <= total; n++) {
      if (n === 1 || n === total || Math.abs(n - actual) <= 1) numeros.push(n);
      else if (numeros[numeros.length - 1] !== null) numeros.push(null);
    }
    return numeros;
  }

  function boton(texto, destino, etiqueta) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    if (etiqueta) b.setAttribute('aria-label', etiqueta);
    b.addEventListener('click', () => {
      pagina = destino;
      dibujar();
      $('titulo-listado').scrollIntoView({ block: 'start' });
    });
    return b;
  }

  function dibujarPaginas(total) {
    const nav = $('paginas');
    nav.hidden = total <= 1;
    if (total <= 1) {
      nav.replaceChildren();
      return;
    }
    const elementos = [];
    const anterior = boton('Anterior', pagina - 1, 'Página anterior');
    anterior.disabled = pagina === 1;
    elementos.push(anterior);
    for (const n of numerosDePagina(total, pagina)) {
      if (n === null) {
        const puntos = document.createElement('span');
        puntos.textContent = '…';
        puntos.setAttribute('aria-hidden', 'true');
        elementos.push(puntos);
        continue;
      }
      const b = boton(String(n), n, `Página ${n}`);
      if (n === pagina) b.setAttribute('aria-current', 'page');
      elementos.push(b);
    }
    const siguiente = boton('Siguiente', pagina + 1, 'Página siguiente');
    siguiente.disabled = pagina === total;
    elementos.push(siguiente);
    nav.replaceChildren(...elementos);
  }

  function dibujar() {
    const visibles = filtrados();
    const paginas = Math.max(1, Math.ceil(visibles.length / porPagina));
    pagina = Math.min(Math.max(1, pagina), paginas);
    const inicio = (pagina - 1) * porPagina;
    const tramo = visibles.slice(inicio, inicio + porPagina);

    const cuerpo = $('tabla').querySelector('tbody');
    cuerpo.replaceChildren();
    for (const c of tramo) {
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
    dibujarPaginas(paginas);

    const palabra = visibles.length === 1 ? 'concurso' : 'concursos';
    $('estado').textContent =
      visibles.length === 0
        ? 'No hay concursos que coincidan con la búsqueda.'
        : paginas === 1
          ? `${visibles.length} ${palabra}.`
          : `${visibles.length} ${palabra}. Mostrando del ${inicio + 1} al ${inicio + tramo.length}.`;
  }

  function reiniciar() {
    pagina = 1;
    dibujar();
  }

  function sinDatos(mensaje) {
    $('estado').textContent = mensaje;
    $('tabla').hidden = true;
    $('paginas').hidden = true;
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

  async function iniciar() {
    mostrarEnlace('enlace-canal', config.canal);
    mostrarEnlace('enlace-bot', config.bot);
    if (api) {
      $('descarga-csv').href = `${api}/api/concursos.csv`;
      $('descarga-json').href = `${api}/api/concursos.json`;
      $('descargas').hidden = false;
    }
    $('buscar').addEventListener('input', reiniciar);
    $('etapa').addEventListener('change', reiniciar);
    await cargarContenido();
    cargar();
  }

  iniciar();
})();
