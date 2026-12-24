import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameMetadata } from '@steam-achievements/models';
import { provideSteamAchievements } from '../steam-achievements.config';
import { CachedGameMetadata, GAME_METADATA_CACHE, GameMetadataCache } from './game-metadata-cache';
import { GameMetadataStore, METADATA_BATCH_SIZE } from './game-metadata.store';

class MemoryCache implements GameMetadataCache {
  data = new Map<number, CachedGameMetadata>();
  async loadAll() {
    return [...this.data.values()];
  }
  async saveMany(metadata: CachedGameMetadata[]) {
    metadata.forEach((m) => this.data.set(m.appId, m));
  }
}

const meta = (appId: number, normallySeconds?: number): GameMetadata => ({
  appId,
  sources: ['igdb'],
  timeToBeat: normallySeconds ? { normallySeconds } : undefined
});

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('GameMetadataStore', () => {
  let store: InstanceType<typeof GameMetadataStore>;
  let http: HttpTestingController;
  let cache: MemoryCache;

  beforeEach(() => {
    cache = new MemoryCache();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // A very high rate so the throttle doesn't slow the tests down.
        provideSteamAchievements({ apiBaseUrl: '/api', metadataRequestsPerSecond: 10_000 }),
        { provide: GAME_METADATA_CACHE, useValue: cache }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(GameMetadataStore);
  });

  afterEach(() => http.verify());

  const expectBatch = (appIds: number[]) =>
    http.expectOne((req) => req.url === '/api/games/metadata' && req.params.get('appIds') === appIds.join(','));

  it('fetches only games missing from the cache, in batches, and saves them', async () => {
    cache.data.set(1, { ...meta(1, 3600), fetchedAt: 1 });
    const ids = Array.from({ length: METADATA_BATCH_SIZE + 2 }, (_, i) => i + 1);

    const done = store.sync(ids);
    await settle();
    expect(store.metadata()[1].timeToBeat?.normallySeconds).toBe(3600);
    const first = ids.slice(1, METADATA_BATCH_SIZE + 1);
    expectBatch(first).flush(first.map((id) => meta(id)));
    await settle();
    expectBatch([METADATA_BATCH_SIZE + 2]).flush([meta(METADATA_BATCH_SIZE + 2, 7200)]);
    await done;

    expect(store.status()).toBe('done');
    expect(store.fetched()).toBe(METADATA_BATCH_SIZE + 1);
    expect(cache.data.size).toBe(METADATA_BATCH_SIZE + 2);
  });

  it('makes no request when everything is cached', async () => {
    cache.data.set(1, { ...meta(1), fetchedAt: 1 });
    await store.sync([1]);
    http.expectNone('/api/games/metadata');
    expect(store.status()).toBe('done');
  });

  it('turns itself off when the API has no metadata configured', async () => {
    const done = store.sync([1, 2]);
    await settle();
    expectBatch([1, 2]).flush({ status: 501, message: 'off' }, { status: 501, statusText: 'Not Implemented' });
    await done;
    expect(store.status()).toBe('off');
    expect(store.error()).toBeNull();

    await store.sync([1, 2]);
    http.expectNone('/api/games/metadata');
  });

  it('stops on an error without caching, so the games are asked about again', async () => {
    const done = store.sync([1]);
    await settle();
    expectBatch([1]).flush({ status: 503, message: 'IGDB is rate limiting' }, { status: 503, statusText: 'x' });
    await done;
    expect(store.error()).toBe('IGDB is rate limiting');
    expect(cache.data.size).toBe(0);

    const again = store.sync([1]);
    await settle();
    expectBatch([1]).flush([meta(1)]);
    await again;
    expect(store.metadata()[1]).toBeDefined();
  });

  it('refreshes one game, ignoring the cache', async () => {
    cache.data.set(5, { ...meta(5, 60), fetchedAt: 1 });
    await store.sync([5]);

    const done = store.refreshGame(5);
    expect(store.refreshing()).toEqual([5]);
    await settle();
    expectBatch([5]).flush([meta(5, 120)]);
    await done;

    expect(store.refreshing()).toEqual([]);
    expect(store.metadata()[5].timeToBeat?.normallySeconds).toBe(120);
    expect(cache.data.get(5)?.timeToBeat?.normallySeconds).toBe(120);
  });
});
