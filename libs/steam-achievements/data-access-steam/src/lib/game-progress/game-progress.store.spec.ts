import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameAchievement, GameProgress, OwnedGame } from '@steam-achievements/models';
import { provideSteamAchievements } from '../steam-achievements.config';
import { CachedGameProgress, GAME_PROGRESS_CACHE, GameProgressCache } from './game-progress-cache';
import { GameProgressStore } from './game-progress.store';

const STEAM_ID = '76561197960287930';
const NOW = 1_800_000_000;

const game = (appId: number, lastPlayedAt?: number, hasCommunityVisibleStats = true): OwnedGame => ({
  appId,
  name: `Game ${appId}`,
  iconUrl: null,
  headerImageUrl: '',
  playtimeMinutes: 0,
  playtimeTwoWeeksMinutes: 0,
  lastPlayedAt,
  hasCommunityVisibleStats
});

const progress = (appId: number, unlockedCount: number, totalCount: number): GameProgress => ({
  appId,
  hasAchievements: totalCount > 0,
  unlockedCount,
  totalCount,
  percentComplete: totalCount ? Math.round((unlockedCount / totalCount) * 100) : 0
});

const achievement = (apiName: string, achieved: boolean, globalPercent: number | undefined): GameAchievement => ({
  apiName,
  displayName: apiName,
  description: '',
  iconUrl: '',
  iconGrayUrl: '',
  hidden: false,
  achieved,
  globalPercent
});

class MemoryCache implements GameProgressCache {
  data = new Map<string, CachedGameProgress[]>();
  load = jest.fn(async (steamId: string) => this.data.get(steamId) ?? []);
  save = jest.fn(async (steamId: string, value: CachedGameProgress[]) => {
    this.data.set(steamId, value);
  });
  clear = jest.fn(async (steamId: string) => {
    this.data.delete(steamId);
  });
}

