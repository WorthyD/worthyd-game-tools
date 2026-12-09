import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameProgress, OwnedGame } from '@steam-achievements/models';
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

  it('after the seed, only refreshes games played since they were last checked', async () => {
    cache.data.set(STEAM_ID, [
      { ...progress(1, 1, 4), checkedAt: 100 },
      { ...progress(2, 2, 4), checkedAt: 100 }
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

  it('stops crawling when the profile turns out to be private', async () => {
    const done = store.sync(STEAM_ID, [game(1, 30), game(2, 20), game(3, 10), game(4, 5), game(5, 1)]);
    await settle();

    for (const req of http.match((r) => r.url.endsWith('/progress'))) {
      req.flush({ status: 403, message: 'This Steam profile is private.' }, { status: 403, statusText: 'Forbidden' });
    }
    await done;

    expect(store.error()).toBe('This Steam profile is private.');
    expect(store.status()).toBe('done');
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
      achievements: []
    });
    expect(store.progress()[7]).toMatchObject({ percentComplete: 50, hasAchievements: true });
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
