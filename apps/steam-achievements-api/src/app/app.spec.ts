import { AddressInfo } from 'node:net';
import { Server } from 'node:http';
import { SteamWebApiError } from '@steam-achievements/server/steam-web-api';
import { AppOptions, createApp, SteamDataSource } from './app';

const STEAM_ID = '76561197960287930';

function fakeSteam(): jest.Mocked<SteamDataSource> {
  return {
    resolveVanityUrl: jest.fn().mockResolvedValue(STEAM_ID),
    getPlayerSummary: jest.fn(),
    getOwnedGames: jest.fn().mockResolvedValue([]),
    getRecentlyPlayedGames: jest.fn().mockResolvedValue([]),
    getPlayerGameAchievements: jest.fn(),
    getPlayerGameProgress: jest.fn()
  };
}

describe('steam-achievements-api', () => {
  let server: Server;
  let baseUrl: string;
  let steam: jest.Mocked<SteamDataSource>;

  async function start(corsOrigins = ['*'], metadata?: AppOptions['metadata']) {
    steam = fakeSteam();
    server = createApp({ steam, corsOrigins, metadata }).listen(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  }

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('serves game metadata for a batch of app ids, uncached', async () => {
    const getMetadata = jest.fn().mockResolvedValue([{ appId: 400, sources: ['igdb'] }]);
    await start(['*'], { getMetadata });
    const res = await fetch(`${baseUrl}/games/metadata?appIds=400,620`);
    expect(await res.json()).toEqual([{ appId: 400, sources: ['igdb'] }]);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(getMetadata).toHaveBeenCalledWith([400, 620]);
  });

  it('answers 501 when metadata is not configured and 400 without app ids', async () => {
    await start();
    expect((await fetch(`${baseUrl}/games/metadata?appIds=1`)).status).toBe(501);
    await new Promise((resolve) => server.close(resolve));
    await start(['*'], { getMetadata: jest.fn() });
    expect((await fetch(`${baseUrl}/games/metadata`)).status).toBe(400);
  });

  it('reports health', async () => {
    await start();
    const res = await fetch(`${baseUrl}/health`);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('resolves a vanity name', async () => {
    await start();
    const res = await fetch(`${baseUrl}/players/resolve?vanity=gaben`);
    expect(await res.json()).toEqual({ steamId: STEAM_ID });
    expect(steam.resolveVanityUrl).toHaveBeenCalledWith('gaben');
    expect(res.headers.get('cache-control')).toContain('max-age');
  });

  it('passes the app id as a number', async () => {
    await start();
    steam.getPlayerGameAchievements.mockResolvedValue({
      steamId: STEAM_ID,
      appId: 400,
      gameName: 'Portal',
      unlockedCount: 0,
      totalCount: 0,
      percentComplete: 0,
      achievements: []
    });
    await fetch(`${baseUrl}/players/${STEAM_ID}/games/400/achievements`);
    expect(steam.getPlayerGameAchievements).toHaveBeenCalledWith(STEAM_ID, 400);
  });

  it('serves per-game progress', async () => {
    await start();
    const progress = { appId: 400, hasAchievements: true, unlockedCount: 1, totalCount: 2, percentComplete: 50 };
    steam.getPlayerGameProgress.mockResolvedValue(progress);
    const res = await fetch(`${baseUrl}/players/${STEAM_ID}/games/400/progress`);
    expect(await res.json()).toEqual(progress);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(steam.getPlayerGameProgress).toHaveBeenCalledWith(STEAM_ID, 400);
  });

  it('answers Steam errors with their status and message', async () => {
    await start();
    steam.getOwnedGames.mockRejectedValue(new SteamWebApiError('This Steam profile is private.', 403));
    const res = await fetch(`${baseUrl}/players/${STEAM_ID}/games`);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ status: 403, message: 'This Steam profile is private.' });
  });

  it('only echoes allowed origins', async () => {
    await start(['http://localhost:4323']);
    const allowed = await fetch(`${baseUrl}/health`, { headers: { origin: 'http://localhost:4323' } });
    const other = await fetch(`${baseUrl}/health`, { headers: { origin: 'https://evil.example' } });
    expect(allowed.headers.get('access-control-allow-origin')).toBe('http://localhost:4323');
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });
});
