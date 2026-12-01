/**
 * Implementación mínima de D1 sobre SQLite en memoria (node:sqlite), para pruebas sin red.
 * Cubre lo que usa el proyecto: prepare, bind, first, all, run, raw y batch.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

type Valor = string | number | null;

class Sentencia {
  constructor(
    private readonly sqlite: DatabaseSync,
    readonly sql: string,
    private readonly valores: readonly Valor[] = [],
  ) {}

  bind(...valores: unknown[]): Sentencia {
    return new Sentencia(this.sqlite, this.sql, valores.map(normalizar));
  }

  async first<T>(columna?: string): Promise<T | null> {
    const fila = this.filas()[0];
    if (!fila) return null;
    return (columna === undefined ? fila : (fila[columna] ?? null)) as T | null;
  }

  async all<T>(): Promise<D1Result<T>> {
    return this.ejecutar<T>();
  }

  async run<T>(): Promise<D1Result<T>> {
    return this.ejecutar<T>();
  }

  async raw<T>(): Promise<T[]> {
    return this.filas().map((fila) => Object.values(fila)) as T[];
  }

  ejecutar<T>(): D1Result<T> {
    const sentencia = this.sqlite.prepare(this.sql);
    const parametros = this.valores as SQLInputValue[];
    if (sentencia.columns().length > 0) {
      return resultado(sentencia.all(...parametros) as T[], 0, 0);
    }
    const info = sentencia.run(...parametros);
    return resultado([] as T[], Number(info.changes), Number(info.lastInsertRowid));
  }

  private filas(): Record<string, unknown>[] {
    return this.sqlite.prepare(this.sql).all(...(this.valores as SQLInputValue[])) as Record<string, unknown>[];
  }
}

function normalizar(valor: unknown): Valor {
  if (valor === undefined) throw new TypeError('D1 no acepta undefined como parámetro');
  if (typeof valor === 'boolean') return valor ? 1 : 0;
  if (valor === null || typeof valor === 'string' || typeof valor === 'number') return valor;
  throw new TypeError(`Tipo de parámetro no soportado: ${typeof valor}`);
}

function resultado<T>(results: T[], changes: number, lastRowId: number): D1Result<T> {
  return {
    results,
    success: true,
    meta: {
      changes,
      last_row_id: lastRowId,
      duration: 0,
      size_after: 0,
      rows_read: 0,
      rows_written: changes,
      changed_db: changes > 0,
    },
  } as D1Result<T>;
}

export class D1Falsa {
  readonly sqlite = new DatabaseSync(':memory:');

  constructor() {
    this.sqlite.exec('PRAGMA foreign_keys = ON');
  }

  prepare(sql: string): Sentencia {
    return new Sentencia(this.sqlite, sql);
  }

  async batch<T>(sentencias: Sentencia[]): Promise<D1Result<T>[]> {
    this.sqlite.exec('BEGIN');
    try {
      const resultados = sentencias.map((s) => s.ejecutar<T>());
      this.sqlite.exec('COMMIT');
      return resultados;
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  async exec(sql: string): Promise<D1ExecResult> {
    this.sqlite.exec(sql);
    return { count: 0, duration: 0 };
  }

  /** Consulta directa para las verificaciones de las pruebas. */
  filas<T = Record<string, unknown>>(sql: string, ...valores: Valor[]): T[] {
    return this.sqlite.prepare(sql).all(...valores) as T[];
  }
}

export function crearBase(): { db: D1Database; d1: D1Falsa } {
  const d1 = new D1Falsa();
  const carpeta = fileURLToPath(new URL('../../migrations/', import.meta.url));
  for (const archivo of readdirSync(carpeta).filter((a) => a.endsWith('.sql')).sort()) {
    d1.sqlite.exec(readFileSync(`${carpeta}${archivo}`, 'utf8'));
  }
  return { db: d1 as unknown as D1Database, d1 };
}
