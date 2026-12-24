import { RateLimiter } from '@worthyd/shared/utils/rate-limiter';
import { IgdbMetadataSource } from './igdb.source';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

interface Call {
  url: string;
  body?: string;
  headers?: Record<string, string>;
}

function igdbWith(handlers: { externals?: () => Response; times?: () => Response; token?: () => Response }) {
  const calls: Call[] = [];
  const fetchFn = jest.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, body: init?.body as string, headers: init?.headers as Record<string, string> });
    if (url.includes('oauth2/token')) return handlers.token?.() ?? json({ access_token: 'tok', expires_in: 3600 });
    if (url.endsWith('/external_games')) return handlers.externals?.() ?? json([]);
    if (url.endsWith('/game_time_to_beats')) return handlers.times?.() ?? json([]);
    return json({}, 404);
  }) as unknown as typeof fetch;
  const scheduled: number[] = [];
  const limiter: RateLimiter = {
    requestsPerSecond: 4,
    schedule: (task) => {
      scheduled.push(1);
      return task();
    }
  };
  const source = new IgdbMetadataSource({ clientId: 'id', clientSecret: 'secret', fetchFn, limiter });
  return { source, calls, scheduled };
}

describe('IgdbMetadataSource', () => {
  it('matches Steam app ids to IGDB games and reads their time to beat', async () => {
    const { source, calls, scheduled } = igdbWith({
      externals: () =>
        json([
          { game: 100, uid: '400' },
          { game: 200, uid: '620' }
        ]),
      times: () => json([{ game_id: 100, hastily: 10800, normally: 18000, completely: 36000, count: 52 }])
    });

    const result = await source.fetch([400, 620, 999]);

    expect(result.get(400)).toEqual({
      igdbId: 100,
      timeToBeat: { hastilySeconds: 10800, normallySeconds: 18000, completelySeconds: 36000, submissions: 52 }
    });
    expect(result.get(620)).toEqual({ igdbId: 200, timeToBeat: undefined });
    expect(result.has(999)).toBe(false);

    const [, externals, times] = calls;
    expect(externals.body).toBe(
      'fields game,uid; where external_game_source = 1 & uid = ("400","620","999"); limit 500;'
    );
    expect(externals.headers).toMatchObject({ 'Client-ID': 'id', Authorization: 'Bearer tok' });
    expect(times.body).toBe('fields game_id,hastily,normally,completely,count; where game_id = (100,200); limit 500;');
    expect(scheduled).toHaveLength(2);
  });

  it('skips the time query when no game matched', async () => {
    const { source, calls } = igdbWith({});
    await expect(source.fetch([1])).resolves.toEqual(new Map());
    expect(calls.map((c) => c.url.split('/').pop())).toEqual([expect.stringContaining('token'), 'external_games']);
  });

  it('reuses the token and renews it once after a 401', async () => {
    let externalsCalls = 0;
    const { source, calls } = igdbWith({ externals: () => (++externalsCalls === 2 ? json({}, 401) : json([])) });
    await source.fetch([1]);
    await source.fetch([1]);
    expect(calls.filter((c) => c.url.includes('oauth2/token'))).toHaveLength(2);
  });

  it('answers 503 when IGDB rate limits and 502 for bad credentials, without echoing them', async () => {
    await expect(igdbWith({ externals: () => json({}, 429) }).source.fetch([1])).rejects.toMatchObject({ status: 503 });
    const badToken = igdbWith({ token: () => json({ message: 'invalid client secret' }, 400) }).source.fetch([1]);
    await expect(badToken).rejects.toMatchObject({ status: 502 });
    await expect(badToken).rejects.not.toThrow('secret');
  });

  it('ignores zero times', async () => {
    const { source } = igdbWith({
      externals: () => json([{ game: 1, uid: '5' }]),
      times: () => json([{ game_id: 1, hastily: 0, normally: 0, completely: 0, count: 0 }])
    });
    expect((await source.fetch([5])).get(5)?.timeToBeat).toBeUndefined();
  });

  it('needs credentials', () => {
    expect(() => new IgdbMetadataSource({ clientId: '', clientSecret: 'x' })).toThrow('client id');
  });
});