/** Lets pending promise callbacks (cache reads, HTTP results) run. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('GameProgressStore', () => {
  let cache: MemoryCache;
  let http: HttpTestingController;
  let store: InstanceType<typeof GameProgressStore>;

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW * 1000);
    cache = new MemoryCache();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideSteamAchievements({ apiBaseUrl: '/api' }),
        { provide: GAME_PROGRESS_CACHE, useValue: cache }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(GameProgressStore);
  });

  afterEach(() => {
    http.verify();
    jest.restoreAllMocks();
  });

  const url = (appId: number) => `/api/players/${STEAM_ID}/games/${appId}/progress`;

  it('seeds every game with stats, skips games without, and saves the result', async () => {
    const done = store.sync(STEAM_ID, [game(1, 10), game(2, 20), game(3, 30, false)]);
    await settle();

    expect(store.status()).toBe('crawling');
    expect(store.total()).toBe(2);
    expect(store.progress()[3]).toMatchObject({ hasAchievements: false });
    http.expectOne(url(2)).flush(progress(2, 5, 5));
    http.expectOne(url(1)).flush(progress(1, 1, 4));
    await done;

    expect(store.status()).toBe('done');
    expect(store.checked()).toBe(2);
    expect(store.progress()[1]).toMatchObject({ percentComplete: 25, checkedAt: NOW });
    expect(
      cache.data
        .get(STEAM_ID)
        ?.map((p) => p.appId)
        .sort()
    ).toEqual([1, 2, 3]);
  });

  it('makes no requests on a reload after the seed, even for games Steam had no global rates for', async () => {
    const seeded = store.sync(STEAM_ID, [game(1, 10), game(2, 20)]);
    await settle();
    http.expectOne(url(1)).flush({ ...progress(1, 1, 4), globalRatesFetched: true, globalRarestPercent: 3 });
    http.expectOne(url(2)).flush({ ...progress(2, 2, 4), globalRatesFetched: true });
    await seeded;

    store.reset();
    await store.sync(STEAM_ID, [game(1, 10), game(2, 20)]);

    http.expectNone(() => true);
    expect(store.total()).toBe(0);
    expect(store.progress()[1]).toMatchObject({ globalRarestPercent: 3 });
  });

  it('after the seed, only refreshes games played since they were last checked', async () => {
    cache.data.set(STEAM_ID, [
      { ...progress(1, 1, 4), checkedAt: 100, globalRatesFetched: true },
      { ...progress(2, 2, 4), checkedAt: 100, globalRatesFetched: true }
    ]);

    const done = store.sync(STEAM_ID, [game(1, 50), game(2, 150)]);
    await settle();

    expect(store.progress()[1].percentComplete).toBe(25);
    expect(store.total()).toBe(1);
    http.expectOne(url(2)).flush(progress(2, 4, 4));
    http.expectNone(url(1));
    await done;
    expect(store.progress()[2].percentComplete).toBe(100);
  });

  const forbid = (req: { flush: (body: unknown, opts: { status: number; statusText: string }) => void }) =>
    req.flush({ status: 403, message: 'This Steam profile is private.' }, { status: 403, statusText: 'Forbidden' });

  it('skips a game Steam refuses, caches it as unavailable, and keeps going', async () => {
    const done = store.sync(STEAM_ID, [game(1, 30), game(2, 20)]);
    await settle();

    forbid(http.expectOne(url(1)));
    http.expectOne(url(2)).flush(progress(2, 1, 2));
    await done;

    expect(store.error()).toBeNull();
    expect(store.status()).toBe('done');
    expect(store.progress()[1]).toMatchObject({ unavailable: true, hasAchievements: false, checkedAt: NOW });
    expect(store.progress()[2].percentComplete).toBe(50);
    expect(cache.data.get(STEAM_ID)?.find((p) => p.appId === 1)?.unavailable).toBe(true);
  });

  it.each([500, 502])('caches a game that fails with %s as unavailable and keeps going', async (status) => {
    const done = store.sync(STEAM_ID, [game(1, 30), game(2, 20)]);
    await settle();

    http
      .expectOne(url(1))
      .flush({ status, message: 'Steam answered with status 500.' }, { status, statusText: 'Bad Gateway' });
    http.expectOne(url(2)).flush(progress(2, 1, 2));
    await done;

    expect(store.failed()).toBe(1);
    expect(store.error()).toBeNull();
    expect(store.progress()[1]).toMatchObject({ unavailable: true, hasAchievements: false });
    expect(store.status()).toBe('done');
  });

  it('does not retry a game that failed before until it is played again', async () => {
    cache.data.set(STEAM_ID, [{ ...progress(1, 0, 0), unavailable: true, checkedAt: 100 }]);
    await store.sync(STEAM_ID, [game(1, 50)]);
    http.expectNone(url(1));
    expect(store.progress()[1].unavailable).toBe(true);
  });

  it('stops when every game is refused, because the profile is private', async () => {
    const games = Array.from({ length: 10 }, (_, i) => game(i + 1, 100 - i));
    const done = store.sync(STEAM_ID, games);
    await settle();

    for (let round = 0; round < 2; round++) {
      http.match((r) => r.url.endsWith('/progress')).forEach(forbid);
      await settle();
    }
    await done;

    expect(store.error()).toBe('This Steam profile is private.');
    expect(store.status()).toBe('done');
    http.expectNone(url(10));
  });

  it('stops at once when Steam is rate limiting', async () => {
    const done = store.sync(STEAM_ID, [game(1, 30), game(2, 20), game(3, 10), game(4, 5), game(5, 1)]);
    await settle();

    http
      .expectOne(url(1))
      .flush({ status: 503, message: 'Steam is rate limiting requests.' }, { status: 503, statusText: 'Unavailable' });
    http.match((r) => r.url.endsWith('/progress')).forEach((req) => req.flush(progress(2, 1, 1)));
    await done;

    expect(store.error()).toBe('Steam is rate limiting requests.');
    http.expectNone(url(5));
  });

  it('records progress from a full achievement list', async () => {
    await store.sync(STEAM_ID, []);
    store.recordDetails({
      steamId: STEAM_ID,
      appId: 7,
      gameName: 'Seven',
      unlockedCount: 3,
      totalCount: 6,
      percentComplete: 50,
      achievements: [
        achievement('A', true, 12.5),
        achievement('B', true, 4.25),
        achievement('C', false, 1),
        achievement('D', true, undefined)
      ]
    });
    expect(store.progress()[7]).toMatchObject({
      percentComplete: 50,
      hasAchievements: true,
      rarestUnlockedPercent: 4.25,
      globalAveragePercent: (12.5 + 4.25 + 1) / 3,
      globalMedianPercent: 4.25,
      globalRarestPercent: 1,
      globalRatesFetched: true
    });
  });

  it('refreshes one game on request, ignoring the cache', async () => {
    cache.data.set(STEAM_ID, [{ ...progress(1, 1, 4), checkedAt: NOW, globalRatesFetched: true }]);
    await store.sync(STEAM_ID, [game(1, 10)]);

    const done = store.refreshGame(1);
    expect(store.refreshing()).toEqual([1]);
    http.expectOne(url(1)).flush(progress(1, 3, 4));
    await done;

    expect(store.refreshing()).toEqual([]);
    expect(store.progress()[1].unlockedCount).toBe(3);
    expect(cache.data.get(STEAM_ID)?.[0].unlockedCount).toBe(3);
  });

  it('marks a game unavailable when its refresh fails', async () => {
    await store.sync(STEAM_ID, []);
    const done = store.refreshGame(5);
    http.expectOne(url(5)).flush({ status: 502, message: 'x' }, { status: 502, statusText: 'Bad Gateway' });
    await done;
    expect(store.progress()[5]).toMatchObject({ unavailable: true });
  });

  it('reset stops a running crawl', async () => {
    const done = store.sync(STEAM_ID, [game(1, 10)]);
    await settle();
    store.reset();
    http.expectOne(url(1)).flush(progress(1, 1, 1));
    await done;

    expect(store.steamId()).toBeNull();
    expect(store.progress()).toEqual({});
  });
});
