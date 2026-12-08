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
      corsOrigins: ['*']
    });
    expect(loadConfig({ STEAM_API_KEY: 'k', CORS_ORIGINS: 'a, b' }).corsOrigins).toEqual(['a', 'b']);
  });
});
