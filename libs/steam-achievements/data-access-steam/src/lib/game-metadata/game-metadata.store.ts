import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { GameMetadata } from '@steam-achievements/models';
import { createRateLimiter } from '@worthyd/shared/utils/rate-limiter';
import { firstValueFrom } from 'rxjs';
import { describeSteamApiError } from '../steam-api-error';
import { SteamAchievementsApiService } from '../steam-achievements-api.service';
import { DEFAULT_METADATA_REQUESTS_PER_SECOND, STEAM_ACHIEVEMENTS_CONFIG } from '../steam-achievements.config';
import { CachedGameMetadata, GAME_METADATA_CACHE } from './game-metadata-cache';

/** Games asked about in one request (the API allows up to 100). */
export const METADATA_BATCH_SIZE = 50;

export type MetadataSyncStatus = 'idle' | 'loading' | 'fetching' | 'done' | 'off';

interface GameMetadataState {
  metadata: Record<number, CachedGameMetadata>;
  status: MetadataSyncStatus;
  /** Games to fetch in the current run, and how many are done. */
  total: number;
  fetched: number;
  error: string | null;
  /** App ids being refreshed by hand (refreshGame). */
  refreshing: number[];
}

const initialState: GameMetadataState = {
  metadata: {},
  status: 'idle',
  total: 0,
  fetched: 0,
  error: null,
  refreshing: []
};

const nowInSeconds = () => Math.floor(Date.now() / 1000);

/**
 * Game metadata (time to beat, …) for the library, fetched in the background next to the progress
 * crawl. Only games with nothing in the IndexedDB cache are fetched, in throttled batches
 * (config.metadataRequestsPerSecond, default 4 a second); refreshGame fetches one game on demand.
 * If the API has no metadata sources configured (501) the fetch turns itself off quietly.
 */
export const GameMetadataStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ status }) => ({
    fetching: computed(() => status() === 'loading' || status() === 'fetching')
  })),
  withMethods(
    (
      store,
      api = inject(SteamAchievementsApiService),
      cache = inject(GAME_METADATA_CACHE),
      config = inject(STEAM_ACHIEVEMENTS_CONFIG)
    ) => {
      const limiter = createRateLimiter({
        requestsPerSecond: config.metadataRequestsPerSecond ?? DEFAULT_METADATA_REQUESTS_PER_SECOND
      });
      let cacheLoaded = false;

      function upsert(entries: GameMetadata[]): CachedGameMetadata[] {
        const fetchedAt = nowInSeconds();
        const cached = entries.map((m) => ({ ...m, fetchedAt }));
        const metadata = { ...store.metadata() };
        for (const entry of cached) {
          metadata[entry.appId] = entry;
        }
        patchState(store, { metadata });
        return cached;
      }

      const request = (appIds: number[]) => limiter.schedule(() => firstValueFrom(api.getGameMetadata(appIds)));

      return {
        /** Shows cached metadata, then fetches games that have none. Does nothing while a run is going. */
        async sync(appIds: number[]): Promise<void> {
          if (store.fetching() || store.status() === 'off') {
            return;
          }
          if (!cacheLoaded) {
            patchState(store, { status: 'loading' });
            const cached = await cache.loadAll().catch(() => []);
            cacheLoaded = true;
            patchState(store, {
              metadata: { ...Object.fromEntries(cached.map((m) => [m.appId, m])), ...store.metadata() }
            });
          }

          const missing = [...new Set(appIds)].filter((id) => !store.metadata()[id]);
          patchState(store, { status: 'fetching', total: missing.length, fetched: 0, error: null });
          for (let i = 0; i < missing.length; i += METADATA_BATCH_SIZE) {
            const batch = missing.slice(i, i + METADATA_BATCH_SIZE);
            try {
              const saved = upsert(await request(batch));
              await cache.saveMany(saved).catch(() => undefined);
              patchState(store, { fetched: store.fetched() + batch.length });
            } catch (error) {
              // Not cached, so these games are asked about again next time.
              const off = error instanceof HttpErrorResponse && error.status === 501;
              patchState(store, { status: off ? 'off' : 'done', error: off ? null : describeSteamApiError(error) });
              return;
            }
          }
          patchState(store, { status: 'done' });
        },

        /** Fetches one game's metadata now, whatever the cache holds. */
        async refreshGame(appId: number): Promise<void> {
          if (store.refreshing().includes(appId)) {
            return;
          }
          patchState(store, { refreshing: [...store.refreshing(), appId], error: null });
          try {
            const saved = upsert(await request([appId]));
            await cache.saveMany(saved).catch(() => undefined);
          } catch (error) {
            patchState(store, { error: describeSteamApiError(error) });
          } finally {
            patchState(store, { refreshing: store.refreshing().filter((id) => id !== appId) });
          }
        }
      };
    }
  )
);
