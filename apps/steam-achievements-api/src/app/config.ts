export interface ApiConfig {
  steamApiKey: string;
  host: string;
  port: number;
  /** Origins allowed to call the API from a browser; ['*'] allows any. */
  corsOrigins: string[];
}

/**
 * Reads the proxy's settings from environment variables. Nx loads `.env` files from the workspace
 * and project folders when it runs a task, so locally put STEAM_API_KEY in
 * apps/steam-achievements-api/.env (git-ignored). See .env.example.
 */
export function loadConfig(env: NodeJS.ProcessEnv): ApiConfig {
  const steamApiKey = env['STEAM_API_KEY']?.trim();
  if (!steamApiKey) {
    throw new Error(
      'STEAM_API_KEY is not set. Get a key at https://steamcommunity.com/dev/apikey and put it in ' +
        'apps/steam-achievements-api/.env (see .env.example) or the environment.'
    );
  }
  return {
    steamApiKey,
    host: env['HOST'] ?? 'localhost',
    port: env['PORT'] ? Number(env['PORT']) : 3333,
    corsOrigins: (env['CORS_ORIGINS'] ?? '*')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  };
}
