import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { GameProgress, OwnedGame, PlayerGameAchievements } from '@steam-achievements/models';
import { firstValueFrom, timeout } from 'rxjs';
import { describeSteamApiError } from '../steam-api-error';
import { SteamAchievementsApiService } from '../steam-achievements-api.service';
import { CachedGameProgress, GAME_PROGRESS_CACHE } from './game-progress-cache';
import { crawlOrder, median, needsProgressRefresh, nowInSeconds } from './game-progress.utils';

/** Games checked at once. Keeps the crawl quick without hammering the proxy or Steam's quota. */
export const PROGRESS_CRAWL_CONCURRENCY = 4;
/** Results written to the cache in batches, so a long crawl isn't one write per game. */
const SAVE_EVERY = 10;
/** A request that takes longer than this is counted as failed, so one slow game can't stall the crawl. */
export const PROGRESS_REQUEST_TIMEOUT_MS = 15_000;
/**
 * Steam can refuse (403) or fail (5xx, which the proxy answers as 502) for a single game, e.g. one no
 * longer in the player's library, and it refuses every game when the profile's game details are
 * private or the key is bad. This many failures before any success means nothing will work, so the
 * crawl stops; failures after a success just mark that game unavailable.
 */
const FAILURES_BEFORE_GIVING_UP = 5;

export type ProgressSyncStatus = 'idle' | 'loading' | 'crawling' | 'done';

interface GameProgressState {
  steamId: string | null;
  progress: Record<number, CachedGameProgress>;
  status: ProgressSyncStatus;
  /** Games to check in the current crawl, and how many are finished (including failures). */
  total: number;
  checked: number;
  failed: number;
  error: string | null;
  /** App ids being refreshed by hand (refreshGame). */
  refreshing: number[];
}

const initialState: GameProgressState = {
  steamId: null,
  progress: {},
  status: 'idle',
  total: 0,
  checked: 0,
  failed: 0,
  error: null,
  refreshing: []
};

/**
 * Achievement progress for every game in the tracked library, crawled in the background like DCD's
 * profile updater: cached results show at once, then only games never checked or played since their
 * last check are fetched, a few at a time, and saved back to IndexedDB.
 */
