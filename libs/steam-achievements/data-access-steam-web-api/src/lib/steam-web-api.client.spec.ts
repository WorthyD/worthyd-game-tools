import { SteamWebApiClient, SteamWebApiError } from './steam-web-api.client';

const STEAM_ID = '76561197960287930';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function clientWith(routes: Record<string, () => Response>) {
  const calls: URL[] = [];
  const fetchFn = jest.fn(async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    calls.push(url);
    const route = Object.keys(routes).find((path) => url.pathname.includes(path));
    return route ? routes[route]() : jsonResponse({}, 404);
  }) as unknown as typeof fetch;
  return { client: new SteamWebApiClient({ apiKey: 'test-key', fetchFn }), calls };
}

describe('SteamWebApiClient', () => {
  it('needs an API key', () => {
    expect(() => new SteamWebApiClient({ apiKey: '' })).toThrow('API key');
  });

  it('resolves a vanity name to a Steam id and sends the key', async () => {
    const { client, calls } = clientWith({
      ResolveVanityURL: () => jsonResponse({ response: { success: 1, steamid: STEAM_ID } })
    });

    await expect(client.resolveVanityUrl('gabelogannewell')).resolves.toBe(STEAM_ID);
    expect(calls[0].searchParams.get('key')).toBe('test-key');
    expect(calls[0].searchParams.get('vanityurl')).toBe('gabelogannewell');
  });

  it('answers 404 for an unknown vanity name', async () => {
    const { client } = clientWith({
      ResolveVanityURL: () => jsonResponse({ response: { success: 42, message: 'No match' } })
    });

    await expect(client.resolveVanityUrl('nobody')).rejects.toMatchObject({ status: 404 });
  });

  it('rejects a malformed Steam id without calling Steam', async () => {
    const { client, calls } = clientWith({});

    await expect(client.getOwnedGames('123')).rejects.toBeInstanceOf(SteamWebApiError);
    expect(calls).toHaveLength(0);
  });

  it('maps owned games, most played first', async () => {
    const { client } = clientWith({
      GetOwnedGames: () =>
        jsonResponse({
          response: {
            games: [
              { appid: 10, name: 'Counter-Strike', playtime_forever: 5, img_icon_url: 'abc' },
              { appid: 440, name: 'Team Fortress 2', playtime_forever: 900, playtime_2weeks: 30 }
            ]
          }
        })
    });

    const games = await client.getOwnedGames(STEAM_ID);

    expect(games.map((g) => g.appId)).toEqual([440, 10]);
    expect(games[0]).toMatchObject({ playtimeTwoWeeksMinutes: 30, iconUrl: null });
    expect(games[1].iconUrl).toContain('/apps/10/abc.jpg');
  });

  it('joins player achievements with the schema and global percentages', async () => {
    const { client, calls } = clientWith({
      GetPlayerAchievements: () =>
        jsonResponse({
          playerstats: {
            gameName: 'Portal',
            success: true,
            achievements: [
              { apiname: 'A', achieved: 1, unlocktime: 1700000000 },
              { apiname: 'B', achieved: 0, unlocktime: 0 }
            ]
          }
        }),
      GetSchemaForGame: () =>
        jsonResponse({
          game: {
            availableGameStats: {
              achievements: [
                { name: 'A', displayName: 'First', hidden: 0, icon: 'a.jpg', icongray: 'a-g.jpg' },
                { name: 'B', displayName: 'Second', hidden: 1, icon: 'b.jpg', icongray: 'b-g.jpg' }
              ]
            }
          }
        }),
      GetGlobalAchievementPercentagesForApp: () =>
        jsonResponse({ achievementpercentages: { achievements: [{ name: 'A', percent: '61.5' }] } })
    });

    const result = await client.getPlayerGameAchievements(STEAM_ID, 400);

    expect(result).toMatchObject({ gameName: 'Portal', unlockedCount: 1, totalCount: 2, percentComplete: 50 });
    expect(result.achievements[0]).toMatchObject({ achieved: true, unlockedAt: 1700000000, globalPercent: 61.5 });
    expect(result.achievements[1]).toMatchObject({ achieved: false, hidden: true, globalPercent: undefined });
    const globalCall = calls.find((c) => c.pathname.includes('GetGlobalAchievementPercentagesForApp'));
    expect(globalCall?.searchParams.has('key')).toBe(false);
  });

  it("turns a private profile into a 403 with Steam's reason", async () => {
    const { client } = clientWith({
      GetPlayerAchievements: () =>
        jsonResponse({ playerstats: { success: false, error: 'Profile is not public' } }, 403),
      GetSchemaForGame: () => jsonResponse({}),
      GetGlobalAchievementPercentagesForApp: () => jsonResponse({})
    });

    await expect(client.getPlayerGameAchievements(STEAM_ID, 400)).rejects.toMatchObject({
      status: 403,
      message: 'Profile is not public'
    });
  });

  it('hides an invalid-key failure behind a 502', async () => {
    const { client } = clientWith({ GetPlayerSummaries: () => jsonResponse({}, 401) });

    await expect(client.getPlayerSummary(STEAM_ID)).rejects.toMatchObject({ status: 502 });
  });

  describe('getPlayerGameProgress', () => {
    it('counts unlocked achievements with one Steam call', async () => {
      const { client, calls } = clientWith({
        GetPlayerAchievements: () =>
          jsonResponse({
            playerstats: {
              success: true,
              achievements: [
                { apiname: 'A', achieved: 1, unlocktime: 1 },
                { apiname: 'B', achieved: 1, unlocktime: 2 },
                { apiname: 'C', achieved: 0, unlocktime: 0 }
              ]
            }
          })
      });

      await expect(client.getPlayerGameProgress(STEAM_ID, 400)).resolves.toEqual({
        appId: 400,
        hasAchievements: true,
        unlockedCount: 2,
        totalCount: 3,
        percentComplete: 67,
        // The global rates request failed (no route), but it was made.
        globalRatesFetched: true
      });
      expect(calls).toHaveLength(2);
    });

    it('finds the rarest unlocked achievement from the global unlock rates', async () => {
      const { client, calls } = clientWith({
        GetPlayerAchievements: () =>
          jsonResponse({
            playerstats: {
              success: true,
              achievements: [
                { apiname: 'A', achieved: 1, unlocktime: 1 },
                { apiname: 'B', achieved: 1, unlocktime: 2 },
                { apiname: 'C', achieved: 0, unlocktime: 0 }
              ]
            }
          }),
        GetGlobalAchievementPercentagesForApp: () =>
          jsonResponse({
            achievementpercentages: {
              achievements: [
                { name: 'A', percent: '40.5' },
                { name: 'B', percent: 3.2 },
                { name: 'C', percent: 0.1 }
              ]
            }
          })
      });

      const result = await client.getPlayerGameProgress(STEAM_ID, 400);
      expect(result.rarestUnlockedPercent).toBe(3.2);
      expect(result.globalAveragePercent).toBeCloseTo((40.5 + 3.2 + 0.1) / 3);
      expect(result.globalMedianPercent).toBe(3.2);
      expect(result.globalRarestPercent).toBe(0.1);
      expect(calls[1].searchParams.get('key')).toBeNull();
    });

    it('has global unlock rates but no rarest unlock when nothing is unlocked', async () => {
      const { client } = clientWith({
        GetPlayerAchievements: () =>
          jsonResponse({
            playerstats: {
              success: true,
              achievements: [
                { apiname: 'A', achieved: 0, unlocktime: 0 },
                { apiname: 'B', achieved: 0, unlocktime: 0 }
              ]
            }
          }),
        GetGlobalAchievementPercentagesForApp: () =>
          jsonResponse({
            achievementpercentages: {
              achievements: [
                { name: 'A', percent: 10 },
                { name: 'B', percent: 30 }
              ]
            }
          })
      });

      const result = await client.getPlayerGameProgress(STEAM_ID, 400);
      expect(result.rarestUnlockedPercent).toBeUndefined();
      expect(result.globalAveragePercent).toBe(20);
      expect(result.globalMedianPercent).toBe(20);
    });

    it('reports a game without stats as having no achievements', async () => {
      const { client } = clientWith({
        GetPlayerAchievements: () =>
          jsonResponse({ playerstats: { success: false, error: 'Requested app has no stats' } }, 400)
      });

      await expect(client.getPlayerGameProgress(STEAM_ID, 10)).resolves.toMatchObject({
        hasAchievements: false,
        totalCount: 0
      });
    });

    it('still fails for a private profile', async () => {
      const { client } = clientWith({
        GetPlayerAchievements: () =>
          jsonResponse({ playerstats: { success: false, error: 'Profile is not public' } }, 403)
      });

      await expect(client.getPlayerGameProgress(STEAM_ID, 10)).rejects.toMatchObject({ status: 403 });
    });
  });
});
