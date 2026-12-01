import type { Env } from '../../src/env';
import { crearBase } from './d1';

export function crearEnv(cambios: Partial<Env> = {}) {
  const { db, d1 } = crearBase();
  const env: Env = {
    DB: db,
    TELEGRAM_BOT_TOKEN: 'token-de-prueba',
    TELEGRAM_WEBHOOK_SECRET: 'secreto-de-prueba',
    ADMIN_TOKEN: 'admin-de-prueba',
    TELEGRAM_CHANNEL: '@CanalPrueba',
    DRY_RUN: 'true',
    ...cambios,
  };
  return { env, d1 };
}
