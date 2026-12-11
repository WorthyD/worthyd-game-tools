export interface ApiConfig {
  steamApiKey: string;
  host: string;
  port: number;
  /** Origins allowed to call the API from a browser; ['*'] allows any. */
  corsOrigins: string[];
  /** Twitch app credentials for IGDB metadata; metadata is off when missing. */
  igdb?: { clientId: string; clientSecret: string; requestsPerSecond: number };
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
  const igdbClientId = env['IGDB_CLIENT_ID']?.trim();
  const igdbClientSecret = env['IGDB_CLIENT_SECRET']?.trim();
  const igdbRate = env['IGDB_REQUESTS_PER_SECOND'] ? Number(env['IGDB_REQUESTS_PER_SECOND']) : 4;
  if (!(igdbRate > 0)) {
    throw new Error('IGDB_REQUESTS_PER_SECOND must be a number above 0.');
  }
  return {
    steamApiKey,
    host: env['HOST'] ?? 'localhost',
    port: env['PORT'] ? Number(env['PORT']) : 3333,
    corsOrigins: (env['CORS_ORIGINS'] ?? '*')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    igdb:
      igdbClientId && igdbClientSecret
        ? { clientId: igdbClientId, clientSecret: igdbClientSecret, requestsPerSecond: igdbRate }
        : undefined
  };
}
