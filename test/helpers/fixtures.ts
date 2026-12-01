import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function leerFixture(nombre: string): string {
  return readFileSync(fileURLToPath(new URL(`../fixtures/${nombre}`, import.meta.url)), 'utf8');
}