export const GameProgressStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ status, total, checked }) => ({
    crawling: computed(() => status() === 'loading' || status() === 'crawling'),
    crawlPercent: computed(() => (total() === 0 ? 100 : Math.round((checked() / total()) * 100)))
  })),
  withMethods((store, api = inject(SteamAchievementsApiService), cache = inject(GAME_PROGRESS_CACHE)) => {
    /** Bumped on every new crawl or reset; a crawl whose number is stale stops writing. */
    let run = 0;

    const persist = (steamId: string) => cache.save(steamId, Object.values(store.progress())).catch(() => undefined);

    function upsert(entries: CachedGameProgress[]): void {
      const progress = { ...store.progress() };
      for (const entry of entries) {
        progress[entry.appId] = entry;
      }
      patchState(store, { progress });
    }

    async function crawl(thisRun: number, steamId: string, queue: OwnedGame[]): Promise<void> {
      let unsaved = 0;
      let stop = false;
      let succeeded = 0;
      let failures = 0;
      const next = () => queue.shift();

      function record(entry: CachedGameProgress): void {
        upsert([entry]);
        if (++unsaved >= SAVE_EVERY) {
          unsaved = 0;
          void persist(steamId);
        }
      }

      async function worker(): Promise<void> {
        for (let game = next(); game && !stop && thisRun === run; game = next()) {
          try {
            const result = await firstValueFrom(
              api.getGameProgress(steamId, game.appId).pipe(timeout(PROGRESS_REQUEST_TIMEOUT_MS))
            );
            if (thisRun !== run) {
              return;
            }
            succeeded++;
            record({ ...result, checkedAt: nowInSeconds() });
          } catch (error) {
            if (thisRun !== run) {
              return;
            }
            const status = error instanceof HttpErrorResponse ? error.status : 0;
            // Any failure (refused, Steam error, timeout) is cached as unavailable, so the game isn't
            // retried until it's played again.
            record({ ...noAchievements(game.appId, nowInSeconds()), unavailable: true });
            patchState(store, { failed: store.failed() + 1 });
            // 503 means Steam is rate limiting: every further request would fail too.
            if (status === 503 || (++failures >= FAILURES_BEFORE_GIVING_UP && succeeded === 0)) {
              stop = true;
              patchState(store, { error: describeSteamApiError(error) });
            }
          } finally {
            if (thisRun === run) {
              patchState(store, { checked: store.checked() + 1 });
            }
          }
        }
      }

      await Promise.all(Array.from({ length: PROGRESS_CRAWL_CONCURRENCY }, () => worker()));
      if (thisRun === run) {
        await persist(steamId);
        patchState(store, { status: 'done' });
      }
    }

    return {
      /**
       * Shows cached progress for the library, then checks games that are new or played since their
       * last check. Calling it again while a crawl for the same profile runs does nothing.
       */
      async sync(steamId: string, games: OwnedGame[]): Promise<void> {
        if (steamId === store.steamId() && store.crawling()) {
          return;
        }
        const thisRun = ++run;

        if (steamId !== store.steamId()) {
          patchState(store, { ...initialState, steamId, status: 'loading' });
          const cached = await cache.load(steamId).catch(() => []);
          if (thisRun !== run) {
            return;
          }
          upsert(cached);
        }

        // Games Steam says have no stats have no achievements: record them without a request.
        const checkedAt = nowInSeconds();
        const withoutStats = games
          .filter((g) => !g.hasCommunityVisibleStats && !store.progress()[g.appId])
          .map((g) => noAchievements(g.appId, checkedAt));
        if (withoutStats.length > 0) {
          upsert(withoutStats);
        }

        const queue = games
          .filter((g) => g.hasCommunityVisibleStats && needsProgressRefresh(g, store.progress()[g.appId]))
          .sort(crawlOrder);
        patchState(store, { status: 'crawling', total: queue.length, checked: 0, failed: 0, error: null });
        if (queue.length === 0 && withoutStats.length === 0) {
          patchState(store, { status: 'done' });
          return;
        }
        await crawl(thisRun, steamId, queue);
      },

      /**
       * Fetches one game's progress now, whatever the cache says (the library's "Refresh stats").
       * A failure is recorded like the crawl's: the game shows as unavailable.
       */
      async refreshGame(appId: number): Promise<void> {
        const steamId = store.steamId();
        if (!steamId || store.refreshing().includes(appId)) {
          return;
        }
        patchState(store, { refreshing: [...store.refreshing(), appId] });
        let entry: CachedGameProgress;
        try {
          const result = await firstValueFrom(
            api.getGameProgress(steamId, appId).pipe(timeout(PROGRESS_REQUEST_TIMEOUT_MS))
          );
          entry = { ...result, checkedAt: nowInSeconds() };
        } catch {
          entry = { ...noAchievements(appId, nowInSeconds()), unavailable: true };
        }
        patchState(store, { refreshing: store.refreshing().filter((id) => id !== appId) });
        if (steamId !== store.steamId()) {
          return;
        }
        upsert([entry]);
        await persist(steamId);
      },

      /** Keeps the library in step after someone opens a game's full achievement list. */
      recordDetails(details: PlayerGameAchievements): void {
        if (details.steamId !== store.steamId()) {
          return;
        }
        const { appId, unlockedCount, totalCount, percentComplete } = details;
        const rated = details.achievements.filter((a) => a.globalPercent !== undefined);
        const allPercents = rated.map((a) => a.globalPercent as number);
        const unlockedPercents = rated.filter((a) => a.achieved).map((a) => a.globalPercent as number);
        upsert([
          {
            appId,
            hasAchievements: totalCount > 0,
            unlockedCount,
            totalCount,
            percentComplete,
            rarestUnlockedPercent: unlockedPercents.length > 0 ? Math.min(...unlockedPercents) : undefined,
            globalAveragePercent:
              allPercents.length > 0
                ? allPercents.reduce((sum, percent) => sum + percent, 0) / allPercents.length
                : undefined,
            globalMedianPercent: allPercents.length > 0 ? median(allPercents) : undefined,
            globalRarestPercent: allPercents.length > 0 ? Math.min(...allPercents) : undefined,
            globalRatesFetched: true,
            checkedAt: nowInSeconds()
          }
        ]);
        void persist(details.steamId);
      },

      /** Stops any crawl and forgets the in-memory progress (the cache stays for next time). */
      reset(): void {
        run++;
        patchState(store, initialState);
      }
    };
  })
);

function noAchievements(appId: number, checkedAt: number): CachedGameProgress {
  const progress: GameProgress = { appId, hasAchievements: false, unlockedCount: 0, totalCount: 0, percentComplete: 0 };
  return { ...progress, checkedAt };
}
