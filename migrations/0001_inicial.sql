-- Esquema inicial de Concursos PY (ver docs/ARQUITECTURA.md §4).

CREATE TABLE concursos (
  id INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  tipo TEXT NOT NULL,
  institucion TEXT NOT NULL,
  vacancias INTEGER,
  estado TEXT NOT NULL,
  etiqueta TEXT,
  stage TEXT NOT NULL CHECK (stage IN ('ps', 'ev', 'fn')),
  inicio_postulacion TEXT,
  fin_postulacion TEXT,
  url TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX concursos_stage ON concursos (stage, id);
CREATE INDEX concursos_institucion ON concursos (institucion);

CREATE TABLE cambios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  concurso_id INTEGER NOT NULL REFERENCES concursos (id) ON DELETE CASCADE,
  campo TEXT NOT NULL CHECK (campo IN ('estado', 'inicio_postulacion', 'fin_postulacion')),
  antes TEXT,
  despues TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX cambios_concurso ON cambios (concurso_id);

CREATE TABLE suscriptores (
  chat_id INTEGER PRIMARY KEY,
  modo TEXT NOT NULL DEFAULT 'todos' CHECK (modo IN ('todos', 'filtros')),
  pausado INTEGER NOT NULL DEFAULT 0 CHECK (pausado IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE filtros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL REFERENCES suscriptores (chat_id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('palabra', 'institucion')),
  valor TEXT NOT NULL,
  etiqueta TEXT NOT NULL,
  UNIQUE (chat_id, tipo, valor)
);

CREATE TABLE seguimientos (
  chat_id INTEGER NOT NULL REFERENCES suscriptores (chat_id) ON DELETE CASCADE,
  concurso_id INTEGER NOT NULL REFERENCES concursos (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (chat_id, concurso_id)
);
CREATE INDEX seguimientos_concurso ON seguimientos (concurso_id);

CREATE TABLE envios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL,
  texto TEXT NOT NULL,
  concurso_id INTEGER,
  botones TEXT,
  intentos INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX envios_chat ON envios (chat_id);

CREATE TABLE meta (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);
