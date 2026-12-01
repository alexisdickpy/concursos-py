/** Configuración y recursos que Cloudflare entrega al Worker. */
export interface Env {
  readonly DB: D1Database;
  readonly TELEGRAM_BOT_TOKEN: string;
  readonly TELEGRAM_WEBHOOK_SECRET: string;
  readonly ADMIN_TOKEN: string;
  readonly TELEGRAM_CHANNEL: string;
  readonly DRY_RUN: string;
}

export function isDryRun(env: Pick<Env, 'DRY_RUN'>): boolean {
  return env.DRY_RUN.trim().toLowerCase() === 'true';
}
