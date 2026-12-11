import { loadConfig } from './config';

describe('loadConfig', () => {
  it('requires STEAM_API_KEY', () => {
    expect(() => loadConfig({})).toThrow('STEAM_API_KEY is not set');
  });

  it('reads defaults and splits CORS origins', () => {
    expect(loadConfig({ STEAM_API_KEY: 'k' })).toEqual({
      steamApiKey: 'k',
      host: 'localhost',
      port: 3333,
      corsOrigins: ['*'],
      igdb: undefined
    });
    expect(loadConfig({ STEAM_API_KEY: 'k', CORS_ORIGINS: 'a, b' }).corsOrigins).toEqual(['a', 'b']);
  });

  it('reads IGDB credentials and throttle, defaulting to 4 requests a second', () => {
    const env = { STEAM_API_KEY: 'k', IGDB_CLIENT_ID: 'id', IGDB_CLIENT_SECRET: 's' };
    expect(loadConfig(env).igdb).toEqual({ clientId: 'id', clientSecret: 's', requestsPerSecond: 4 });
    expect(loadConfig({ ...env, IGDB_REQUESTS_PER_SECOND: '2' }).igdb?.requestsPerSecond).toBe(2);
    expect(() => loadConfig({ ...env, IGDB_REQUESTS_PER_SECOND: '0' })).toThrow('IGDB_REQUESTS_PER_SECOND');
    expect(loadConfig({ STEAM_API_KEY: 'k', IGDB_CLIENT_ID: 'id' }).igdb).toBeUndefined();
  });
});
